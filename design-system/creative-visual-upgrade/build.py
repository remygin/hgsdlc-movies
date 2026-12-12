"""Package three independent films into local HF projects. No visual defaults shared."""
from pathlib import Path
import shutil,hashlib,sys
D=Path(__file__).resolve().parent
R=D.parents[1]
O=R/'output/phase62'
ui=R/'output/style-bake-off/ui/flow-editor.png'
assert hashlib.sha256(ui.read_bytes()).hexdigest()=='e0129bfae29f06e8d4ba45a23d147b22b67d11a634c718c78babdddd3a769821'
for scene in (sys.argv[1:] or ['hero','context','product']):
    for k in 'efg':
        concept=D/('concept-'+k)
        target=concept/'composition'/scene
        assets=target/'assets'
        assets.mkdir(exist_ok=True,parents=True)
        font=R/'node_modules/@fontsource/inter'
        for f in [R/'node_modules/gsap/dist/gsap.min.js',ui,O/f'assets/{scene}.wav',font/'LICENSE']:
            shutil.copyfile(f,assets/f.name)
        css=''
        for weight in [400,600,900]:
            for language,interval in [('latin','U+0000-024F,U+2000-206F,U+2190-21FF'),('cyrillic','U+0400-052F')]:
                fname=f'inter-{language}-{weight}-normal.woff2'
                shutil.copyfile(font/'files'/fname,assets/fname)
                css+=f'@font-face{{font-family:Inter;src:url(assets/{fname});font-weight:{weight};unicode-range:{interval}}}\n'
        name=k+'-'+scene
        body=(concept/'stage.html').read_text().replace('SCENE',scene)
        if k=='f':
            letters=concept/'bottom-up-letters.html'
            assert hashlib.sha256(letters.read_bytes()).hexdigest()=='058a16b38fc95139fd2400bb7eb987911c1fae912da835647e566a0022b242fd'
            body=body.replace('LETTERS',letters.read_text()).replace('ANSWER',dict(hero='ПРИНЯТО',context='ПРИМЕРЫ',product='С 11:00 МОЖНО')[scene])
        (target/'index.html').write_text(f'''<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><title>{name}</title><link rel="icon" href="data:,">
<style>{css}body,main{{margin:0;width:1920px;height:1080px;overflow:hidden;position:relative;font-family:Inter,sans-serif}}</style>
<script src="assets/gsap.min.js"></script></head><body>
<main data-composition-id="{name}" data-width="1920" data-height="1080" data-start="0" data-duration="16" data-fps="30">
{body}
<audio id="mix" src="assets/{scene}.wav" data-start="0" data-duration="16" data-track-index="1"></audio>
</main><script>
(()=>{{
const scene="{scene}", tl=gsap.timeline({{paused:true}});
{(concept/'motion.js').read_text()}
window.__timelines=window.__timelines||{{}};
window.__timelines["{name}"]=tl;
}})();
</script></body></html>''')
