"""Assemble the offline HyperFrames project without editing the Phase 6.5 original."""
from pathlib import Path
import hashlib, json, shutil
D = Path(__file__).resolve().parent
S, R = D.parent, D.parents[1]
O = R/'output/phase7'
A = D/'composition/assets'
A.mkdir(exist_ok=True, parents=True)
(O/'qa').mkdir(exist_ok=True, parents=True)
def sha(f):
    return hashlib.sha256(f.read_bytes()).hexdigest()
tokens = S/'video-brand/tokens/academy.json'
show = D/'show.json'
shots = json.loads(show.read_text())
assert [s['id'] for s in shots] == ['brand','type','concept','product','process','data']
assert all(5 <= s['seconds'] <= 10 and float(30*s['seconds']).is_integer() for s in shots)
duration = sum(s['seconds'] for s in shots)
capture = O.parent/'phase64/ui/capture.json'
receipt = json.loads(capture.read_text())
ui = capture.parent/shots[3]['asset']
fixture = S/'phase64/ui/engineering-editor-v1.yaml'
assert sha(ui)==receipt['sourceSha256']=='792570f7aebaca6e8bd2714d4b70b9612f219c94e320ed6f5c2b9f8534ca110e'
assert sha(fixture)==receipt['fixtureSha256']
assert receipt['platform']['commit']==json.loads((R/'knowledge/research/platform-lock.json').read_text())['commit']
assert receipt['version']=='0.1' and receipt['status']=='published' and not receipt['runStarted']
font = R/'node_modules/@fontsource/inter'
assets = [ui, R/'node_modules/gsap/dist/gsap.min.js', font/'LICENSE']
css = ''
for w in (400,600,800):
    for sub,span in [('latin','U+0000-024F,U+2000-206F,U+2190-21FF'),('cyrillic','U+0400-052F')]:
        name=f'inter-{sub}-{w}-normal.woff2'
        assets.append(font/'files'/name)
        css+=f'@font-face{{font-family:Inter;src:url(assets/{name});font-weight:{w};unicode-range:{span}}}\n'
for f in assets:
    shutil.copyfile(f,A/f.name)
source = S/'phase65/motion.js'
assert sha(source)=='ec4745406ad29b51d40bf68664bed9593ea040c5824c48ca6c430ab7db7734a3'
# One pinned implementation of the identity. Leave the historical composition intact.
base = source.read_text().split('function opening()')[0]
# Pin Canvas to the same CPU backend from frame zero, including readback on seek.
base = base.replace('{alpha:false}', '{alpha:false,willReadFrequently:true}')
base = base.replace(base.splitlines()[3], 'const {white,ink,lime,ice,mint:lilac,muted,blue,green,aqua}=T.brand')
base = base.replace("const blue='#00caff',green='#59ff38',aqua='#00ffe1'",'')
base = base.replace(next(line for line in base.splitlines() if 'const colors=reverse' in line),
                    ' const colors=reverse?T.brand.signature:T.brand.trail')
base = base.replace("'#004254'",'T.brand.surface').replace("'#005030'",'T.brand.deep')
parts = [S/'components'/f'{name}.js' for name in ['identity','context','product','history','comparison']]
script = A.parent/'scene.js'
script.write_text('function buildScene(tl){\nconst T='+tokens.read_text()+', shots='+show.read_text()+';\n'+base+
                  '\n'.join(f.read_text() for f in [*parts,D/'timeline.js'])+'\n}\n')
index = A.parent/'index.html'
index.write_text(f'''<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><title>Human Guided SDLC Academy · Showcase</title>
<link rel="icon" href="data:,"><style>{css}
body,main{{margin:0;width:1920px;height:1080px;overflow:hidden;background:#000e11;position:relative}}
</style><script src="assets/gsap.min.js"></script></head><body>
<main data-composition-id="academy" data-width="1920" data-height="1080" data-start="0" data-duration="{duration}" data-fps="30">
<canvas data-layout-allow-overflow id="field" class="clip" data-start="0" data-duration="{duration}" data-track-index="0" data-track-kind="graphics" width="1920" height="1080" aria-label="Human Guided SDLC · Работа со спецификацией"></canvas>
<img hidden id="editor" src="assets/{ui.name}" alt="">
</main><script src="scene.js"></script><script>
(()=>{{
const tl=gsap.timeline({{paused:true}});
buildScene(tl);
window.__timelines=window.__timelines||{{}};
window.__timelines.academy=tl;
}})();
</script></body></html>''')
inputs = [source, tokens, show, fixture, capture, *parts, D/'timeline.js', Path(__file__).resolve(), R/'package-lock.json', index, script, *A.iterdir()]
(O/'qa/build.json').write_text(json.dumps(dict(seconds=duration,ui=receipt,
    sha256={str(f.relative_to(R)):sha(f) for f in sorted(inputs)}),indent=2))
