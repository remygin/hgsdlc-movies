"""Align Russian narration to canonical paragraphs using local audio and optional word marks.

Requires FFmpeg, NumPy, vosk and an unpacked Russian model with dynamic grammar.
All inputs must be local. No model downloads or voice synthesis occur.

python align.py --canon EPISODE/beats.json --model MODEL b01 TAKE.wav REPORT.json

The optional --timestamps file contains [{text,start,end}, ...] or {words:[...]}.
Times are seconds from the beginning of the decoded input. Free ASR differences
locate passages for review. A grammar-constrained match cannot confirm diction.
"""

import argparse
import hashlib
import importlib.metadata
import json
import math
import re
import subprocess
import wave
from collections import Counter
from pathlib import Path

import numpy as np
import vosk

RATE = 16000
ALIASES = {"human": "хьюман", "guided": "гайдид", "sdlc": "эс ди эл си",
           "mcp": "эм си пи", "ai": "эй ай", "ии": "и и"}


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def tokens(text):
    return re.findall(r"[a-zа-яё0-9]+", text.lower().replace("\u0301", ""))


def phonetic(word):
    return [t for part in tokens(word) for t in ALIASES.get(part, part).split()]


def key(word):
    return "".join(phonetic(word)).replace("ё", "е")


def paragraphs(book, selector):
    shots = []
    for beat in book["beats"]:
        for line in beat["narration"].strip().split("\n\n"):
            shots.append(dict(id=f"S{len(shots)+1:02d}", beat=beat["id"], line=line))
    match = re.fullmatch(r"S(\d+)-S(\d+)", selector)
    if match:
        lo, hi = map(int, match.groups())
        if not 1 <= lo <= hi <= len(shots):
            raise ValueError("Invalid shot range")
        return shots[lo-1:hi]
    result = [s for s in shots if s["beat"] == selector]
    if not result:
        raise ValueError("Unknown beat")
    return result


def decode(model, pcm, grammar=None):
    args = [] if grammar is None else [json.dumps(grammar, ensure_ascii=False)]
    recognizer = vosk.KaldiRecognizer(model, RATE, *args)
    recognizer.SetWords(True)
    rows = []
    for offset in range(0, len(pcm), 8000):
        if recognizer.AcceptWaveform(pcm[offset:offset+8000]):
            rows.extend(json.loads(recognizer.Result()).get("result", []))
    rows.extend(json.loads(recognizer.FinalResult()).get("result", []))
    if not rows:
        raise ValueError("No speech detected")
    return rows


def split_for_grammar(model, token):
    """Split an out-of-vocabulary word into known pieces for decoding only."""
    if model.vosk_model_find_word(token) >= 0:
        return [token]
    best = {0: (0, [])}
    for i in range(1, len(token)+1):
        choices = [(cost + 1 + 1/(i-j), parts+[token[j:i]])
                   for j, (cost, parts) in best.items()
                   if model.vosk_model_find_word(token[j:i]) >= 0]
        if choices:
            best[i] = min(choices)
    return best.get(len(token), (None, ["[unk]"]))[1]


def align_parts(canonical, observed):
    """Monotonic minimum-edit path. Keep substitutions, omissions and insertions for review."""
    a = [key(part) for _, part in canonical]
    b = [key(row["word"]) for row in observed]
    costs = [list(range(len(b)+1))]
    for i, expected in enumerate(a, 1):
        row = [i]
        prev = costs[-1]
        for j, heard in enumerate(b, 1):
            row.append(min(row[-1]+1, prev[j]+1, prev[j-1]+int(expected != heard)))
        costs.append(row)
    i, j = len(a), len(b)
    spans, differences = {}, []
    while i or j:
        if i and j and costs[i][j] == costs[i-1][j-1] + int(a[i-1] != b[j-1]):
            i, j = i-1, j-1
            index, part = canonical[i]
            spans.setdefault(index, []).insert(0, observed[j])
            if a[i] == b[j]:
                continue
            kind, heard = "replace", observed[j]
        elif i and costs[i][j] == costs[i-1][j] + 1:
            i -= 1
            index, part = canonical[i]
            kind, heard = "delete", None
        else:
            j -= 1
            index, part = canonical[max(0, i-1)][0], None
            kind, heard = "insert", observed[j]
        differences.append(dict(kind=kind, index=index, expected=part, asr=heard))
    return spans, differences[::-1]


def provider_spans(path, words, duration):
    """Collapse phonetic spellings, keeping the provider's actual start and end times."""
    data = read(path)
    if isinstance(data, dict):
        data = data["words"]
    result, index, partial, last = {}, 0, "", 0
    for item in data:
        raw = item.get("text", item.get("word"))
        if not key(raw):
            continue
        start, end = float(item["start"]), float(item["end"])
        if not (last <= start < end <= duration+.001 and start < duration):
            raise ValueError(f"Provider word outside audio or overlapping at {raw!r}")
        last = end
        partial += key(raw)
        if index >= len(words) or not key(words[index]).startswith(partial):
            raise ValueError(f"Provider text mismatch at canonical token {index} ({raw!r})")
        result.setdefault(index, []).append(dict(word=raw, start=start, end=min(end, duration)))
        if partial == key(words[index]):
            index += 1
            partial = ""
    if index != len(words) or partial:
        raise ValueError("Incomplete provider word marks")
    return result


def pauses(pcm):
    """Low-energy intervals of at least 100 ms in 5 ms RMS windows."""
    samples = np.frombuffer(pcm, dtype="<i2").astype(np.float32) / 32768
    hop = RATE//200
    rms = np.sqrt((samples[:len(samples)//hop*hop].reshape(-1, hop)**2).mean(axis=1))
    threshold = max(-56., min(-42., 20*math.log10(max(1e-8, np.percentile(rms, 90)))-30))
    silent = rms < 10**(threshold/20)
    boundaries = np.flatnonzero(np.diff(np.r_[False, silent, False])).reshape(-1, 2)
    return round(threshold, 2), [dict(start=round(int(a)/200, 3), end=round(int(b)/200, 3))
                                for a, b in boundaries if b-a >= 20]


def cuts(shots, quiet):
    """Choose actual points of low energy between adjacent utterances."""
    for left, right in zip(shots, shots[1:]):
        lo, hi = left["end"], right["start"]
        gap = dict(before=left["id"], after=right["id"], start=lo, end=hi, cut=None)
        candidates = [p for p in quiet if p["start"] <= hi+.12 and p["end"] >= lo-.12
                      and left["start"] < p["start"] and p["end"] < right["end"]]
        if candidates:
            p = min(candidates, key=lambda x: abs(x["start"]+x["end"]-lo-hi))
            gap.update(silence=p, cut=round((p["start"]+p["end"])/2, 4))
        yield gap


def process(args):
    shots = paragraphs(read(args.canon), args.selector)
    if not args.audio.is_file() or not (args.model / "am/final.mdl").is_file():
        raise ValueError("A local audio file and an unpacked model are required")
    if args.output.resolve() in {p.resolve() for p in (args.audio, args.canon, args.timestamps) if p}:
        raise ValueError("Output must be separate from inputs")
    pcm = subprocess.check_output(["ffmpeg", "-nostdin", "-xerror", "-v", "error", "-protocol_whitelist",
                                   "file", "-format_whitelist", "wav,mp3,flac,aiff,ogg,aac,mov,mp4,m4a,3gp,3g2,mj2,matroska,webm",
                                   "-i", str(args.audio.resolve()), "-map", "0:a:0",
                                   "-ar", str(RATE), "-ac", "1", "-f", "s16le", "pipe:1"])
    if args.audio.suffix.lower() == ".wav":
        with wave.open(str(args.audio), "rb") as wav:
            duration = round(wav.getnframes()/wav.getframerate(), 6)
    else:
        duration = round(len(pcm)/(2*RATE), 6)
    vosk.SetLogLevel(-1)
    model = vosk.Model(str(args.model))
    words, ids, expected, restricted, grammar = [], [], [], [], []
    for shot in shots:
        phrase = []
        for word in shot["line"].split():
            if not key(word):
                continue
            index = len(words)
            words.append(word)
            ids.append(shot["id"])
            for part in phonetic(word):
                expected.append((index, part))
                for piece in split_for_grammar(model, part):
                    restricted.append((index, piece))
                    phrase.append(piece)
        grammar.append(" ".join(phrase))
    provider = provider_spans(args.timestamps, words, duration) if args.timestamps else None
    free = decode(model, pcm)
    guided = decode(model, pcm, grammar+["[unk]"])
    check, diff = align_parts(expected, free)
    bounds, guided_diff = align_parts(restricted, guided)
    for problem in diff + guided_diff:
        n = problem["index"]
        problem.update(shot=ids[n], word=words[n])
    free_problems = {p["index"] for p in diff if p["kind"] != "insert"}
    guided_problems = {p["index"] for p in guided_diff if p["kind"] != "insert"}
    threshold, quiet = pauses(pcm)
    result, conflicts = [], []
    for i, word in enumerate(words):
        spans = bounds.get(i, [])
        source = "constrained"
        if provider:
            spans, source = provider[i], "provider"
        elif not spans and i in check:
            spans, source = check[i], "free"
        if not spans:
            result.append(dict(word=word, start=None, end=None, confidence=None, source="unresolved"))
            continue
        score = min(s["conf"] for s in spans) if not provider else None
        if provider and i in bounds:
            start_delta = round(spans[0]["start"] - bounds[i][0]["start"], 4)
            end_delta = round(spans[-1]["end"] - bounds[i][-1]["end"], 4)
            if max(abs(start_delta), abs(end_delta)) > .2:
                conflicts.append(dict(index=i, shot=ids[i], word=word,
                                      start_delta=start_delta, end_delta=end_delta))
        result.append(dict(word=word, start=round(spans[0]["start"], 6),
                           end=round(spans[-1]["end"], 6), confidence=score, source=source,
                           free_match=i not in free_problems, constrained_match=i not in guided_problems))
    for shot in shots:
        group = [r for i, r in enumerate(result) if ids[i] == shot["id"]]
        active = [r for r in group if r["start"] is not None]
        if not active:
            raise ValueError(f"No speech aligned for {shot['id']}")
        start, end = active[0]["start"], active[-1]["end"]
        shot.update(start=start, end=end, words=group,
                    pauses=[p for p in quiet if start < p["start"] and p["end"] < end])
    unresolved, finish = [], 0
    for i, row in enumerate(result):
        if row["start"] is None or not finish <= row["start"] < row["end"] <= duration:
            unresolved.append(dict(shot=ids[i], word=row["word"], index=i))
        if row["end"] is not None:
            finish = row["end"]
    return dict(duration=duration, shots=shots, pauses=quiet, silence_dbfs=threshold,
                boundaries=list(cuts(shots, quiet)), timing_conflicts=conflicts,
                audio_sha256=digest(args.audio), canon_sha256=digest(args.canon),
                provider_sha256=digest(args.timestamps) if provider else None,
                vosk_version=importlib.metadata.version("vosk"), model=args.model.name,
                acoustic_sha256=digest(args.model / "am/final.mdl"),
                source="provider" if provider else "constrained Vosk + minimum-edit alignment",
                words_total=len(words), free_token_matches=len(words)-len(free_problems),
                free_edits=Counter(p["kind"] for p in diff),
                unresolved=unresolved, diff=diff, constrained_diff=guided_diff,
                free=free, constrained=guided)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--canon", required=True, type=Path, help="Local beats.json")
    parser.add_argument("--model", required=True, type=Path, help="Local unpacked Vosk Russian model")
    parser.add_argument("--timestamps", type=Path, help="Array of {text,start,end} in seconds")
    parser.add_argument("selector", help="Beat ID or S01-S04 range")
    parser.add_argument("audio", type=Path)
    parser.add_argument("output", type=Path)
    opts = parser.parse_args()
    report = process(opts)
    opts.output.write_text(json.dumps(report, ensure_ascii=False, indent=2)+"\n", encoding="utf-8")
    print(opts.selector, report["duration"], len(report["shots"]), "shots,",
          len(report["unresolved"]), "unresolved,", len(report["diff"]), "free-ASR edits")
    if report["unresolved"]:
        raise SystemExit("Check missing or nonmonotone word marks before using this report")
