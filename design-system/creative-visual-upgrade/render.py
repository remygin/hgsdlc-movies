from pathlib import Path
import subprocess as sp,sys,json,os
D=Path(__file__).resolve().parent
R=D.parents[1]
O=R/'output/phase62'
take=sys.argv[1]
assert take in ['rough','review']
failures=[]
for name in sys.argv[2:]:
    k,scene=name.split('-')
    p=D/f'concept-{k.lower()}/composition'/scene
    qa=O/'qa'/f'{take}-{name}'
    dest=O/take
    def hf(op,*args):
        with Path(str(qa)+'-'+op+'.log').open('w') as stream:
            sp.run(['npm','run','--silent','hf','--',op,str(p),*args],env={**os.environ,"HYPERFRAMES_CHROME_SANDBOX":"1"},cwd=R,stdout=stream,check=True)

    try:
        hf('check','--json','--no-cache')
    except sp.CalledProcessError:
        failures.append(name)
        continue
    probe=json.loads(Path(str(qa)+'-check.log').read_text())
    if not (probe['ok'] and not probe['browserSkipped'] and probe['layout']['samples']):
        failures.append(name)
        continue
    hf('render','--fps','30','--quality','looks','--workers','4','--no-best-effort','-o',str(qa)+'.mp4')

if failures: raise SystemExit('Check failed: '+str(failures))
