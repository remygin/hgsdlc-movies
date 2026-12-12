"""Decode every picture, compare AAC payloads by scene, record the exact delivered bytes."""
import json,sys,hashlib,subprocess as sp,re
from pathlib import Path
from statistics import pstdev
D=Path(__file__).resolve().parent
O=D.parents[1]/'output/phase62'
M=O/'review'
def hashdata(data):return hashlib.sha256(data).hexdigest()
def run(*a):return sp.check_output(list(map(str,a)))
for n in sys.argv[1:]:
    k,s=n.split('-')
    p=M/(n+'.mp4')
    check=json.loads((O/f'qa/review-{n}-check.log').read_text())
    assert check['ok'] and check['runtime']['ok'] and check['lint']['ok'] and not check['browserSkipped']
    v,a=json.loads(run('ffprobe','-v','error','-show_entries','stream=codec_name,width,height,avg_frame_rate,nb_frames,duration,sample_rate,channels,pix_fmt','-of','json',p))['streams']
    assert (v['width'],v['height'],v['avg_frame_rate'],v['nb_frames'],v['codec_name'])==(1920,1080,'30/1','480','h264')
    assert a['codec_name']=='aac' and a['sample_rate']=='48000' and float(a['duration'])==float(v['duration'])==16
    def aac(f):return hashdata(run('ffmpeg','-v','error','-xerror','-i',f,'-map','0:a','-c:a','copy','-f','adts','-'))
    audio=aac(p)
    assert audio==aac(O/f'assets/{s}.m4a')
    loud=sp.run(['ffmpeg','-nostats','-hide_banner','-xerror','-i',p,'-vn','-af','loudnorm=I=-16:TP=-1.5:LRA=7:print_format=json','-f','null','-'],capture_output=True,check=True).stderr.decode()
    stats=json.loads(loud[loud.rindex('{'):loud.rindex('}')+1])
    raw=run('ffmpeg','-v','error','-xerror','-i',p,'-vf','scale=96:54,format=gray','-an','-f','rawvideo','-')
    length=96*54
    assert len(raw)==480*length
    sigmas=[round(pstdev(raw[i:i+length]),2) for i in range(0,len(raw),length)]
    key={'hero':{'E':1.68,'F':9.2,'G':10.24},'context':{'E':6.2,'F':6.7,'G':9.83},'product':{'E':14.2,'F':14.2,'G':14.2}}[s][k]
    run('ffmpeg','-v','error','-y','-ss',key,'-i',p,'-frames:v','1','-q:v','1',M/(n+'-key.jpg'))
    if s=='product':
        run('ffmpeg','-v','error','-y','-ss','2.8','-i',p,'-frames:v','1','-q:v','1',M/(n+'-ui.jpg'))
    warnings=[(f.get('code'),f.get('time'),f.get('message')) for x in check.values() if isinstance(x,dict) for f in x.get('findings',[]) if f['severity']=='warning']
    record=dict(name=n,bytes=p.stat().st_size,sha256=hashdata(p.read_bytes()),audio_sha256=audio,video=v,audio=a,lufs=stats['input_i'],dbtp=stats['input_tp'],frames_decoded=len(sigmas),min_stddev=min(sigmas),min_at=round(sigmas.index(min(sigmas))/30,3),key=key,warnings=warnings,check_samples=check['layout']['samples'],script_sha256=hashdata((D/f'concept-{k.lower()}/composition/{s}/index.html').read_bytes()))
    (M/(n+'.json')).write_text(json.dumps(record,indent=2,ensure_ascii=False))
    print(n,record['lufs'],record['dbtp'],min(sigmas),record['min_at'],[w[0] for w in warnings],flush=True)
