"""In-memory checks only. The production record command is not run here."""
from pathlib import Path
import hashlib
import json
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "recording/playwright"))
import e24
from e24 import check_segments, COMMIT, DIRECT_SHA, PLAN_SHA


def timeline(direct=False):
    actions = [str(n) for n in range(1, 40 if direct else 71)]
    fixture = dict(events=[], files={}, sessions=[], segments=[], actions=actions)
    offset = 0
    names = ["A-form.webm", "A-session.webm", "B-form.webm", "B-session.webm"]
    if direct:
        names = names[:2]
    for name, (start, end) in zip(names, [(1, 2), (3, 39), (40, 41), (42, 70)]):
        length = (end-start)*10 + 2
        fixture["files"][name] = name
        fixture["segments"].append(dict(filename=name, first_action=start, last_action=end, sha256=name,
                                        started_ms=start*10, startup_ms=0, ended_ms=end*10+2,
                                        video_start_ms=offset, pts_start_ms=0, duration_ms=length))
        for n in range(start, end+1):
            t = offset + (n-start)*10
            fixture["events"].append(dict(id=str(n), segment=name, start_ms=n*10, action_ms=n*10, end_ms=n*10+1,
                                           video_start_ms=t, video_action_ms=t, video_end_ms=t+1))
        offset += length
    fixture["video"] = {"duration_ms": offset, "pts_start_ms": 0}
    if direct:
        fixture["sessions"].append(dict(name="A", empty=True, private_start_ms=22, private_end_ms=28,
                                        overview=dict(role="ADMIN", commit_sha=COMMIT, version="2.4.0", health="UP")))
        return fixture
    for name, pos, copied in [("A", 22, "version-copied"), ("B", 412, "recheck-copied")]:
        fixture["sessions"].append(dict(name=name, empty=True, logout_http=204, private_start_ms=pos,
                                        private_end_ms=pos+6, overview=dict(role="ADMIN", commit_sha=COMMIT),
                                        paste=dict(id=copied, sha=COMMIT,
                                                   proof=[["paste", None, True], ["input", "insertFromPaste", True]])))
    return fixture


class TestE24(unittest.TestCase):
    def test_only_audited_hashes_and_correct_reference(self):
        directory = Path("example")
        for sha, filename in [(PLAN_SHA, "practice.md"), (DIRECT_SHA, "reference.md")]:
            with self.subTest(sha=sha), patch.object(e24, "read_bytes", return_value=(COMMIT+"\n").encode()) as read:
                self.assertEqual(e24.verify_sample(directory, sha), COMMIT)
                read.assert_called_once_with(directory / filename)
                read.return_value = b"0"*40
                with self.assertRaises(ValueError):
                    e24.verify_sample(directory, sha)
        with self.assertRaises(ValueError):
            e24.is_direct("0" * 64)

    def test_both_routes_require_exact_plan_pin_and_visual_gate(self):
        directory = Path("example")
        pin = {"commit": COMMIT, "version": "2.4.0"}
        for key, size in (("PLAN_SHA", 70), ("DIRECT_SHA", 39)):
            raw = json.dumps(dict(target="platform", fixture=e24.FIXTURE, steps=[{}]*size)).encode()
            sha = hashlib.sha256(raw).hexdigest()
            with self.subTest(size=size), patch.object(e24, key, sha), \
                    patch.object(e24.academy, "episode_lock", return_value=(None, pin)) as lock, \
                    patch.object(e24, "read_bytes", return_value=raw) as read, \
                    patch.object(e24.subprocess, "run") as gate:
                self.assertEqual(e24.verify_plan(directory), (pin, json.loads(raw), sha))
                gate.assert_called_once_with(["node", e24.ROOT / "tools/episode/episode.mjs",
                                              "require", directory, "visual"], check=True)
                gate.side_effect = e24.subprocess.CalledProcessError(1, "require")
                with self.assertRaises(e24.subprocess.CalledProcessError):
                    e24.verify_plan(directory)
                read.return_value = raw + b" "
                with self.assertRaises(ValueError):
                    e24.verify_plan(directory)
                read.return_value = raw
                for bad in ({"commit": "a"*40}, {"version": "2.4.1"}):
                    lock.return_value = (None, {**pin, **bad})
                    with self.assertRaises(ValueError):
                        e24.verify_plan(directory)

    def test_direct_is_one_private_gap_with_no_paste(self):
        check_segments(timeline(True), DIRECT_SHA)
        for data, sha in [(timeline(), DIRECT_SHA), (timeline(True), PLAN_SHA), (timeline(True), "0"*64)]:
            with self.assertRaises(ValueError):
                check_segments(data, sha)
        for group, i, name, value in [
            ("sessions", 0, "private_start_ms", 21), ("sessions", 0, "private_end_ms", 31),
            ("sessions", 0, "paste", {}), ("sessions", 0, "logout_http", 204),
            ("sessions", 0, "empty", False), ("sessions", 0, "name", "B"),
            ("sessions", 0, "overview", dict(role="ADMIN", commit_sha="x", version="2.4.0", health="UP")),
            ("segments", 1, "first_action", 2), ("segments", 1, "last_action", 38),
            ("segments", 1, "video_start_ms", 0), ("segments", 1, "sha256", "bad"),
            ("events", 2, "segment", "A-form.webm"), ("events", -1, "video_end_ms", 500),
        ]:
            with self.subTest(name=name):
                data = timeline(True)
                data[group][i][name] = value
                with self.assertRaises(ValueError):
                    check_segments(data, DIRECT_SHA)

    def test_direct_validates_publication_source_and_empty_search(self):
        catalog = {"flow_sha256": "f"*64}
        imported = dict(inserted=1, skipped=0, errors=0, status="completed")
        data = dict(before=dict(providers=0, records=0), imports=[imported], initialFilter="qwen", search="", cards=1,
                    files={name+".png": "test" for name in ("before-selection", "filter-selected", "card-id")},
                    terminal=dict(health='{"status":"UP"}', main=e24.CATALOG, head=e24.CATALOG),
                    after=dict(health="UP", commit_sha=COMMIT, providers=1, records=1, branch="main", checksum=True,
                               id="meetingroom-booking@1.0", status="published", **catalog))
        e24.check_direct_result(data, catalog)
        for delta in [{"imports": [imported, imported]}, {"imports": [{**imported, "errors": 1}]},
                      {"search": "meetingroom-booking"}, {"initialFilter": "claude"}, {"cards": 2}, {"files": {}},
                      {"terminal": {**data["terminal"], "head": "wrong"}},
                      {"after": {**data["after"], "flow_sha256": "wrong"}},
                      {"after": {**data["after"], "checksum": False}},
                      {"after": {**data["after"], "status": "draft"}}]:
            with self.subTest(delta=delta), self.assertRaises(ValueError):
                e24.check_direct_result({**data, **delta}, catalog)

    def test_isolated_windows(self):
        check_segments(timeline())

    def test_rejects_bad_evidence(self):
        for group, index, field, invalid in [
            ("sessions", 0, "private_start_ms", 21), ("sessions", 1, "private_end_ms", 421),
            ("sessions", 0, "logout_http", 401), ("sessions", 1, "name", "A"),
            ("sessions", 1, "empty", False), ("sessions", 0, "paste", {"sha": "abc"}),
            ("sessions", 0, "overview", {"role": "VIEWER", "commit_sha": COMMIT}),
            ("segments", 2, "first_action", 39), ("segments", 0, "sha256", "wrong"),
            ("events", 2, "start_ms", 23), ("events", 39, "segment", "segment-0"),
            ("events", 41, "id", "invalid"), ("events", 2, "action_ms", 23),
            ("events", 4, "video_end_ms", -1), ("events", 4, "video_action_ms", 30),
            ("events", 4, "video_start_ms", 77), ("segments", 0, "pts_start_ms", 100),
            ("segments", 1, "startup_ms", 100), ("segments", 2, "video_start_ms", -1)
        ]:
            with self.subTest(field=field):
                evidence = timeline()
                evidence[group][index][field] = invalid
                with self.assertRaises(ValueError):
                    check_segments(evidence)

    def test_inverted_events(self):
        data = timeline()
        first, second = data["events"][3:5]
        for key in ("start_ms", "action_ms", "end_ms", "video_start_ms", "video_action_ms", "video_end_ms"):
            first[key], second[key] = second[key], first[key]
        with self.assertRaises(ValueError):
            check_segments(data)

    def test_reused_media(self):
        data = timeline()
        for key in ("filename", "sha256"):
            data["segments"][2][key] = data["segments"][0][key]
        for event in data["events"][39:41]:
            event["segment"] = "A-form.webm"
        with self.assertRaises(ValueError):
            check_segments(data)

    def test_both_paste_events_must_be_trusted(self):
        for key, value in (("id", "version-copied"), ("proof", [["paste", None, False]]),
                           ("proof", [["paste", None, True], ["input", "insertFromPaste", False]])):
            data = timeline()
            data["sessions"][1]["paste"][key] = value
            with self.assertRaises(ValueError):
                check_segments(data)

    def test_truncation(self):
        for clipped in (False, True):
            data = timeline()
            event = data["events"][-1]
            data["segments"][-1]["duration_ms"] -= 2
            data["video"]["duration_ms"] -= 2
            if clipped:
                event["video_end_ms"] = data["video"]["duration_ms"]
            with self.assertRaises(ValueError):
                check_segments(data)


if __name__ == "__main__":
    unittest.main()
