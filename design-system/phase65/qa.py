"""Decode every picture, compare AAC payloads by scene, record the exact delivered bytes."""
import json,sys,hashlib,subprocess as sp,re
from pathlib import Path
from statistics import pstdev
D=Path(__file__).resolve().parent
O=D.parents[1]/'output/phase65'
M=O
count=json.loads((O/'audio/timing.json').read_text())['frames']
def hashdata(data):return hashlib.sha256(data).hexdigest()
def run(*a):return sp.check_output(list(map(str,a)))
n='review'
p=M/'review.mp4'
check=json.loads((O/'qa/review-check.log').read_text())
assert check['ok'] and check['runtime']['ok'] and check['lint']['ok'] and not check['browserSkipped']
v,a=json.loads(run('ffprobe','-v','error','-show_entries','stream=codec_name,width,height,avg_frame_rate,nb_frames,duration,sample_rate,channels,pix_fmt','-of','json',p))['streams']
assert (v['width'],v['height'],v['avg_frame_rate'],v['nb_frames'],v['codec_name'])==(1920,1080,'30/1',str(count),'h264')
assert a['codec_name']=='aac' and a['sample_rate']=='48000' and a['channels']==1 and abs(float(a['duration'])-count/30)<.001 and abs(float(v['duration'])-count/30)<.001
def aac(f):return hashdata(run('ffmpeg','-v','error','-xerror','-i',f,'-map','0:a','-c:a','copy','-f','adts','-'))
audio=aac(p)
dry=O/'audio/voice.wav'
encoded=hashdata(run('ffmpeg','-v','error','-i',dry,'-c:a','aac','-b:a','160k','-f','adts','-'))
assert audio==encoded,'unexpected audio mix'
for previous in [O/'rough.mp4', O/'qa/pass2/review.mp4']:
    if previous.exists(): assert audio==aac(previous)
assert hashdata((O.parent/'phase63/review.mp4').read_bytes())=='080e020e7e20556d14e3567bd542e7f690dbfd3bb3d8da1545826d666d4049e8'
assert hashdata((O.parent/'phase64/review.mp4').read_bytes())=='351d8a6a8a80d3e4226d854af49343e0574f17f36c4a859429d3537389df6ee2'
seek=json.loads((O/'qa/seek-review.json').read_text())
assert seek['scene']==hashdata((D/'composition/scene.js').read_bytes())
assert len(seek['frames'])==45 and seek['source']==hashdata((D/'composition/index.html').read_bytes())
receipt=json.loads((O.parent/'phase64/ui/capture.json').read_text())
assert receipt['sourceSha256']==hashdata((D/'composition/assets/flow-editor.png').read_bytes())
assert not receipt['runStarted']
assert hashdata(dry.read_bytes())==hashdata((D/'composition/assets/voice.wav').read_bytes())
timing=json.loads((O/'audio/timing.json').read_text())
assert len(timing['cues'])==9 and timing['frames']==count
script=D.parents[1]/'.local/narrative/E02/v6.5/beats.json'
if script.exists():
    first=json.loads(script.read_text())['beats'][0]['narration']
    assert ' '.join(first.split())==' '.join(c['text'] for c in timing['cues'])

loud=sp.run(['ffmpeg','-nostats','-hide_banner','-xerror','-i',p,'-vn','-af','loudnorm=I=-16:TP=-1.5:LRA=7:print_format=json','-f','null','-'],capture_output=True,check=True).stderr.decode()
stats=json.loads(loud[loud.rindex('{'):loud.rindex('}')+1])
raw=run('ffmpeg','-v','error','-xerror','-i',p,'-vf','scale=96:54,format=gray','-an','-f','rawvideo','-')
length=96*54
assert len(raw)==count*length
sigmas=[round(pstdev(raw[i:i+length]),2) for i in range(0,len(raw),length)]
warnings=[(f.get('code'),f.get('time'),f.get('message')) for x in check.values() if isinstance(x,dict) for f in x.get('findings',[]) if f['severity']=='warning']
record=dict(name=n,scene_sha256=hashdata((D/"composition/scene.js").read_bytes()),voice_only_aac_match=True,ui_sha256=receipt["sourceSha256"],seek_samples=len(seek["frames"]),seek_errors=json.loads((O/'qa/seek-review.json').read_text())['errors'],bytes=p.stat().st_size,sha256=hashdata(p.read_bytes()),audio_sha256=audio,video=v,audio=a,lufs=stats['input_i'],dbtp=stats['input_tp'],frames_decoded=len(sigmas),min_stddev=min(sigmas),min_at=round(sigmas.index(min(sigmas))/30,3),warnings=warnings,check_samples=check['layout']['samples'],script_sha256=hashdata((D/'composition/index.html').read_bytes()))
(M/'qa/verified.json').write_text(json.dumps(record,indent=2,ensure_ascii=False))
print(n,record['lufs'],record['dbtp'],min(sigmas),record['min_at'],[w[0] for w in warnings],flush=True)
assert not record['seek_errors'] and min(sigmas)>1 and not warnings and float(stats["input_tp"])<=-1
