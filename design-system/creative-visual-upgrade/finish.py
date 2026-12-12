from pathlib import Path
import subprocess as sp,sys,json
D=Path(__file__).resolve().parent
R=D.parents[1]
O=R/'output/phase62'
take=sys.argv[1]
assert take in ['rough','review']
for name in sys.argv[2:]:
    k,scene=name.split('-')
    p=D/f'concept-{k.lower()}/composition'/scene
    qa=O/'qa'/f'{take}-{name}'
    dest=O/take
    sp.run(['ffmpeg','-loglevel','error','-y','-i',str(qa)+'.mp4','-i',O/f'assets/{scene}.m4a','-map','0:v:0','-map','1:a:0','-c','copy','-movflags','+faststart',dest/(name+'.mp4')],check=True)
    sp.run(['ffmpeg','-loglevel','error','-y','-i',dest/(name+'.mp4'),'-vf','fps=1,scale=416:234,tile=4x4','-frames:v','1','-q:v','2',dest/(name+'.jpg')],check=True)
    print(take,name,flush=True)
