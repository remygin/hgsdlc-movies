"""Offline regression tests for platform management. Only temporary files and fake API rows."""
import contextlib
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import zipfile


def manager():
    path = Path(__file__).resolve().parents[1] / "tools/platform/platform.py"
    spec = importlib.util.spec_from_file_location("academy_platform_under_test", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class PlatformTests(unittest.TestCase):
    def setUp(self):
        self.p = manager()
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.p.ROOT = self.root / "private"
        self.p.ROOT.mkdir()
        self.episode = self.root / "episode"
        self.episode.mkdir()
        (self.episode / "beats.json").write_text("{}")
        self.a = "a" * 40
        self.b = "b" * 40

    def evidence(self, sha):
        return {"commit":sha,"version":"2.4.0","verifiedAt":"2026-01-01T10:00:00+00:00"}

    def test_explicit_repin_keeps_history_and_same_pin_is_idempotent(self):
        path, data = self.p.episode_lock(self.episode, allow_new=True)
        self.p.write_lock(path,data,self.evidence(self.a),False)
        self.p.write_lock(path,data,self.evidence(self.a),True)
        with self.assertRaises(ValueError):
            self.p.write_lock(path,data,self.evidence(self.b),False)
        self.assertEqual(len(data["history"]),1)
        self.p.write_lock(path,data,self.evidence(self.b),True)
        _, persisted = self.p.episode_lock(self.episode)
        self.assertEqual([item["commit"] for item in persisted["history"]],[self.a,self.b])

    def test_empty_inconsistent_or_external_lock_is_rejected(self):
        path, data = self.p.episode_lock(self.episode,allow_new=True)
        path.write_text(json.dumps(data))
        with self.assertRaises(ValueError):
            self.p.episode_lock(self.episode)
        self.p.write_lock(path,data,self.evidence(self.a),False)
        for key,value in (("commit",self.b),("version","42.0.0"),("source","https://example.org/x")):
            path.write_text(json.dumps({**data,key:value}))
            with self.assertRaises(ValueError):
                self.p.episode_lock(self.episode)

    def test_cached_pinned_offline_and_unknown_pin_fail_closed(self):
        self.p.select_pinned(self.a)
        with patch.object(self.p,"remote_master",side_effect=AssertionError("network")), \
             patch.object(self.p,"build",side_effect=AssertionError("network")), \
             patch.object(self.p,"verify",return_value={"commit":self.a}):
            with self.assertRaisesRegex(ValueError,"prepare-pin"):
                self.p.ensure(self.a,start_instance=False,pinned=True)
            directory = self.p.ROOT / "jars"
            directory.mkdir()
            jar = directory / (self.a + ".jar")
            def package(commit):
                with zipfile.ZipFile(jar,"w") as archive:
                    archive.writestr("BOOT-INF/classes/static/index.html","<html>")
                    archive.writestr("BOOT-INF/classes/build-info/application-build.properties","build.commit="+commit)
            package(self.b)
            with self.assertRaisesRegex(ValueError,"Packaged application commit"):
                self.p.ensure(self.a,start_instance=False,pinned=True)
            package(self.a)
            self.assertEqual(self.p.ensure(self.a,start_instance=False,pinned=True)["commit"],self.a)
        first = self.p.RUNTIME
        self.p.select_pinned(self.b)
        self.assertNotEqual(first,self.p.RUNTIME)
        self.assertNotEqual(self.p.RUNTIME, self.p.ROOT / "runtime")

    def test_fixture_refuses_non_academy_target(self):
        with self.assertRaisesRegex(ValueError,"outside"):
            self.p.prepare_demo({"commit":self.a,"url":"https://example.org"},self.p.DEMO,True)

    def test_fixture_repeats_and_restores_only_owned_id(self):
        self.p.select_pinned(self.a)
        team_id = "87654321-1111-4567-8101-123456789012"
        rows = [{"default_team":True,"id":"00000000-0000-0000-0000-000000000001","status":"active","name":"Default Team"}]
        users = [{"username":"academy","display_name":"academy"}]
        writes = []
        lose_first_response = True
        def api(path, payload=None, token=None, method=None, extra_headers=None):
            nonlocal lose_first_response
            if path == "/api/projects":
                return b'{"data":[]}'
            if path == "/api/admin/users":
                return json.dumps({"data":users}).encode()
            if method == "POST":
                writes.append(method)
                rows.append(dict(default_team=False,id=team_id,name=payload["name"],status="active",resource_version=1))
                if lose_first_response:
                    lose_first_response = False
                    raise TimeoutError("Lost POST response after database commit")
                reply = rows[-1]
            elif method == "PATCH":
                writes.append(method)
                self.assertEqual(path,"/api/admin/teams/"+team_id)
                self.assertEqual(payload["resource_version"],rows[-1]["resource_version"])
                rows[-1].update(name=payload["name"],status=payload["status"])
                reply = rows[-1]
            else:
                reply = rows
            return json.dumps({"data":reply}).encode()
        evidence = {"commit":self.a,"url":self.p.URL}
        with patch.object(self.p,"session",return_value=contextlib.nullcontext("test")), \
             patch.object(self.p,"owned",return_value=True), patch.object(self.p,"http",side_effect=api):
            with self.assertRaisesRegex(ValueError,"Unknown fixture"):
                self.p.prepare_demo(evidence,{**self.p.DEMO,"version":2},True)
            rows.append({"id":"unknown","default_team":False})
            with self.assertRaisesRegex(ValueError,"refusing to adopt"):
                self.p.prepare_demo(evidence,self.p.DEMO,True)
            rows.pop()
            with self.assertRaises(TimeoutError):
                self.p.prepare_demo(evidence,self.p.DEMO,True)
            first = self.p.prepare_demo(evidence,self.p.DEMO,True)
            self.assertEqual(self.p.prepare_demo(evidence,self.p.DEMO,True),first)
            rows[-1].update(name="changed",status="archived")
            with self.assertRaisesRegex(ValueError,"initial condition"):
                self.p.prepare_demo(evidence,self.p.DEMO,False)
            self.p.prepare_demo(evidence,self.p.DEMO,True)
            self.assertEqual(self.p.prepare_demo(evidence,self.p.DEMO,False),first)
            users.append({"username":"foreign"})
            with self.assertRaisesRegex(ValueError,"Academy-only"):
                self.p.prepare_demo(evidence,self.p.DEMO,True)
            self.assertEqual(writes,["POST","PATCH","PATCH"])


if __name__ == "__main__":
    unittest.main()
