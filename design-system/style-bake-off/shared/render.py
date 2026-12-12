"""Research renders through the local Academy wrapper; stops on errors in the browser audit."""
from pathlib import Path
import json
import subprocess as sp
import sys
import time
repo=Path(__file__).resolve().parents[3]
study=Path(__file__).resolve().parents[1]
output=repo/'output/style-bake-off'
diagnostics=output/'qa'
diagnostics.mkdir(exist_ok=True,parents=True)
for k in (sys.argv[1:] or list('abcd')):
    if k not in list('abcd'): raise ValueError(k)
    composition=study/f'concept-{k}/composition'
    sp.run([sys.executable,'tools/episode/local_resources.py',str(composition)],cwd=repo,check=True)
    hf=['npm','run','--silent','hf','--']
    with (diagnostics/f'check-{k}.json').open('w') as log:
        audited=sp.run(hf+['check',str(composition),'--json','--no-cache'],cwd=repo,stdout=log)
    result=json.loads((diagnostics/f'check-{k}.json').read_text())
    if audited.returncode or not result['ok'] or result['browserSkipped'] or not result['layout']['samples'] or not result['contrast']['enabled']:
        raise SystemExit(f'Browser check requires attention: {k}')
    dest=output/f'concept-{k}.mp4'
    start=time.monotonic()
    sp.run(hf+['render',str(composition),'--fps','30','--quality','looks','--workers','4','--no-best-effort','-o',str(dest)],cwd=repo,check=True)
    sp.run([sys.executable,str(Path(__file__).with_name('master-audio.py')),k],check=True)
    print(f'{k} finished in {time.monotonic()-start:.1f} s',flush=True)
