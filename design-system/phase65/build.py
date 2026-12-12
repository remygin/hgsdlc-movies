"""Build the offline sketch using project fonts, freshly verified UI and dry mono audio."""
from pathlib import Path
import shutil,json,hashlib
D=Path(__file__).resolve().parent
R=D.parents[1]
O=R/'output/phase65'
A=D/'composition/assets'
A.mkdir(exist_ok=True,parents=True)
receipt=json.loads((O.parent/'phase64/ui/capture.json').read_text())
ui=O.parent/'phase64/ui/flow-editor.png'
for path,key in [(ui,'sourceSha256'),(D.parent/'phase64/ui/engineering-editor-v1.yaml','fixtureSha256')]:
    assert hashlib.sha256(path.read_bytes()).hexdigest()==receipt[key]
assert receipt['platform']['commit']==json.loads((R/'knowledge/research/platform-lock.json').read_text())['commit']
assert receipt['status']=='published' and not receipt['runStarted']
dur=json.loads((O/'audio/timing.json').read_text())['frames']/30
assert 25<=dur<=35
font=R/'node_modules/@fontsource/inter'
for f in [R/'node_modules/gsap/dist/gsap.min.js',ui,O/'audio/voice.wav',font/'LICENSE']:
    shutil.copyfile(f,A/f.name)
css=''
for w in [400,600,800]:
    for language,interval in [('latin','U+0000-024F,U+2000-206F,U+2190-21FF'),('cyrillic','U+0400-052F')]:
        name=f'inter-{language}-{w}-normal.woff2'
        shutil.copyfile(font/'files'/name,A/name)
        css+=f'@font-face{{font-family:Inter;src:url(assets/{name});font-weight:{w};unicode-range:{interval}}}\n'
(A.parent/'scene.js').write_text('function buildScene(duration,tl){\n'+(D/'motion.js').read_text()+'\n}\n')
(A.parent/'index.html').write_text(f'''<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><title>Human Guided SDLC · Инженерный процесс команды</title>
<link rel="icon" href="data:,"><style>{css}
body,main{{margin:0;width:1920px;height:1080px;overflow:hidden;background:#001013;position:relative}}
</style><script src="assets/gsap.min.js"></script></head><body>
<main data-composition-id="engineering" data-width="1920" data-height="1080" data-start="0" data-duration="{dur}" data-fps="30">
<canvas data-layout-allow-overflow id="field" class="clip" data-start="0" data-duration="{dur}" data-track-index="0" data-track-kind="graphics" width="1920" height="1080" aria-label="От отдельных сессий к общему процессу"></canvas>
<img hidden id="editor" src="assets/flow-editor.png" alt="">
<audio id="narration" class="clip" src="assets/voice.wav" data-start="0" data-duration="{dur}" data-track-index="1"></audio>
</main><script src="scene.js"></script><script>
(()=>{{
const duration={dur}, tl=gsap.timeline({{paused:true}});
buildScene(duration,tl);
window.__timelines=window.__timelines||{{}};
window.__timelines.engineering=tl;
}})();
</script></body></html>''')
