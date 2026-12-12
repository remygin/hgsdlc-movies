from pathlib import Path
import subprocess as sp,sys,json,os
D=Path(__file__).resolve().parent
R=D.parents[1]
O=R/'output/phase64'
take=sys.argv[1]
assert take in ['rough','review']
qa=O/'qa'/take
qa.parent.mkdir(exist_ok=True,parents=True)
def hf(op,*args):
    with Path(str(qa)+'-'+op+'.log').open('w') as stream:
        sp.run(['npm','run','--silent','hf','--',op,str(D/'composition'),*args],env={**os.environ,'HYPERFRAMES_CHROME_SANDBOX':'1'},cwd=R,stdout=stream,check=True)
hf('check','--json','--no-cache')
probe=json.loads(Path(str(qa)+'-check.log').read_text())
assert probe['ok'] and not probe['browserSkipped'] and probe['layout']['samples']
hf('render','--fps','30','--quality','looks','--workers','4','--no-best-effort','-o',str(qa)+'.mp4')
