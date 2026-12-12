"""Reproduce the synthetic editor screenshot using Academy's pinned-JAR checks and Playwright."""
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import urllib.error
import uuid

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
OUT = ROOT / "output/style-bake-off/ui"
FLOW = "meetingroom-examples"
PIN = "5cd4e4b71352e9130b787f0d4223e5751fa189e1"
FIXTURE = HERE / "meetingroom-editor-v1.yaml"


def main():
    sys.dont_write_bytecode = True
    spec = importlib.util.spec_from_file_location("academy_platform", ROOT / "tools/platform/platform.py")
    platform = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(platform)
    lock = json.loads((ROOT / "knowledge/research/platform-lock.json").read_text())
    if lock["commit"] != PIN:
        raise ValueError("This capture requires the reviewed research pin")
    jar = platform.validate_jar(PIN, platform.ROOT / "jars" / f"{PIN}.jar")
    OUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="academy-visual-ui-") as directory:
        platform.RUNTIME = Path(directory).resolve()
        platform.STATE = platform.RUNTIME / "instance.json"
        platform.PASSWORD = platform.RUNTIME / "admin-password"
        platform.PORT = 18849
        platform.URL = f"http://127.0.0.1:{platform.PORT}"
        try:
            state = platform.start(PIN, jar, platform.java())
            version = platform.verify(state, PIN)
            if version["version"] != lock["version"]:
                raise ValueError("Version mismatch")
            with platform.session() as token:
                body = dict(flow_id=FLOW, coding_agent="claude", scope="team", platform_code="BACK",
                            lifecycle_status="active", flow_yaml=FIXTURE.read_text(), tags=[],
                            publish=True, release=False, resource_version=0)
                try:
                    platform.http(f"/api/flows/{FLOW}/save", body, token,
                                  extra_headers={"Idempotency-Key": str(uuid.uuid4())})
                except urllib.error.HTTPError as error:
                    raise RuntimeError(f"Fixture: HTTP {error.code}, {error.read().decode()}") from error
                versions = json.loads(platform.http(f"/api/flows/{FLOW}/versions", token=token))["data"]
                published, = [v for v in versions if v["status"] == "published"]
                inputs = dict(origin=platform.URL, token=token, flow=FLOW, version=published["version"],
                              output=str(OUT), platform=dict(commit=PIN, version=version["version"]),
                              fixtureSha256=hashlib.sha256(FIXTURE.read_bytes()).hexdigest())
                subprocess.run(["node", str(HERE / "capture-ui.mjs")], check=True,
                               input=json.dumps(inputs), text=True, cwd=ROOT, env=os.environ.copy())
        finally:
            if platform.STATE.exists():
                platform.stop(platform.load_state())


if __name__ == "__main__":
    main()
