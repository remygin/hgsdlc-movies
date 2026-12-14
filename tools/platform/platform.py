#!/usr/bin/env python3
"""Manage the Academy research instance, pinned recording instances and episode locks."""
import argparse
import base64
import contextlib
import datetime
import fcntl
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import signal
import socket
import subprocess
import sys
import time
import tempfile
import urllib.request
import uuid
import zipfile

PROJECT = Path(__file__).resolve().parents[2]
ROOT = PROJECT / ".local/platform"
SOURCE = ROOT / "source"
RUNTIME = ROOT / "runtime"
STATE = RUNTIME / "instance.json"
PASSWORD = RUNTIME / "admin-password"
UPSTREAM = "https://gitverse.ru/sber/hgsdlc.git"
PORT = 18842
URL = f"http://127.0.0.1:{PORT}"
REF = "refs/heads/master"


def output(*args, cwd=None):
    return subprocess.check_output(args, cwd=cwd, text=True).strip()


def remote_master():
    line = output("git", "ls-remote", "--exit-code", UPSTREAM, REF)
    sha, ref = line.split()
    if ref != REF or not re.fullmatch(r"[a-f0-9]{40}", sha):
        raise ValueError(f"Unexpected Git response for {REF}")
    return sha


def java():
    candidates = []
    if os.environ.get("JAVA_HOME"):
        candidates.append(Path(os.environ["JAVA_HOME"]) / "bin/java")
    if sys.platform == "darwin":
        candidates += list(Path("/opt/homebrew/opt/openjdk@21/libexec").glob("*.jdk/Contents/Home/bin/java"))
    if shutil.which("java"):
        candidates.append(Path(shutil.which("java")))
    for path in candidates:
        if path.is_file():
            version = subprocess.run([path, "-version"], capture_output=True, text=True)
            if version.returncode == 0 and re.search(r'version "21[."]', version.stderr):
                return path.resolve()
    raise ValueError("Install JDK 21 and point JAVA_HOME to it")


def validate_jar(sha, jar):
    with zipfile.ZipFile(jar) as package:
        info = package.read("BOOT-INF/classes/build-info/application-build.properties").decode()
        package.getinfo("BOOT-INF/classes/static/index.html")
        if f"build.commit={sha}" not in info.splitlines():
            raise ValueError("Packaged application commit differs from requested SHA")
    return jar


def build(sha, jvm, pinned=False):
    jar = ROOT / "jars" / f"{sha}.jar"
    if jar.exists():
        return validate_jar(sha, jar)
    source = ROOT / "pin-source" if pinned else SOURCE
    if not source.exists():
        subprocess.run(["git", "clone", "--single-branch", "--branch", "master", "--depth", "1",
                        UPSTREAM, source], check=True)
    if output("git", "remote", "get-url", "origin", cwd=source) != UPSTREAM:
        raise ValueError(f"Unexpected origin in {source}")
    if output("git", "status", "--porcelain", cwd=source):
        raise ValueError(f"Source checkout contains local changes: {source}")
    subprocess.run(["git", "fetch", "--depth=1", "origin", sha if pinned else REF], cwd=source, check=True)
    if output("git", "rev-parse", "FETCH_HEAD", cwd=source) != sha:
        raise ValueError("master changed while fetching; run up again")
    subprocess.run(["git", "checkout", "--detach", sha], cwd=source, check=True)
    subprocess.run(["npm", "ci", "--no-audit", "--no-fund"], cwd=source / "frontend", check=True)
    backend = source / "backend"
    # Separate clean invocation guarantees correct embedded commit and fresh frontend assets.
    env = {**os.environ, "JAVA_HOME": str(jvm.parent.parent)}
    for tasks in (["clean"], ["bootJar", "--rerun-tasks", "-x", "npmInstall"]):
        subprocess.run(["./gradlew", "--no-daemon", *tasks], cwd=backend, env=env, check=True)
    product, = (backend / "build/libs").glob("*.jar")
    validate_jar(sha, product)
    jar.parent.mkdir(exist_ok=True)
    tmp = jar.with_suffix(".tmp")
    shutil.copyfile(product, tmp)
    tmp.replace(jar)
    return jar


def save(path, data):
    with tempfile.NamedTemporaryFile(dir=path.parent, mode="w", encoding="utf-8", delete=False) as tmp:
        staged = Path(tmp.name)
        try:
            json.dump(data, tmp, ensure_ascii=False, indent=2)
            tmp.write("\n")
            tmp.flush()
            staged.replace(path)
        finally:
            staged.unlink(missing_ok=True)


def load_state():
    return json.loads(STATE.read_text()) if STATE.exists() else None


def owned(state):
    if not state:
        return False
    pid = state["pid"]
    jar = ROOT / "jars" / (state["commit"] + ".jar")
    command = subprocess.run(["ps", "-ww", "-p", str(pid), "-o", "command="],
                             capture_output=True, text=True).stdout.strip()
    home = ROOT / "pins" / state["commit"] if PORT == 18843 else RUNTIME
    return command.endswith(f" -jar {jar}") and f"-Duser.home={home} " in command


def stop(state):
    if owned(state):
        os.kill(state["pid"], signal.SIGTERM)
        for _ in range(120):
            if not owned(state):
                break
            time.sleep(0.25)
        else:
            raise TimeoutError("Instance did not stop in 30 seconds; inspect its log")
    STATE.unlink(missing_ok=True)


def secret(path, value):
    if not path.exists():
        if (RUNTIME / "academy.mv.db").exists():
            raise ValueError(f"Existing database requires its original secret file: {path}")
        path.write_text(value + "\n")
    return path.read_text().strip()


def start(sha, jar, jvm):
    with socket.socket() as sock:
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        sock.bind(("127.0.0.1", PORT))
    key = secret(RUNTIME / "store-key", base64.b64encode(secrets.token_bytes(32)).decode())
    secret(PASSWORD, secrets.token_urlsafe(32))
    env = {"PATH": os.defpath, "LANG": "en_US.UTF-8", "SERVER_ADDRESS": "127.0.0.1",
           "SERVER_PORT": str(PORT), "DB_URL": "jdbc:h2:file:./academy;MODE=PostgreSQL",
           "SPRING_PROFILES_ACTIVE": "prod", "INITIAL_ADMIN_USERNAME": "academy",
           "INITIAL_ADMIN_PASSWORD_FILE": str(PASSWORD), "CATALOG_SEED_REPO_URL": "",
           "HGSDLC_SECRET_STORE_ENCRYPTION_KEY": key}
    with (RUNTIME / "console.log").open("ab") as log:
        proc = subprocess.Popen([jvm, f"-Duser.home={RUNTIME}", "-jar", jar], cwd=RUNTIME,
                                env=env, stdin=subprocess.DEVNULL, stdout=log,
                                stderr=subprocess.STDOUT, start_new_session=True)
    state = {"pid": proc.pid, "commit": sha, "url": URL}
    save(STATE, state)
    for _ in range(120):
        if proc.poll() is not None:
            raise RuntimeError(f"HGSDLC exited; inspect {RUNTIME / 'console.log'}")
        try:
            if json.loads(http("/actuator/health"))["status"] == "UP":
                return state
        except OSError:
            pass
        time.sleep(1)
    raise TimeoutError(f"Health timeout; inspect {RUNTIME / 'console.log'}")


def backup_before_update(sha):
    evidence = RUNTIME / "verification.json"
    db = RUNTIME / "academy.mv.db"
    if not db.is_file() or not evidence.is_file():
        return
    previous = json.loads(evidence.read_text())["commit"]
    if previous != sha:
        directory = ROOT / "backups"
        directory.mkdir(exist_ok=True)
        backup = directory / f"{previous}-before-{sha}-{time.time_ns()}.mv.db"
        shutil.copy2(db, backup)


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def http(path, payload=None, token=None, method=None, extra_headers=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    data = json.dumps(payload).encode() if payload is not None else None
    req = urllib.request.Request(URL + path, data=data, headers={**headers, **(extra_headers or {})}, method=method)
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
    with opener.open(req, timeout=5) as response:
        return response.read()


@contextlib.contextmanager
def session():
    credentials = {"username": "academy", "password": PASSWORD.read_text().strip()}
    token = json.loads(http("/api/auth/login", credentials))["data"]["token"]
    try:
        yield token
    finally:
        http("/api/auth/logout", {}, token)


def verify(state, sha):
    if not owned(state) or state["commit"] != sha:
        raise ValueError("Recording instance is stopped or outdated; run up")
    listener = output("lsof", "-nP", "-a", "-p", str(state["pid"]), f"-iTCP:{PORT}",
                      "-sTCP:LISTEN", "-Fn")
    if f"n127.0.0.1:{PORT}" not in listener.splitlines():
        raise ValueError("Recording instance does not own the loopback listener")
    health = json.loads(http("/actuator/health"))["status"]
    if health != "UP" or b'id="app"' not in http("/"):
        raise ValueError("HGSDLC UI or health check failed")
    with session() as token:
        version = json.loads(http("/api/system/version", token=token))["data"]
    if version["commit_sha"] != sha:
        raise ValueError("Running backend SHA differs from the requested revision")
    evidence = {"source": UPSTREAM, "ref": REF, "commit": sha, "version": version["version"],
                "mode": "pinned" if PORT == 18843 else "latest",
                "url": URL, "health": health, "verifiedAt": datetime.datetime.now(
                    datetime.timezone.utc).isoformat()}
    save(RUNTIME / "verification.json", evidence)
    return evidence


def select_pinned(sha):
    global PORT, URL, RUNTIME, STATE, PASSWORD
    if not re.fullmatch(r"[a-f0-9]{40}", sha):
        raise ValueError("A full lowercase commit SHA is required")
    PORT = 18843
    URL = f"http://127.0.0.1:{PORT}"
    RUNTIME = ROOT / "pins" / sha
    RUNTIME.mkdir(parents=True, exist_ok=True)
    STATE = ROOT / "pins/active.json"
    PASSWORD = RUNTIME / "admin-password"


def episode_lock(directory, allow_new=False):
    episode = Path(directory).resolve(strict=True)
    path = episode / "platform-lock.json"
    if not (episode / "beats.json").is_file() or path.is_symlink():
        raise ValueError("Expected an Academy episode and a regular platform-lock.json")
    source = path if path.exists() or not allow_new else PROJECT / "templates/episode/platform-lock.json"
    data = json.loads(source.read_text())
    if (set(data) != {"schema_version","source","ref","commit","version","history"} or
        data["schema_version"] != 1 or data["source"] != UPSTREAM or data["ref"] != REF or
        not isinstance(data["history"], list)):
        raise ValueError("Invalid platform-lock.json")
    for row in data["history"]:
        if (set(row) != {"commit","version","at"} or not re.fullmatch(r"[a-f0-9]{40}", row["commit"]) or
            not re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", row["version"]) or
            datetime.datetime.fromisoformat(row["at"].replace("Z","+00:00")).tzinfo is None):
            raise ValueError("Invalid episode lock history")
    last = (data["history"] or [{}])[-1]
    if data["commit"] != last.get("commit") or data["version"] != last.get("version"):
        raise ValueError("Episode lock differs from latest recorded decision")
    if not allow_new and data["commit"] is None:
        raise ValueError("Pin the episode with platform lock DIR first")
    return path, data


def write_lock(path, data, evidence, update):
    previous = data["commit"]
    if previous == evidence["commit"] and data["version"] != evidence["version"]:
        raise ValueError("Lock version disagrees with product API for the same commit")
    if previous != evidence["commit"]:
        if previous is not None and not update:
            raise ValueError("An existing pin can only be changed with update-lock DIR")
        data.update(commit=evidence["commit"], version=evidence["version"])
        data["history"].append({"commit":data["commit"], "version":data["version"],
                                "at":evidence["verifiedAt"]})
        save(path, data)
    return data


def ensure(sha, *, start_instance, pinned):
    state = load_state()
    jar = ROOT / "jars" / f"{sha}.jar"
    if pinned:
        if not jar.is_file():
            raise ValueError("Pinned JAR is absent; run prepare-pin DIR with network access")
        validate_jar(sha, jar)
    if start_instance and (not owned(state) or state["commit"] != sha):
        jvm = java()
        if not pinned:
            jar = build(sha, jvm)
            if remote_master() != sha:
                raise ValueError("master advanced during build; run up again")
        stop(state)
        if not pinned:
            backup_before_update(sha)
        state = start(sha, jar, jvm)
    return verify(state, sha)


DEMO = {"id":"academy-team","version":1}
TEAM_NAME = "Академия — учебная команда"


def prepare_demo(evidence, definition, reset):
    sha = evidence["commit"]
    if (definition != DEMO or RUNTIME != ROOT / "pins" / sha or PORT != 18843 or
        evidence["url"] != URL or not owned(load_state())):
        raise ValueError("Unknown fixture or instance outside a pinned Academy database")
    marker = RUNTIME / "academy-team-v1.json"
    receipt = json.loads(marker.read_text()) if marker.exists() else None
    with session() as token:
        def api(path, method=None, data=None, headers=None):
            return json.loads(http("/api/admin/" + path, data, token, method, headers))["data"]
        # The sample records the Users page; protect its visible list of users and teams.
        users = api("users")
        projects = json.loads(http("/api/projects", token=token))["data"]
        if ([user["username"] for user in users] != ["academy"] or projects != [] or
            users[0].get("display_name") != "academy"):
            raise ValueError("Fixture expects an Academy-only users page")
        teams = api("teams")
        default = [team for team in teams if team["default_team"]]
        if (len(default) != 1 or default[0]["id"] != "00000000-0000-0000-0000-000000000001" or
            default[0]["name"] != "Default Team" or default[0]["status"] != "active"):
            raise ValueError("Fixture expects the upstream default team")
        others = [team for team in teams if not team["default_team"]]
        if receipt is None:
            if others or not reset:
                raise ValueError("No owned fixture team; refusing to adopt existing data")
            # Persist the create intent before POST: a lost response must not strand or
            # duplicate the new row. The temporary unique name identifies this operation.
            receipt = {"fixture":DEMO,"commit":sha,"create_id":str(uuid.uuid4())}
            save(marker, receipt)
        if receipt["fixture"] != DEMO or receipt["commit"] != sha:
            raise ValueError("Fixture receipt differs from selected revision")
        if "team_id" not in receipt:
            if not reset:
                raise ValueError("Fixture provisioning is incomplete; run reset-fixture")
            create_id = str(uuid.UUID(receipt["create_id"]))
            provisional = "Academy fixture " + create_id
            if others:
                if len(others) != 1 or others[0]["name"] != provisional:
                    raise ValueError("Unexpected team during fixture provisioning")
                team = others[0]
            else:
                team = api("teams","POST",{"name":provisional},{"Idempotency-Key":create_id})
            receipt = {"fixture":DEMO,"commit":sha,"team_id":str(uuid.UUID(team["id"]))}
            save(marker, receipt)
        else:
            if len(others) != 1 or others[0]["id"] != str(uuid.UUID(receipt["team_id"])):
                raise ValueError("Expected only the previously created fixture team")
            team = others[0]
        if team["name"] != TEAM_NAME or team["status"] != "active":
            if not reset:
                raise ValueError("Fixture team state differs from its initial condition")
            api("teams/" + receipt["team_id"],"PATCH",{"name":TEAM_NAME,"status":"active",
                                                     "resource_version":team["resource_version"]})
        rows = [team for team in api("teams") if not team["default_team"]]
        if (len(rows) != 1 or rows[0]["id"] != receipt["team_id"] or
            rows[0]["name"] != TEAM_NAME or rows[0]["status"] != "active"):
            raise ValueError("Fixture readback failed")
    return {**receipt,"verified":True}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["up","verify","stop","lock","update-lock","prepare-pin",
                       "pinned","verify-pin","stop-pin","reset-fixture","check-fixture","capture","rehearse"])
    parser.add_argument("episode", nargs="?")
    args = parser.parse_args()
    action = args.action
    if bool(args.episode) != (action not in {"up","verify","stop"}):
        parser.error("Provide an episode directory for pin, fixture or capture operations")
    os.umask(0o077)
    RUNTIME.mkdir(parents=True, exist_ok=True)
    with (ROOT / "operation.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        if action == "stop":
            stop(load_state())
            return
        if action == "capture" and args.episode != "platform":
            subprocess.run(["node",PROJECT / "tools/episode/episode.mjs","require",args.episode,"visual"],check=True)
        if action == "rehearse":
            subprocess.run(["node",PROJECT / "tools/episode/episode.mjs","require",args.episode,"brief"],check=True)
            subprocess.run(["node",PROJECT / "tools/episode/episode.mjs","route",args.episode],check=True)
        if action in {"up","verify","lock","update-lock"}:
            if args.episode:
                path, data = episode_lock(args.episode, allow_new=action == "lock")
            evidence = ensure(remote_master(), start_instance=action != "verify", pinned=False)
            result = write_lock(path,data,evidence,action=="update-lock") if args.episode else evidence
        else:
            smoke = action == "capture" and args.episode == "platform"
            if smoke:
                sha = remote_master()
                build(sha, java())
                if remote_master() != sha:
                    raise ValueError("master advanced during build; repeat the research capture")
                plan_path = PROJECT / "recording/fixtures/platform.json"
            else:
                path, data = episode_lock(args.episode)
                sha = data["commit"]
                plan_path = path.parent / "recording-plan.json"
            if action == "prepare-pin":
                build(sha, java(), pinned=True)
            select_pinned(sha)
            if action == "stop-pin":
                active = load_state()
                if active and active["commit"] != sha:
                    raise ValueError("A different pinned revision is active")
                stop(active)
                return
            result = ensure(sha, start_instance=action not in {"verify-pin","check-fixture"}, pinned=True)
            if not smoke and data["version"] != result["version"]:
                raise ValueError("Running product version differs from the episode lock")
            if action in {"capture","rehearse","reset-fixture","check-fixture"}:
                plan = json.loads(plan_path.read_text())
                if plan.get("target") != "platform":
                    raise ValueError("Expected a platform recording plan")
                demo = prepare_demo(result, plan.get("fixture"), reset=action!="check-fixture")
                if action in {"capture","rehearse"}:
                    # Serialize the complete take with startup, pin selection and resets.
                    session_config = json.dumps({"platform":result,"fixture":demo,"rehearse":action=="rehearse"})
                    script = PROJECT / "recording/playwright/session.mjs"
                    subprocess.run(["node",script,args.episode],input=session_config,text=True,check=True)
                result = demo
        print(json.dumps(result, ensure_ascii=False))


if __name__ == "__main__":
    try:
        main()
    except (OSError, RuntimeError, ValueError, KeyError, TypeError, zipfile.BadZipFile,
            subprocess.CalledProcessError) as error:
        sys.exit(str(error))
