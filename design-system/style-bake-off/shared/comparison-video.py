"""Frame-locked 2×2 playback of the reviewed MP4s, using one copy of their common AAC."""
import hashlib
import json
from pathlib import Path
import subprocess as sp

out = Path(__file__).resolve().parents[3] / 'output/style-bake-off'
records = json.loads((out/'qa/summary.json').read_text())['renders']
args, scales = [], []
for index, key in enumerate('abcd'):
    path = out / f'concept-{key}.mp4'
    assert hashlib.sha256(path.read_bytes()).hexdigest() == records[key]['sha256']
    args.extend(['-i', str(path)])
    scales.append(f'[{index}:v]scale=960:540:flags=lanczos,setsar=1[v{index}]')
graph = ';'.join(scales+['[v0][v1][v2][v3]xstack=inputs=4:layout=0_0|960_0|0_540|960_540:shortest=1[grid]'])
dest = out / 'comparison/quad.mp4'
sp.run(['ffmpeg','-v','error','-y',*args,'-filter_complex',graph,'-map','[grid]','-map','0:a:0',
        '-map_metadata','-1','-c:v','libx264','-preset','veryfast','-crf','15','-pix_fmt','yuv420p',
        '-c:a','copy','-movflags','+faststart',dest], check=True)
probe=json.loads(sp.check_output(['ffprobe','-v','error','-show_entries','stream=codec_name,width,height,avg_frame_rate,nb_frames,duration','-of','json',dest]))
v,a=probe['streams']
assert (v['width'],v['height'],v['nb_frames'],v['avg_frame_rate'],v['codec_name'],a['codec_name'])==(1920,1080,'1680','30/1','h264','aac')
sp.run(['ffmpeg','-v','error','-xerror','-i',dest,'-f','null','-'],check=True)
probe.update(sha256=hashlib.sha256(dest.read_bytes()).hexdigest(),inputs={k:r['sha256'] for k,r in records.items()},full_decode='ok')
(out/'qa/quad.json').write_text(json.dumps(probe,indent=2)+'\n')
