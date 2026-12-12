"""Rebuild the single research guide track with the offline macOS Milena voice."""
import json
import shutil
import subprocess
import tempfile
import wave
from pathlib import Path

shared = Path(__file__).resolve().parent
repo = shared.parents[2]
contract = json.loads((shared / 'scene-contract.json').read_text())
audio = contract['audio']
rate = audio['sample_rate']
samples = bytearray(round(contract['duration'] * rate) * 2)
out = repo / audio['file']
out.parent.mkdir(parents=True, exist_ok=True)
with tempfile.TemporaryDirectory() as tmp:
    for cue in contract['cues']:
        aiff = Path(tmp) / 'cue.aiff'
        subprocess.run(['say', '-v', audio['voice'], '-r', str(audio['rate']),
                        '-o', str(aiff), cue['text']], check=True)
        pcm = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(aiff), '-f',
                                       's16le', '-ar', str(rate), '-ac', '1', 'pipe:1'])
        start = round(cue['start'] * rate) * 2
        if not pcm or len(pcm) > round((cue['end'] - cue['start']) * rate) * 2:
            raise RuntimeError(f"Check voice duration for {cue['id']}")
        samples[start:start + len(pcm)] = pcm
    raw = Path(tmp) / 'joined.wav'
    with wave.open(str(raw), 'wb') as stream:
        stream.setparams((1, 2, rate, 0, 'NONE', 'not compressed'))
        stream.writeframes(samples)
    normalized = Path(tmp) / 'normalized.wav'
    subprocess.run(['node', str(repo/'tools/media/media.mjs'), 'normalize',
                    str(raw), str(normalized)], check=True)
    shutil.copyfile(normalized, out)
