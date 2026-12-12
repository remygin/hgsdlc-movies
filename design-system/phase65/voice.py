"""Offline Milena scratch. Keep the actual utterances at one rate and preserve silence."""
from pathlib import Path
import array, json, subprocess as sp, wave
D=Path(__file__).resolve().parent
A=D.parents[1]/'output/phase65/audio'
A.mkdir(exist_ok=True,parents=True)
hz=48000
phrases=[
'AI уже помогает инженерам решать отдельные задачи.',
'Но как организовать работу с агентами на уровне всей команды?',
'Анализ, разработка, тестирование.',
'У каждого этапа свои инструкции, инструменты и результаты.',
'В Human Guided SDLC команда связывает этапы в единый сценарий.',
'Например, агент готовит спецификацию.',
'Инженер решает, принять её или вернуть на доработку.',
'Команда управляет инженерным процессом.',
'Human Guided SDLC управляет его исполнением.']
def ff(*args):
    return sp.check_output(['ffmpeg','-loglevel','error','-y',*map(str,args)])
def make(rate):
    track=array.array('h',[0])*12000
    cues=[]
    for i,phrase in enumerate(phrases):
        spoken=phrase.replace('AI','Эй ай').replace('Human Guided SDLC','Хьюман Гайдид эс ди эл си')
        path=A/f'{rate}-{i}.aiff'
        old=A.parents[1]/'phase64/audio'/path.name
        if i not in (4,8) and old.exists() and not path.exists():
            import shutil
            shutil.copyfile(old,path)
        if not path.exists() or path.stat().st_size<10000:
            sp.run(['say','-v','Milena','-r',str(rate),'-o',str(path),spoken],check=True)
        data=array.array('h',ff('-i',path,'-ar',hz,'-ac',1,'-f','s16le','pipe:1'))
        assert data and max(data)>500
        voiced=[j for j,x in enumerate(data) if abs(x)>85]
        data=data[max(0,voiced[0]-2400):voiced[-1]+4800]
        start=len(track)/hz
        track.extend(data)
        cues.append(dict(text=phrase,spoken=spoken,rate=rate,start=start,end=len(track)/hz))
        track.extend(array.array('h',[0])*round(hz*[.27,.45,.18,.38,.35,.32,.5,.28,.66][i]))
    return track,cues
for rate in [160]:
    voice,cues=make(rate)
    print(rate,len(voice)/hz,flush=True)
    if len(voice)/hz<34.95:break
else: raise ValueError('Voice too long')
frames=(len(voice)+1599)//1600
voice.extend(array.array('h',[0])*(frames*1600-len(voice)))
(A/'timing.json').write_text(json.dumps(dict(frames=frames,cues=cues),ensure_ascii=False,indent=2)+'\n')
with wave.open(str(A/'clean.wav'),'wb') as w:
    w.setparams((1,2,hz,0,'NONE',''));w.writeframes(voice.tobytes())
ff('-i',A/'clean.wav','-af','loudnorm=I=-16:TP=-2:LRA=9','-ar',hz,'-ac',1,A/'voice.wav')
for c in cues: print(round(c['start'],2),round(c['end'],2),c['text'])
