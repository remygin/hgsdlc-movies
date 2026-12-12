"""Decode the actual exports, measure narration timing, and make synchronized comparison plates."""
import array
import hashlib
import json
import math
import re
import subprocess as sp
import sys
from pathlib import Path
from statistics import median

shared=Path(__file__).resolve().parent
repo=shared.parents[2]
out=repo/'output/style-bake-off'
data=json.loads((shared/'scene-contract.json').read_text())
names=json.loads((shared/'directions.json').read_text())
testScenes=['workflow','context','ui','attempts']
def ff(*args,**kw):
    return sp.run(['ffmpeg','-hide_banner','-nostdin','-loglevel','error','-y',*map(str,args)],check=True,**kw)
def filehash(f):
    return hashlib.sha256(f.read_bytes()).hexdigest()
def signal(f):
    result=array.array('h')
    result.frombytes(ff('-i',f,'-map','0:a:0','-ac',1,'-ar',2000,'-f','s16le','pipe:1',stdout=sp.PIPE).stdout)
    return result
def match(a,b,cue):
    n=600
    start=int(cue['start']*2000)
    stop=int(cue['end']*2000)-n
    i=max(range(start,max(stop,start+1),120),key=lambda j:sum(x*x for x in a[j:j+n:4]))
    ref=a[i:i+n:4]
    def corr(delta):
        target=b[i+delta:i+delta+n:4]
        dot=sum(x*y for x,y in zip(target,ref))
        return dot/math.sqrt(max(1,sum(x*x for x in ref)*sum(y*y for y in target)))
    score,delta=max((corr(d),d) for d in range(-200,201))
    return {'cue':cue['id'],'sample_at':round(i/2000,3),'offset_ms':delta/2,'correlation':round(score,4)}
def shot(video,t,target):
    ff('-ss',t,'-i',video,'-frames:v',1,'-q:v',2,target)
def grid(files,labels,dest):
    from PIL import Image, ImageDraw, ImageFont
    sheet=Image.new('RGB',(1792,1100),'#172221')
    draw=ImageDraw.Draw(sheet)
    font=ImageFont.truetype(str(shared/'fonts/DejaVuSansMono.ttf'),23)
    for i,(file,label) in enumerate(zip(files,labels)):
        left,top=(i%2)*896,(i//2)*550
        with Image.open(file) as frame:
            sheet.paste(frame.resize((864,486),Image.Resampling.LANCZOS),(left+16,top+47))
        draw.text((left+16,top+9),label,font=font,fill='white')
    sheet.save(dest,quality=94)
def analysis(file):
    command=['ffmpeg','-hide_banner','-nostdin','-nostats','-xerror','-i',str(file),'-vf','blackdetect=d=0.07:pix_th=0.025:pic_th=0.99','-af','loudnorm=I=-16:LRA=11:TP=-1.5:print_format=json','-f','null','-']
    log=sp.run(command,check=True,stderr=sp.PIPE,text=True).stderr
    return json.loads(log[log.rfind('{'):log.rfind('}')+1]),re.findall(r'black_start:[^\n]+',log)
for sub in ['qa','keyframes','contact-sheets','comparison','qa/motion']:
    (out/sub).mkdir(exist_ok=True,parents=True)
ref=signal(out/'guide.wav')
selected=sys.argv[1:] or list(names)
for k in selected:
    movie=out/f'concept-{k}.mp4'
    probe=json.loads(sp.check_output(['ffprobe','-v','error','-show_format','-show_streams','-of','json',str(movie)]))
    v,a=probe['streams']
    source={'codec':v['codec_name'],'width':v['width'],'height':v['height'],'rate':v['avg_frame_rate'],'video_frames':int(v['nb_frames']),'audio':a['codec_name'],'audio_rate':a['sample_rate'],'duration':float(probe['format']['duration'])}
    assert (source['width'],source['height'],source['rate'],source['video_frames'],source['codec'],source['audio'])==(1920,1080,'30/1',1680,'h264','aac'),source
    assert a['channels']==1 and a['sample_rate']=='48000'
    assert abs(source['duration']-56)<=1/30,source
    loudness,black=analysis(movie)
    assert not black,black
    track=signal(movie)
    matches=[match(ref,track,cue) for cue in data['cues']]
    assert all(abs(m['offset_ms'])<=1000/30 and m['correlation']>.7 for m in matches),matches
    assert -19<=float(loudness['input_i'])<=-13 and float(loudness['input_tp'])<=-1,loudness
    if k=='a':shot(movie,1.4,out/'keyframes/a-title.jpg')
    for scene,t in zip(testScenes,data['keyframes']):shot(movie,t,out/f'keyframes/{k}-{scene}.jpg')
    grid([out/f'keyframes/{k}-{s}.jpg' for s in testScenes],[f'{k.upper()}  /  {t} s   {s}' for t,s in zip(data['keyframes'],testScenes)],out/f'contact-sheets/{k}.jpg')
    # One cell per second, decoded in chronological order across the full minute.
    ff('-i',movie,'-vf','fps=1:start_time=0,scale=352:198,tile=7x8:padding=2:margin=2','-frames:v',1,'-q:v',2,out/f'qa/motion/{k}-timeline.jpg')
    # Keep two-second strips of ten rendered frames for kinetic analysis across each main change.
    for scene,t in zip(testScenes,[5.8,22.9,33.2,46.6]):
        ff('-ss',t,'-i',movie,'-vf','fps=5,scale=368:207,tile=5x2:padding=2:margin=2','-frames:v',1,'-q:v',2,out/f'qa/motion/{k}-{scene}.jpg')
    job=json.loads((out/f'qa/check-{k}.json').read_text())
    assert job['ok'] and not job['browserSkipped'] and job['contrast']['checked'] and job['layout']['samples']
    measurement={'file':movie.name,'sha256':filehash(movie),'streams':source,'full_decode':'ok','black_intervals':black,'loudness':{m:loudness[m] for m in ['input_i','input_tp','input_lra']},'audio_windows':matches,'decoded_audio_sha256':hashlib.sha256(track.tobytes()).hexdigest(),'hyperframes':{'version':job['_meta']['version'],'ok':job['ok'],'browser_skipped':job['browserSkipped'],'layout_samples':job['layout']['samples'],'contrast_checked':job['contrast']['checked'],'contrast_passed':job['contrast']['passed'],'findings':{area:{n:job[area][n] for n in ('errorCount','warningCount','infoCount')} for area in ['runtime','lint','layout','contrast','craft','motion']}}}
    (out/f'qa/media-{k}.json').write_text(json.dumps(measurement,ensure_ascii=False,indent=2)+'\n')
    print(k,source,measurement['loudness'],flush=True)
if all((out/f'qa/media-{k}.json').exists() for k in names):
    entries={k:json.loads((out/f'qa/media-{k}.json').read_text()) for k in names}
    assert len({v['decoded_audio_sha256'] for v in entries.values()})==1
    for s in testScenes:
        grid([out/f'keyframes/{k}-{s}.jpg' for k in names],[f'{k.upper()}  /  {names[k]["name"]}' for k in names],out/f'comparison/{s}.jpg')
    (out/'qa/summary.json').write_text(json.dumps({'reference_wav_sha256':filehash(out/'guide.wav'),'identical_decoded_audio':True,'renders':entries},ensure_ascii=False,indent=2)+'\n')
