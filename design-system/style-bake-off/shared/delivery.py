"""Build the portable review directory and an allowlisted ZIP from verified files."""
import hashlib
import math
import json
import os
import re
import shutil
import subprocess as sp
import sys
import zipfile
from pathlib import Path
from urllib.parse import urlsplit,unquote

shared=Path(__file__).resolve().parent
study=shared.parent
repo=study.parents[1]
out=repo/'output/style-bake-off'
v6=repo/'narrative/pilot/E02/candidate-v6'
report_names=['report.md','comparison.md','decision-package.md']
# Include only review materials; no environment files, storage state, logs or source databases.
documents={study/name:name for name in report_names}
documents[study/'README.md']='reproduction.md'
for name in ['visual-research.md','reference-catalog.md']:
    documents[study.parent/'references'/name]='references/'+name
for name in ['brief.md','narration.md','evaluation-criteria.md','ui-evidence.md','instructional-review.md','scene-contract.json']:
    documents[shared/name]='evidence/'+name
for k in 'abcd':
    for name in ['art-direction.md','motion-grammar.md','qa-report.md','tokens/study.json']:
        documents[study/f'concept-{k}'/name]=f'concept-{k}/{name}'
for name,dest in [('narration.md','narration-v6.md'),('beats.json','beats.json'),('beat-map.md','v6/beat-map.md'),('sources.json','v6/sources.json'),('phase-6-revision.md','v6/revision.md'),('technical-review.md','v6/technical-review.md'),('history/pre-phase-6/narration.md','v6/previous/narration.md'),('history/pre-phase-6/beats.json','v6/previous/beats.json')]:
    documents[v6/name]=dest
documents[shared/'scores.json']='scores.json'
allow=set(documents.values())
allow.update(['comparison/quad.mp4','qa/quad.json','qa/layout-stress.json','qa/playback.json'])
allow.update(['review.html','scores.json','qa/summary.json','qa/versions.json','ui/capture.json','ui/flow-editor.png','guide.wav','qa/ui-frame-match.json','keyframes/a-title.jpg'])
for k in 'abcd':
    seek=json.loads((out/f'qa/seek-{k}.json').read_text())
    assert seek['ok'] and seek['sourceUnchanged'] and not seek['blockedExternalOrigins']
    if seek.get('detail'):
        assert seek['detail']==f'seek-detail-{k}.png'
        allow.add('qa/'+seek['detail'])
    allow.update([f'concept-{k}.mp4',f'contact-sheets/{k}.jpg',f'qa/seek-{k}.json',f'qa/media-{k}.json'])
    for scene in ['workflow','context','ui','attempts']:
        allow.update([f'keyframes/{k}-{scene}.jpg',f'comparison/{scene}.jpg'])

def adapt(md,src,dest):
    def link(m):
        label,url=m.groups()
        if url.startswith(('#','https://','http://')): return m.group(0)
        clean,_,anchor=url.partition('#')
        target=(src.parent/unquote(clean)).resolve()
        name=documents.get(target)
        if name is None and target.is_relative_to(out) and str(target.relative_to(out)) in allow:
            name=str(target.relative_to(out))
        if name:
            path=os.path.relpath(out/name,dest.parent)
            return f'[{label}]({path}'+('#'+anchor if anchor else '')+')'
        # The portable copy contains the narrative and evidence, not the full repository.
        return label
    return re.sub(r'\[([^\]]+)\]\(([^ )]+)\)',link,md)
for src,name in documents.items():
    dest=out/name;dest.parent.mkdir(exist_ok=True,parents=True)
    if src.suffix=='.md':dest.write_text(adapt(src.read_text(),src,dest))
    else:shutil.copyfile(src,dest)
sp.run([sys.executable,str(shared/'review-page.py')],check=True)
hashfile=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
summary=json.loads((out/'qa/summary.json').read_text())
quad=json.loads((out/'qa/quad.json').read_text())
assert quad['sha256']==hashfile(out/'comparison/quad.mp4')
assert summary['reference_wav_sha256']==hashfile(out/'guide.wav')
assert json.loads((out/'qa/versions.json').read_text())['v6_sha256']==hashfile(out/'beats.json')
assert json.loads((out/'ui/capture.json').read_text())['fixtureSha256']==hashfile(shared/'meetingroom-editor-v1.yaml')
matches={r['concept']:r for r in json.loads((out/'qa/ui-frame-match.json').read_text())['reels']}
script=json.loads((out/'beats.json').read_text())
claims={c['id'] for c in json.loads((out/'v6/sources.json').read_text())['claims']}
words,seconds=0,0
for beat in script['beats']:
    assert set(beat['academy']['claims'])<=claims
    for target in ['narration-v6.md','v6/beat-map.md']:
        assert beat['narration'] in (out/target).read_text()
    n=sum(bool(re.search(r'\w',word)) for word in beat['narration'].split())
    words+=n
    assert beat['duration']==math.ceil(n*60/script['academy']['pacing']['words_per_minute'])+beat['academy']['reading_pause_seconds']
    seconds+=beat['duration']
assert (words,seconds)==(537,313) and seconds==script['project']['target_duration']
for entry in json.loads((out/'qa/playback.json').read_text())['results']:
    assert entry['file'] in allow and entry['ended'] and entry['sha256']==hashfile(out/entry['file'])
for k in 'abcd':
    digest=hashfile(out/f'concept-{k}.mp4')
    assert summary['renders'][k]['sha256']==quad['inputs'][k]==matches[k]['sha256']==digest,k
    assert digest in (out/f'concept-{k}/qa-report.md').read_text(), 'Review hash mismatch: '+k
    composition=study/f'concept-{k}/composition'
    files=['index.html']+[str(f.relative_to(composition)) for sub in ['scenes','assets'] for f in sorted((composition/sub).iterdir())]
    pairs=[[name,hashfile(composition/name)] for name in files]
    source=hashlib.sha256(json.dumps(pairs,separators=(',',':')).encode()).hexdigest()
    assert source==json.loads((out/f'qa/seek-{k}.json').read_text())['sourceDigest'],k
assert json.loads((out/'ui/capture.json').read_text())['sourceSha256']==hashfile(out/'ui/flow-editor.png')
sensitive=re.compile(r'-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|(?:gh[pousr]_|github_pat_)[a-zA-Z0-9_]{20,}|AKIA[A-Z0-9]{16}|eyJ[a-zA-Z0-9_-]{9,}\.[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]{12,}|[a-z]+://[^/\s]+:[^/\s]+@|/Users/[^/]+/|/(?:private/)?tmp/[^ ]+',re.I)
for name in sorted(allow):
    file=out/name
    assert file.is_file() and not file.is_symlink() and file.stat().st_size>0,name
    if file.suffix in ['.md','.html','.json']:
        assert not sensitive.search(file.read_text()),f'Private path or credential candidate: {name}'
    if file.suffix=='.md':
        for url in re.findall(r'\[[^\]]+\]\(([^ )]+)\)',file.read_text()):
            if urlsplit(url).scheme or url.startswith('#'):continue
            local=(file.parent/unquote(url.partition('#')[0])).resolve()
            assert local.is_relative_to(out) and str(local.relative_to(out)) in allow,(name,url)
manifest='SHA256SUMS.txt'
(out/manifest).write_text(''.join(f'{hashfile(out/name)}  {name}\n' for name in sorted(allow)))
allow.add(manifest)
archive=out/'hgsdlc-visual-bakeoff-review.zip'
with zipfile.ZipFile(archive,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=5) as z:
    for name in sorted(allow):z.write(out/name,name)
with zipfile.ZipFile(archive) as z:
    assert z.testzip() is None and set(z.namelist())==allow
    for name in allow:assert hashlib.sha256(z.read(name)).hexdigest()==hashfile(out/name)
print(f'{archive.name} · {len(allow)} entries · {archive.stat().st_size} bytes · SHA-256 {hashfile(archive)}')
