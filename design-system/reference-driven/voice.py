"""Offline Milena scratch + a quiet, original sound bed. Run once per set."""
from pathlib import Path
import array, json, math, random, subprocess as sp, wave
D=Path(__file__).resolve().parent
A=D.parents[1]/'output/phase63/assets'
A.mkdir(exist_ok=True,parents=True)
hz=48000
def ff(*args):
    return sp.check_output(['ffmpeg','-loglevel','error','-y',*map(str,args)])
for scene,lines in [('mix',json.loads((D/'cues.json').read_text()))]:
    voice=array.array('h',[0])*(24*hz)
    fx=array.array('h',[0])*(24*hz)
    rng=random.Random(203)
    cues=[]
    for i,(start,phrase) in enumerate(lines):
        limit=(lines+[[24,'']])[i+1][0]-start-.115
        for rate in range(158,211,4):
            sp.run(['say','-v','Milena','-r',str(rate),'-o',str(A/'line.aiff'),phrase],check=True)
            data=array.array('h',ff('-i',A/'line.aiff','-ar',hz,'-ac',1,'-f','s16le','pipe:1'))
            if not data or not max(data): raise ValueError(phrase)
            if len(data)/hz<=limit:break
        else: raise ValueError('Too long: '+phrase)
        a=round(start*hz)
        voice[a:a+len(data)]=data
        cues.append(dict(text=phrase,rate=rate,start=start,end=start+len(data)/hz))
        print(scene,rate,start,cues[-1]['end'],flush=True)
    (A/(scene+'.json')).write_text(json.dumps(cues,ensure_ascii=False,indent=2))
    with wave.open(str(A/'voice.wav'),'wb') as w:
        w.setparams((1,2,hz,0,'NONE',''));w.writeframes(voice.tobytes())
