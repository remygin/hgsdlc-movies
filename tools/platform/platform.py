#!/usr/bin/env python3
"""Build a recording instance from GitVerse master and verify the live SHA."""
import argparse
import base64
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
import urllib.request
import zipfile

ROOT = Path(__file__).resolve().parents[2] / ".local/platform"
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


def build(sha, jvm):
    jar = ROOT / "jars" / f"{sha}.jar"
    if jar.exists():
        return jar
    if not SOURCE.exists():
        subprocess.run(["git", "clone", "--single-branch", "--branch", "master", "--depth", "1",
                        UPSTREAM, SOURCE], check=True)
    if output("git", "remote", "get-url", "origin", cwd=SOURCE) != UPSTREAM:
        raise ValueError(f"Unexpected origin in {SOURCE}")
    if output("git", "status", "--porcelain", cwd=SOURCE):
        raise ValueError(f"Source checkout contains local changes: {SOURCE}")
    subprocess.run(["git", "fetch", "--depth=1", "origin", REF], cwd=SOURCE, check=True)
    if output("git", "rev-parse", "FETCH_HEAD", cwd=SOURCE) != sha:
        raise ValueError("master changed while fetching; run up again")
    subprocess.run(["git", "checkout", "--detach", sha], cwd=SOURCE, check=True)
    subprocess.run(["npm", "ci", "--no-audit", "--no-fund"], cwd=SOURCE / "frontend", check=True)
    backend = SOURCE / "backend"
    # Separate clean invocation guarantees correct embedded commit and fresh frontend assets.
    env = {**os.environ, "JAVA_HOME": str(jvm.parent.parent)}
    for tasks in (["clean"], ["bootJar", "--rerun-tasks", "-x", "npmInstall"]):
        subprocess.run(["./gradlew", "--no-daemon", *tasks], cwd=backend, env=env, check=True)
    product, = (backend / "build/libs").glob("*.jar")
    with zipfile.ZipFile(product) as package:
        info = package.read("BOOT-INF/classes/build-info/application-build.properties").decode()
        package.getinfo("BOOT-INF/classes/static/index.html")
        if f"build.commit={sha}" not in info.splitlines():
            raise ValueError("Packaged application commit differs from master")
    jar.parent.mkdir(exist_ok=True)
    tmp = jar.with_suffix(".tmp")
    shutil.copyfile(product, tmp)
    tmp.replace(jar)
    return jar


def save(path, data):
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    tmp.replace(path)


def load_state():
    return json.loads(STATE.read_text()) if STATE.exists() else None


def owned(state):
    if not state:
        return False
    pid = state["pid"]
    jar = ROOT / "jars" / (state["commit"] + ".jar")
    command = subprocess.run(["ps", "-ww", "-p", str(pid), "-o", "command="],
                             capture_output=True, text=True).stdout.strip()
    return command.endswith(f" -jar {jar}") and f"-Duser.home={RUNTIME} " in command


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


def http(path, payload=None, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    data = json.dumps(payload).encode() if payload is not None else None
    req = urllib.request.Request(URL + path, data=data, headers=headers)
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    with opener.open(req, timeout=5) as response:
        return response.read()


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
    credentials = {"username": "academy", "password": PASSWORD.read_text().strip()}
    token = json.loads(http("/api/auth/login", credentials))["data"]["token"]
    try:
        version = json.loads(http("/api/system/version", token=token))["data"]
    finally:
        http("/api/auth/logout", {}, token)
    if version["commit_sha"] != sha:
        raise ValueError("Running backend SHA differs from GitVerse master")
    evidence = {"source": UPSTREAM, "ref": REF, "commit": sha, "version": version["version"],
                "url": URL, "health": health, "verifiedAt": datetime.datetime.now(
                    datetime.timezone.utc).isoformat()}
    save(RUNTIME / "verification.json", evidence)
    print(json.dumps(evidence, ensure_ascii=False))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["up", "verify", "stop"])
    action = parser.parse_args().action
    os.umask(0o077)
    RUNTIME.mkdir(parents=True, exist_ok=True)
    with (ROOT / "operation.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        state = load_state()
        if action == "stop":
            stop(state)
            return
        sha = remote_master()
        if action == "up" and (not owned(state) or state["commit"] != sha):
            jvm = java()
            jar = build(sha, jvm)
            if remote_master() != sha:
                raise ValueError("master advanced during build; run up again")
            stop(state)
            backup_before_update(sha)
            state = start(sha, jar, jvm)
        verify(state, sha)


if __name__ == "__main__":
    try:
        main()
    except (OSError, RuntimeError, ValueError, subprocess.CalledProcessError) as error:
        sys.exit(str(error))
