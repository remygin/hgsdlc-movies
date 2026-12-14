"""Verify the disposable E24 CLI instance under the Academy platform lock."""
import argparse
import datetime
import fcntl
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
LAB = ROOT / ".local/e24"
STUDENT = Path("/private/tmp/e24-student")
URL = "http://127.0.0.1:19824"
FIXTURE = {"id": "e24-clean-cli", "version": 1}
PLAN_SHA = "458c6ccefc6519fb4efb58e377883aad20bb574c072ca59ab2ebe5fffc27afe3"
DIRECT_SHA = "e95871c8de59b7fd69898d6fcfddbeb0ad15d47050787454ac1f3587625a82c9"
COMMIT = "5cd4e4b71352e9130b787f0d4223e5751fa189e1"
CATALOG = "3382b600a41c730e87067abb5422e338a2f8f125"

spec = importlib.util.spec_from_file_location("academy", ROOT / "tools/platform/platform.py")
academy = importlib.util.module_from_spec(spec)
spec.loader.exec_module(academy)


def check(condition, message):
    if not condition:
        raise ValueError(message)


def digest(file):
    with file.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def read_bytes(file):
    check(not file.is_symlink() and file.is_file(), f"Отсутствует обычный файл {file.name}")
    return file.read_bytes()


def read(file):
    return json.loads(read_bytes(file))


def is_direct(plan_sha):
    check(plan_sha in (PLAN_SHA, DIRECT_SHA), "План записи отличается от проверенного e24-clean-cli v1")
    return plan_sha == DIRECT_SHA


def verify_plan(directory):
    _, pin = academy.episode_lock(directory)
    check(pin["commit"] == COMMIT and pin["version"] == "2.4.0", "Другая сборка E24")
    raw = read_bytes(directory / "recording-plan.json")
    plan_sha = hashlib.sha256(raw).hexdigest()
    direct = is_direct(plan_sha)
    plan = json.loads(raw)
    check(plan["fixture"] == FIXTURE and plan["target"] == "platform" and len(plan["steps"]) == (39 if direct else 70),
          "План записи отличается от проверенного e24-clean-cli v1")
    subprocess.run(["node", ROOT / "tools/episode/episode.mjs", "require", directory, "visual"], check=True)
    return pin, plan, plan_sha


def verify_sample(directory, plan_sha):
    file = directory / ("reference.md" if is_direct(plan_sha) else "practice.md")
    sample = re.search(r"^[0-9a-f]{40}$", read_bytes(file).decode("utf-8"), re.M)
    check(sample and sample[0] == COMMIT, "Образец в памятке отличается от pin")
    return sample[0]


def verify_process(directory, label, probe):
    home = LAB / "homes" / label
    check(home.resolve() == home and home.stat().st_uid == os.getuid(), "Неверный профиль CLI")
    install = directory / "research" / (label + "-install.json")
    if probe and not install.exists():
        install = install.parent / "record-adapter" / install.name
    data = read(install)
    check(data["id"] == label and data["commit"] == COMMIT and data["port"] == 19824 and
          data["distribution"] == "http://127.0.0.1:19823" and data["profile"] == "local" and
          data["cli"]["version"] == "2.3.2" and data["tty"]["verified_after_detach"] is True and
          data["initial"] == {"empty_home": True, "user_cli": False, "npm_cache": False,
                              "jar_cache": False, "db": "new, in-memory H2"}, "Нужна новая установка E24")
    info = read(home / ".hgsdlc/hgsdlc.pid")
    pid, jar = info["pid"], Path(info["jar"])
    started = datetime.datetime.fromisoformat(info["startedAt"].replace("Z", "+00:00"))
    check(type(pid) is int and pid > 1 and info["healthUrl"] == URL + "/actuator/health" and
          datetime.datetime.fromisoformat(data["at"]) <= started <= datetime.datetime.fromisoformat(data["completed_at"]) and
          jar.resolve() == jar and jar.parent == home / ".hgsdlc/jars", "Процесс не принадлежит установке")
    command = academy.output("ps", "-p", str(pid), "-o", "command=")
    check(command.endswith(" -jar " + str(jar)), "Не подтверждён процесс CLI")
    listener = academy.output("lsof", "-nP", "-a", "-p", str(pid), "-iTCP:19824", "-sTCP:LISTEN", "-Fn")
    check([x for x in listener.splitlines() if x.startswith("n")] == ["n127.0.0.1:19824"],
          "CLI должен слушать только 127.0.0.1:19824")
    dist_jar, = (LAB / "distribution/cli/dist").glob("*.jar")
    check(digest(academy.validate_jar(COMMIT, jar)) == data["download_sha256"] ==
          data["jar_sha256"] == digest(dist_jar), "JAR не совпадает с раздачей E24")
    check(academy.output("git", "rev-parse", "HEAD", cwd=LAB / "dist-src") == COMMIT and
          not academy.output("git", "status", "--porcelain", cwd=LAB / "dist-src"), "Изменились исходники CLI")
    return {"pid": pid, "started": info["startedAt"], "install_sha256": digest(install),
            "jar_sha256": data["jar_sha256"], "initial": data["initial"]}


def verify_catalog(directory, final):
    check(STUDENT.resolve() == STUDENT and STUDENT.stat().st_uid == os.getuid() and
          STUDENT.stat().st_mode & 0o077 == 0, "Рабочая папка должна быть отдельной и закрытой")
    source = STUDENT / "catalog"
    work = STUDENT / "workspace"
    meta = read(directory / "research/catalog-v1/check.json")
    check(meta["commit"] == CATALOG and meta["schema_commit"] == COMMIT and
          source.resolve() == source and (source / ".git").is_dir() and
          academy.output("git", "branch", "--show-current", cwd=source) == "main" and
          academy.output("git", "rev-parse", "HEAD", cwd=source) == CATALOG and
          not academy.output("git", "status", "--porcelain", cwd=source) and
          digest(source / "flows/meetingroom-booking/1.0/FLOW.yaml") == meta["sha256"],
          "Изменился учебный каталог")
    check(work.resolve() == work and not work.is_symlink(), "Неверный путь рабочей папки")
    if final:
        mirror, = (work / ".catalog-repo").glob("*/.git")
        check(mirror.resolve() == mirror and academy.output("git", "rev-parse", "HEAD", cwd=mirror.parent) == CATALOG,
              "Копия каталога отличается от источника")
    else:
        check(not work.exists(), "Нужна новая рабочая папка E24")
    return {"source": CATALOG, "flow_sha256": meta["sha256"]}


def check_segments(evidence, plan_sha=PLAN_SHA):
    direct = is_direct(plan_sha)
    windows = ["A"] if direct else ["A", "B"]
    ranges = [(1, 2), (3, 39)] if direct else [(1, 2), (3, 39), (40, 41), (42, 70)]
    names = [name + suffix for name in windows for suffix in ("-form.webm", "-session.webm")]
    check([session["name"] for session in evidence["sessions"]] == windows, "Неверные окна входа")
    check([part["filename"] for part in evidence["segments"]] == names, "Перепутаны отрезки")
    for i, window in enumerate(evidence["sessions"]):
        form, session = evidence["segments"][i*2:i*2+2]
        check(form["ended_ms"] <= window["private_start_ms"] < window["private_end_ms"] <= session["started_ms"],
              "Запись пересекает закрытый интервал входа")
        check(window["empty"] is True and window["overview"]["role"] == "ADMIN" and
              window["overview"]["commit_sha"] == COMMIT,
              "Не подтверждены форма, роль или вставка SHA")
        if direct:
            check("paste" not in window and "logout_http" not in window and
                  window["overview"].get("version") == "2.4.0" and window["overview"].get("health") == "UP",
                  "Не подтверждён единственный вход E24")
            continue
        copied = ("version-copied", "recheck-copied")[i]
        proof = window["paste"].get("proof", [])
        check(window["paste"].get("sha") == COMMIT and window["paste"].get("id") == copied and
              [(kind, method) for kind, method, trusted in proof if trusted is True] ==
              [("paste", None), ("input", "insertFromPaste")], "Нет доверенной вставки SHA")
    if not direct:
        check(evidence["sessions"][0]["logout_http"] == 204 and
              evidence["segments"][1]["ended_ms"] <= evidence["segments"][2]["started_ms"],
              "Не подтверждена смена окна")
    duration = evidence["video"]["duration_ms"]
    check(type(duration) is int and duration > 0 and evidence["video"].get("pts_start_ms", 0) == 0,
          "Неверные границы WebM")
    offset = previous_end = 0
    for part, bounds in zip(evidence["segments"], ranges):
        check((part["first_action"], part["last_action"]) == bounds and
              evidence["files"][part["filename"]] == part["sha256"], "Неверные границы или хеш отрезка")
        check(type(part["duration_ms"]) is int and part["duration_ms"] > 0 and
              0 <= part["startup_ms"] <= 80 and part["video_start_ms"] == offset and
              part.get("pts_start_ms", 0) == 0 and 0 <= part["started_ms"] < part["ended_ms"],
              "Неверная точка отсчёта WebM")
        stop = offset + part["duration_ms"]
        for event in evidence["events"][bounds[0]-1:bounds[1]]:
            keys = ("start_ms", "action_ms", "end_ms")
            raw = [event[k] for k in keys]
            video = [event["video_" + k] for k in keys]
            check(event["segment"] == part["filename"] and
                  all(type(t) is int for t in raw + video) and
                  part["started_ms"] <= raw[0] <= raw[1] <= raw[2] <= part["ended_ms"] and raw[0] < raw[2],
                  "Действие вне отрезка")
            check(video == [offset + t - part["started_ms"] for t in raw] and
                  max(offset, previous_end) <= video[0] <= video[1] <= video[2] <= min(stop, duration),
                  "Смещение, обрезка или перекрытие действий в WebM")
            previous_end = video[2]
        offset = stop
    check(abs(offset - duration) <= 80, "Длительность WebM отличается от суммы отрезков")
    check(len(evidence["events"]) == ranges[-1][1] and [event["id"] for event in evidence["events"]] == evidence["actions"],
          "Неполный журнал")


def check_direct_result(evidence, catalog):
    before, after, terminal = evidence["before"], evidence["after"], evidence["terminal"]
    check(before["providers"] == before["records"] == 0 and
          evidence["imports"] == [{"inserted": 1, "skipped": 0, "errors": 0, "status": "completed"}],
          "Не подтверждён первый импорт E24")
    check(evidence["initialFilter"] == "qwen" and evidence["search"] == "" and evidence["cards"] == 1 and
          {"before-selection.png", "filter-selected.png", "card-id.png"} <= evidence["files"].keys(),
          "Не подтверждён выбор сценария без поиска")
    check(terminal["main"] == terminal["head"] == CATALOG and
          json.loads(terminal["health"])["status"] == after["health"] == "UP" and
          after["commit_sha"] == COMMIT and after["providers"] == after["records"] == 1 and
          after["id"] == "meetingroom-booking@1.0" and after["status"] == "published" and
          after["flow_sha256"] == catalog["flow_sha256"] and after["branch"] == "main" and after["checksum"] is True,
          "Не подтверждены источник и опубликованная версия E24")


def run(directory, probe, label):
    pin, plan, plan_sha = verify_plan(directory)
    sample = verify_sample(directory, plan_sha)
    academy.select_pinned(COMMIT)
    checked = academy.ensure(COMMIT, start_instance=False, pinned=True)
    check(checked["version"] == pin["version"], "Версия рабочего стенда отличается от pin")
    process = verify_process(directory, label, probe)
    catalog = verify_catalog(directory, False)
    base = LAB / "record" if probe else directory / "recordings"
    check(base.resolve() == base, "Выходной каталог не должен быть ссылкой")
    base.mkdir(exist_ok=True)
    out = Path(tempfile.mkdtemp(prefix="probe-" if probe else "take-", dir=base))
    print(out.relative_to(ROOT) if out.is_relative_to(ROOT) else out.name, flush=True)
    config = {"pin": pin, "plan": plan, "sample": sample, "catalog": catalog, "out": str(out), "probe": probe}
    result = subprocess.run(["node", HERE / "e24.mjs"], input=json.dumps(config),
                            stdout=subprocess.PIPE, text=True, check=True)
    evidence = json.loads(result.stdout)
    check(verify_process(directory, label, probe) == process and verify_catalog(directory, True) == catalog,
          "Изменился процесс CLI или источник")
    check(verify_plan(directory) == (pin, plan, plan_sha) and verify_sample(directory, plan_sha) == sample,
          "Изменилась редакция E24")
    check(evidence["actions"] == [s["id"] for s in plan["steps"]], "Неполный маршрут E24")
    check_segments(evidence, plan_sha)
    if is_direct(plan_sha):
        check_direct_result(evidence, catalog)
    check(all(name in evidence["files"] for name in ("initial.png", "final.png", "capture.webm")) and
          all(Path(k).name == k and digest(out / k) == v for k, v in evidence["files"].items()),
          "Неверный хеш материала")
    report = {**evidence, "plan_sha256": plan_sha, "at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
              "platform": {"url": URL, "mode": "pinned-cli", "commit": COMMIT, "version": pin["version"],
                           "source": pin["source"], "ref": pin["ref"], "health": evidence["after"]["health"]},
              "fixture": {"fixture": FIXTURE, "verified": True, "commit": COMMIT,
                          "process": process, "catalog": catalog, "mirror": CATALOG}}
    if not probe:
        report.update(ok=True, target="platform")
    with (out / ("probe.json" if probe else "capture.json")).open("x") as stream:
        json.dump(report, stream, indent=2, ensure_ascii=False)
        stream.write("\n")


if __name__ == "__main__":
    os.umask(0o077)
    parser = argparse.ArgumentParser()
    parser.add_argument("directory", type=Path)
    parser.add_argument("--probe", action="store_true", help="Изолированная проверка без квитанции дубля")
    args = parser.parse_args()
    try:
        profile = os.getenv("E24_PROFILE", "")
        check(re.fullmatch(r"[a-z][a-z0-9-]+", profile), "Укажите новый профиль терминала в E24_PROFILE")
        check(not os.getenv("ACADEMY_AUTH_STATE"), "E24 требует две чистые сессии")
        with (academy.ROOT / "operation.lock").open("a") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            run(args.directory.resolve(strict=True), args.probe, profile)
    except (OSError, KeyError, TypeError, ValueError, subprocess.CalledProcessError) as error:
        sys.exit(str(error) if isinstance(error, ValueError) else f"Проверка E24 прервана ({type(error).__name__})")
