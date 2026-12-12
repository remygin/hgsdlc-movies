"""Offline Milena scratch + a quiet, original sound bed. Run once per set."""
from pathlib import Path
import array, json, math, random, subprocess as sp, wave
D=Path(__file__).resolve().parent
A=D.parents[1]/'output/phase62/assets'
A.mkdir(exist_ok=True,parents=True)
hz=48000
def ff(*args):
    return sp.check_output(['ffmpeg','-loglevel','error','-y',*map(str,args)])
for scene,lines in json.loads((D/'cues.json').read_text()).items():
    voice=array.array('h',[0])*(16*hz)
    fx=array.array('h',[0])*(16*hz)
    rng=random.Random(203)
    cues=[]
    for i,(start,phrase) in enumerate(lines):
        limit=(lines+[[16,'']])[i+1][0]-start-.115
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
    peak=max(map(abs,voice))
    # Short filtered rush into a resonant impact. Pitched tail on the last answer.
    for j,hit in enumerate([.17,*[x[0] for x in lines[1:]],13.95]):
        low=0
        for n in range(round(-.38*hz),round(1.7*hz)):
            k=round(hit*hz)+n
            if k<0 or k>=len(fx): continue
            t=n/hz
            low=.94*low+.06*rng.uniform(-1,1)
            signal=.14*low*math.exp(-((t+.07)/.135)**2)
            if t>=0:
                signal+=.067*math.sin(math.tau*(82*t+1.85*(1-math.exp(-45*t))))*math.exp(-10*t)
                signal+=.037*math.sin(math.tau*[330,392,440,494,660][j]*t)*math.exp(-t*(4 if j==4 else 13))*min(1,t*260)
            fx[k]+=round(signal*peak)
    for k in range(len(fx)):
        t=k/hz
        fx[k]+=round(peak*.006*(math.sin(690*t)+math.sin(693*t)+math.sin(1036.72*t))*min(1,t*2,16-t))
    for label,pcm in [('fx',fx),('dry',voice)]:
        with wave.open(str(A/f'{scene}-{label}.wav'),'wb') as w:
            w.setparams((1,2,hz,0,'NONE',''));w.writeframes(pcm.tobytes())
    ff('-i',A/f'{scene}-dry.wav','-i',A/f'{scene}-fx.wav','-filter_complex','amix=inputs=2:normalize=0,loudnorm=I=-16:TP=-2:LRA=7,aresample=48000','-c:a','pcm_s24le',A/f'{scene}.wav')
    ff('-i',A/f'{scene}.wav','-b:a','160k',A/f'{scene}.m4a')
