"""QA for the 46-second reference cut. Fail closed if assets or timing drift."""
import hashlib, json, statistics, subprocess
from pathlib import Path
R=Path(__file__).resolve().parents[2]
O=R/'output/phase7'
Q=O/'qa'
def hashfile(f):
    return hashlib.sha256(f.read_bytes()).hexdigest()
def run(*a):
    return subprocess.check_output(list(map(str,a)))
def report(name):
    return json.loads((Q/name).read_text())
build,seek,hf=map(report,['build.json','seek.json','check.json'])
for path,expected in build['sha256'].items():
    assert hashfile(R/path)==expected,path
assert seek['scene']==build['sha256']['design-system/showcase/composition/scene.js']
assert not seek['errors'] and len(seek['samples'])==123
assert all(f[2]=='loaded' for f in seek['info']['fonts']) and len(seek['info']['fonts'])==6
assert all(r['width']<=r['max'] for r in seek['info']['sizes'])
for at in {s['at'] for s in seek['samples']}:
    hashes=[s['hash'] for s in seek['samples'] if s['at']==at]
    assert len(hashes)==3 and len(set(hashes))==1
assert hf['ok'] and not hf['browserSkipped'] and hf['layout']['samples']
for k in ('lint','runtime','layout','contrast'):
    assert hf[k]['ok'] and not hf[k].get('warningCount') and not hf[k].get('errorCount')
warnings=[f['code'] for section in hf.values() if isinstance(section,dict)
          for f in section.get('findings',[]) if f['severity']=='warning']
assert set(warnings)<= {'film_silent'},warnings
assert hf['_meta']['version']=='0.10.36'
assert hashfile(O.parent/'phase65/review.mp4')=='cf9719096dd2b8b8986f3fbd0512a776a9194518340372fe14b8e6e83300355a'
movie=O/'showcase.mp4'
v,=json.loads(run('ffprobe','-v','error','-show_entries','stream=codec_name,width,height,avg_frame_rate,nb_frames,duration,pix_fmt','-of','json',movie))['streams']
assert (v['codec_name'],v['width'],v['height'],v['avg_frame_rate'],v['pix_fmt'])==('h264',1920,1080,'30/1','yuv420p')
assert float(v['duration'])==seek['info']['duration']==build['seconds']==46
n=int(v['nb_frames'])
raw=run('ffmpeg','-v','error','-xerror','-i',movie,'-vf','scale=96:54,format=gray','-f','rawvideo','-')
size=96*54
assert n==1380 and len(raw)==n*size
std=[statistics.pstdev(raw[i:i+size]) for i in range(0,len(raw),size)]
assert min(std)>1
# Compare the real 308 x 106 CSS px node with its unmasked enlargement at 28s.
def patch(src,filters,*options):
    return run('ffmpeg','-v','error',*options,'-i',src,'-frames:v','1','-vf',filters+',scale=308:106,format=gray','-f','rawvideo','-')
source=patch(R/'output/phase64/ui/flow-editor.png','crop=616:212:1116:896')
frame=patch(movie,'crop=952:328:764:314','-ss',28)
assert len(source)==len(frame)==308*106
mae=statistics.mean(abs(a-b) for a,b in zip(source,frame))
assert mae<6 and statistics.pstdev(frame)>10
# Sample core strokes and background inside known subtitle/title crops.
# A local estimate on exported pixels, not a full glyph accessibility audit.
def contrast(t,box):
    buf=run('ffmpeg','-v','error','-ss',t,'-i',movie,'-frames:v','1','-vf','crop='+box+',format=rgb24','-f','rawvideo','-')
    linear=[v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in (i/255 for i in range(256))]
    values=sorted(.2126*linear[r]+.7152*linear[g]+.0722*linear[b] for r,g,b in zip(buf[::3],buf[1::3],buf[2::3]))
    return round((values[int(len(values)*.98)]+.05)/(values[int(len(values)*.25)]+.05),2)
ratios={str(t):contrast(t,box) for t,box in [(4,'960:70:480:570'),(11,'1340:88:208:598'),
 (18,'500:76:198:724'),(25,'610:52:656:924'),(28,'490:60:190:722'),
 (36,'330:78:330:772'),(45,'1400:100:260:792')]}
assert min(ratios.values())>=4.5,ratios
files=[movie,*sorted(O.glob('showcase-*.jpg')),Q/'build.json',Q/'seek.json',Q/'check.json']
result=dict(sha256={p.name:hashfile(p) for p in files},bytes=movie.stat().st_size,
    video=v,audio_streams=0,decoded=n,warnings=warnings,contrast_samples=ratios,minimum_frame_stddev=round(min(std),3),
    minimum_at=round(std.index(min(std))/30,3),node_luma_mae=round(mae,3),
    layout_samples=len(hf['layout']['samples']),seek_samples=len(seek['samples']),
    versions={cmd:run(*cmd.split()).decode().splitlines()[0] for cmd in ('node -v','ffmpeg -version','ffprobe -version')})
(Q/'verified.json').write_text(json.dumps(result,indent=2))
print(json.dumps(result,indent=2))
