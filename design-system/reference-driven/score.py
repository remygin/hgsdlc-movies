"""A short score in D major. Dry mallets, syncopated bass and paper movement."""
from pathlib import Path
import math, array, random, wave, subprocess
P=Path(__file__).resolve().parents[2]/'output/phase63/assets'
hz=48000
with wave.open(str(P/'voice.wav'),'rb') as w: peak=max(map(abs,array.array('h',w.readframes(hz*24))))
mix=array.array('d',[0])*(hz*24)
rng=random.Random(631)
sin,exp,T=math.sin,math.exp,math.tau
def sound(start,length,amp,kind,n=60):
    freq=440*2**((n-69)/12)
    last=0
    for i in range(round(hz*length)):
        j=round(start*hz)+i
        if not 0<=j<len(mix):continue
        t=i/hz
        a=freq*T*t
        if kind=='note':
            v=(.76*sin(a+.45*exp(-20*t)*sin(2*a))+.17*sin(a*2.013)+.07*sin(3.96*a))*exp(-5*t)
        if kind=='bass':v=(sin(a)+.21*sin(2*a))*exp(-4.4*t)
        if kind=='beat':v=sin(T*(54*t+2.17*(1-exp(-42*t))))*exp(-14*t)
        if kind=='pop':v=sin(T*(freq*t+4.4*exp(-28*t)))*exp(-23*t)
        if kind in ('paper','tick'):
            white=rng.uniform(-1,1)
            last=.83*last+.17*white
            v=last*sin(math.pi*t/length)**2 if kind=='paper' else (white-last)*exp(-63*t)
        mix[j]+=amp*v*min(1,i/120,(hz*length-i)/840)
for j,root in enumerate([38,42,43,47,43,45,38,47,43,42,40,38]):
    at=2*j
    chord=[[66,69,76,73],[64,69,73,76],[67,71,74,81],[66,69,74,78]][j%4] if j!=11 else [62,69,74,78]
    for i,step in enumerate([0,.375,.75,1.25,1.5]):
        if 4.8<at+step<6.18 or (j>8 and i%2) or (j==11 and i>1):continue
        sound(at+step,1.14,.074 if i==0 else .046,'note',chord[[0,2,1,3,2][i]])
    if j<9:
        for i in [0,1,1.75]:
            if 4.8<at+i<6.18:continue
            sound(at+i,.3,.126 if i!=1.75 else .048,'beat')
        for i in [.25,.5,.875,1.25,1.5]:
            if j!=2:sound(at+i,.11,.053 if i in (.5,1.5) else .027,'tick')
    sound(at,.75,.084,'bass',root)
    sound(at+1.25,.36,.052,'bass',root+12)
for at,pitch in [(.65,77),(1.54,81),(2.92,71),(3.16,76),(3.49,79),(4.44,74),(6.37,76),(6.51,81),(8.98,69),(10.56,74),(11.57,78),(12.47,69),(13,74),(13.5,78),(14,81),(16.65,76),(19.99,76),(22,74)]:
    sound(at,.24,.086,'pop',pitch)
for at in [2.65,4.93,6.36,8.52,10.64,11.59,14.54,16.98,19.67,21.98]:sound(at-.31,.41,.119,'paper')
for i,n in enumerate([62,69,74,78]):sound(23.23+i*.06,.71-i*.06,.053,'note',n)
with wave.open(str(P/'score.wav'),'wb') as w:
    w.setparams((1,2,hz,0,'NONE',''))
    w.writeframes(array.array('h',[round(peak*x) for x in mix]).tobytes())
subprocess.run(['ffmpeg','-loglevel','error','-y','-i',P/'voice.wav','-i',P/'score.wav','-filter_complex','amix=inputs=2:normalize=0,loudnorm=I=-16:TP=-2:LRA=7,aresample=48000','-c:a','pcm_s24le',P/'mix.wav'],check=True)
