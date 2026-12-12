"""Estimate changes in luminance and audio attacks, not semantic editorial cuts."""
import array, math, statistics, json
from pathlib import Path
src=Path(__file__).resolve().parents[2]/'output/phase63/references/analysis'
for file in sorted(src.glob('*.gray')):
    name=file.stem
    raw=file.read_bytes()
    samples=array.array('h',file.with_suffix('.pcm').read_bytes())
    N=64*36
    frames=[raw[i:i+N] for i in range(0,len(raw)-N+1,N)]
    changes=[0]+[sum(abs(a-b) for a,b in zip(u,v))/N for u,v in zip(frames,frames[1:])]
    # 10ms RMS and transients. Compare to trailing 80ms.
    env=[math.sqrt(sum(v*v for v in samples[i:i+120])/120) for i in range(0,len(samples)-120,120)]
    db=[20*math.log10(max(1,e)/32768) for e in env]
    flux=[0]*8+[max(0,db[i]-sum(db[i-8:i])/8) if db[i]>-36 else 0 for i in range(8,len(db))]
    def peaks(values,limit,gap):
        picked=[]
        for i in sorted(range(len(values)),key=lambda i:-values[i]):
            if values[i]<limit:break
            if all(abs(i-j)>gap for j in picked):picked.append(i)
        return picked
    cuts=peaks(changes,10,8)
    hits=peaks(flux,6,12)
    avg=statistics.mean(flux)
    def corr(n):
        return sum((a-avg)*(b-avg) for a,b in zip(flux,flux[n:]))/len(flux)
    tempos=sorted(range(35,81),key=corr,reverse=True) if hits else []
    data={'duration':round(len(frames)/24,2),'candidates':[round(i/24,3) for i in sorted(cuts)],'attacks':[i/100 for i in sorted(hits)],'periodCandidatesMs':[10*i for i in tempos[:4]],'topPairs':[(round(i/24,2),round(changes[i],1),round(min(hits,key=lambda j:abs(j/100-i/24))/100,2) if hits else None) for i in cuts[:12]],'motionBySecond':[round(sum(changes[i:i+24])/24,2) for i in range(0,len(changes),24)]}
    print(name,len(cuts),len(hits),data['periodCandidatesMs'],data['topPairs'],data['candidates'][:15],data['attacks'][:12])
    (src/(name+'-events.json')).write_text(json.dumps(data,indent=2))
