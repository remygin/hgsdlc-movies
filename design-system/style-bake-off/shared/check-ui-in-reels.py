"""Verify the photographed version/status against the decoded 36.7 s frame."""
import hashlib
import json
from pathlib import Path
import statistics
import subprocess

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "output/style-bake-off"
FRAME = OUT / "ui/flow-editor.png"
SHA = "e0129bfae29f06e8d4ba45a23d147b22b67d11a634c718c78babdddd3a769821"
# Measured crop of the version/status at the end of each camera move, x/y/w/h.
REGIONS = {"a": (317,568,365,98), "b": (346,587,397,107),
           "c": (323,573,370,99), "d": (368,605,426,115)}


def decode(args):
    return subprocess.check_output(["ffmpeg","-v","error",*args,"-frames:v","1",
                                    "-pix_fmt","gray","-f","rawvideo","-"])


def main():
    assert hashlib.sha256(FRAME.read_bytes()).hexdigest() == SHA
    result = {"source_pixel_region": [222,464,290,78], "source_sha256": SHA,
              "mark_seconds": 36.7, "method": "FFmpeg grayscale source crop, bilinear size match, "
              "Pearson correlation with decoded MP4 version/status region", "reels": []}
    for key, (x,y,w,h) in REGIONS.items():
        file = OUT / f"concept-{key}.mp4"
        stream = subprocess.check_output(["ffprobe","-v","error","-select_streams","a:0",
                                          "-show_entries","stream=channels","-of","csv=p=0",file],
                                         text=True).strip()
        assert stream == "1", f"Expected final mono export: {file}"
        reference = decode(["-i",str(FRAME),"-vf",f"format=gray,crop=290:78:222:464,scale={w}:{h}:flags=bilinear"])
        frame = decode(["-ss","36.7","-i",str(file),"-vf",f"format=gray,crop={w}:{h}:{x}:{y}"])
        correlation = statistics.correlation(reference, frame)
        assert correlation >= 0.97, f"UI crop mismatch: {key}: {correlation}"
        result["reels"].append({"concept": key, "sha256": hashlib.sha256(file.read_bytes()).hexdigest(),
                                "region":[x,y,w,h], "correlation":round(correlation,6)})
    (OUT / "qa/ui-frame-match.json").write_text(json.dumps(result,indent=2)+"\n")
    for reel in result["reels"]:
        print(reel["concept"],reel["correlation"])


if __name__ == "__main__":
    main()
