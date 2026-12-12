"""Offline unit tests. Run alongside align.py with Python, NumPy and Vosk installed."""

import json
import tempfile
import unittest
from pathlib import Path

import numpy as np

from align import align_parts, paragraphs, pauses, phonetic, provider_spans, cuts, RATE


class Alignment(unittest.TestCase):
    def marks(self, words, measured, duration=4):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d)/"timestamps.json"
            p.write_text(json.dumps(measured), encoding="utf-8")
            return provider_spans(p, words, duration)

    def test_map_spoken_spelling_and_keep_observed_endpoints(self):
        rows = [dict(text=text, start=start, end=end) for text, start, end in [
            ("И-и", .1, .32), ("узел", .35, .63), ("Хьюман", .7, 1.1), ("Гайдид", 1.11, 1.5),
            ("эс", 1.5, 1.7), ("ди", 1.76, 1.97), ("эл", 2, 2.25), ("си.", 2.25, 2.53),
            ("эм-си-пи", 2.75, 3.2), ("за́пуск", 3.3, 3.68)]]
        words = ["ИИ-узел", "Human", "Guided", "SDLC.", "MCP", "запуск"]
        spans = self.marks(words, {"words": rows})
        self.assertEqual(len(spans), len(words))
        self.assertEqual([s["word"] for s in spans[3]], ["эс", "ди", "эл", "си."])
        self.assertEqual((spans[3][0]["start"], spans[3][-1]["end"]), (1.5, 2.53))
        self.assertEqual(len(spans[0]), 2)

    def test_ai_preserves_canonical_boundaries_across_spoken_variants(self):
        for word, suffix in [("AI", ""), ("AI-узел", "узел"), ("AI-агент.", "агент"),
                             ("AI-узлу,", "узлу"), ("AI-агентов", "агентов")]:
            expected = ["эй", "ай"] + ([suffix] if suffix else [])
            self.assertEqual(phonetic(word), expected)
            for spelling in ["Эй-ай", "Эй ай", "Э́й-ай"]:
                joined = spelling + ("-" + suffix if suffix else "")
                for parts in [[joined], joined.replace("-", " ").split(), [spelling] + expected[2:]]:
                    with self.subTest(word=word, parts=parts):
                        rows = [dict(text=t, start=.15 + i*.4, end=.5 + i*.4)
                                for i, t in enumerate(parts + ["готов."])]
                        spans = self.marks([word, "готов."], rows)
                        self.assertEqual([r["word"] for r in spans[0]], parts)
                        self.assertEqual(spans[0][0]["start"], rows[0]["start"])
                        self.assertEqual(spans[0][-1]["end"], rows[-2]["end"])
                        self.assertEqual(spans[1][0]["start"], rows[-1]["start"])

    def test_ai_and_archived_russian_initials_are_distinct(self):
        for word, wrong in [("AI", "И-и"), ("ИИ", "Эй-ай"), ("AI-узел", "Эй-узел")]:
            with self.subTest(word=word), self.assertRaises(ValueError):
                self.marks([word], [dict(text=wrong, start=.1, end=.5)])

    def test_bad_provider_data(self):
        a = dict(text="текст", start=.1, end=1)
        for rows in [[], [dict(a, start=1.1)], [dict(a, end=8)], [dict(a, text="часть")],
                     [a, dict(a, start=.95)], [a, dict(a, start=1, end=2)]]:
            with self.assertRaises(ValueError):
                self.marks(["текст"], rows)

    def test_insertions_and_omissions_are_reported(self):
        canon = list(enumerate("наш тест для команды".split()))
        for text, issue in [("наш тест тест для команды", "insert"),
                            ("наш тест команды", "delete"), ("наш тест для группы", "replace")]:
            _, diff = align_parts(canon, [dict(word=t) for t in text.split()])
            self.assertEqual([r["kind"] for r in diff], [issue])

    def test_silence_uses_pcm(self):
        pcm = np.full(RATE, 2000, dtype="<i2")
        pcm[RATE//5:RATE//2] = 0
        _, quiet = pauses(pcm.tobytes())
        gap = list(cuts([dict(id="S01", start=0, end=.22),
                         dict(id="S02", start=.48, end=1)], quiet))
        self.assertEqual(quiet, [{"start": .2, "end": .5}])
        self.assertEqual(gap[0]["cut"], .35)

    def test_selector_spans_beats(self):
        book = {"beats": [dict(id="b01", narration="А.\n\nБ."), dict(id="b02", narration="В.")]}
        self.assertEqual([s["id"] for s in paragraphs(book, "S02-S03")], ["S02", "S03"])
        self.assertEqual([s["id"] for s in paragraphs(book, "b02")], ["S03"])
        with self.assertRaises(ValueError):
            paragraphs(book, "S01-S04")


if __name__ == "__main__":
    unittest.main()
