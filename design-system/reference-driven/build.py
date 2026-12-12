"""Package the local HyperFrames sketch with the verified F text component."""
from pathlib import Path
import shutil,hashlib
D=Path(__file__).resolve().parent
R=D.parents[1]
A=R/'output/phase63/assets'
ui=R/'output/style-bake-off/ui/flow-editor.png'
assert hashlib.sha256(ui.read_bytes()).hexdigest()=='e0129bfae29f06e8d4ba45a23d147b22b67d11a634c718c78babdddd3a769821'
target=D/'composition'
assets=target/'assets'
assets.mkdir(exist_ok=True,parents=True)
font=R/'node_modules/@fontsource/inter'
for f in [R/'node_modules/gsap/dist/gsap.min.js',ui,A/'mix.wav',font/'LICENSE',*[A/f'model{k}.png' for k in range(6)]]:
    shutil.copyfile(f,assets/f.name)
css=''
for weight in [400,600,900]:
    for language,interval in [('latin','U+0000-024F,U+2000-206F,U+2190-21FF'),('cyrillic','U+0400-052F')]:
        fname=f'inter-{language}-{weight}-normal.woff2'
        shutil.copyfile(font/'files'/fname,assets/fname)
        css+=f'@font-face{{font-family:Inter;src:url(assets/{fname});font-weight:{weight};unicode-range:{interval}}}\n'
letters=D.parent/'creative-visual-upgrade/concept-f/bottom-up-letters.html'
assert hashlib.sha256(letters.read_bytes()).hexdigest()=='058a16b38fc95139fd2400bb7eb987911c1fae912da835647e566a0022b242fd'
fragment=letters.read_text()
# Keep the Registry implementation verbatim. Omit the tutorial and sample timeline.
(assets/'letters.js').write_text(fragment.split('<script>')[1].split('</script>')[0])
fragment=fragment[fragment.index('<style\n'):fragment.index('<script>')]+'<script src="assets/letters.js"></script>'
models=''.join(f'<img hidden id="m{k}" src="assets/model{k}.png" alt="">' for k in range(6))
(target/'index.html').write_text(f'''<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><title>E02 · Где пример?</title><link rel="icon" href="data:,">
<style>{css}body,main{{margin:0;width:1920px;height:1080px;overflow:hidden;position:relative;font-family:Inter,sans-serif}}
#brand{{position:absolute;inset:351px 0 auto;text-align:center;overflow:hidden;font:600 208px/1.26 Inter;letter-spacing:-.079em;color:#162342}}
</style><script src="assets/gsap.min.js"></script></head><body>
<main data-composition-id="example" data-width="1920" data-height="1080" data-start="0" data-duration="24" data-fps="30">
<canvas id="studio" width="1920" height="1080" aria-label="Где найти пример проверки брони"></canvas>
{models}<img hidden id="proof" src="assets/flow-editor.png" alt="">
<div id="brand"><span class="hf-bottom-up-letters">HGSDLC</span></div>
{fragment}
<audio id="mix" src="assets/mix.wav" data-start="0" data-duration="24" data-track-index="1"></audio>
</main><script>
(()=>{{
const tl=gsap.timeline({{paused:true}});
{(D/'motion.js').read_text()}
window.__timelines=window.__timelines||{{}};
window.__timelines.example=tl;
}})();
</script></body></html>''')
