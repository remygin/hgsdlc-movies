import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { assert, hashFile, localFile, readJson, root } from './files.mjs';

const sizes = {'16:9':[1920,1080], '9:16':[1080,1920], '1:1':[1080,1080], '3:4':[1080,1440]};
const source = name => fs.readFileSync(path.join(root, name), 'utf8');

function installFonts(dest) {
  const inter = path.join(root, 'node_modules/@fontsource/inter');
  const unicode = readJson(path.join(inter, 'unicode.json'));
  fs.mkdirSync(dest);
  fs.copyFileSync(path.join(inter, 'LICENSE'), path.join(dest, 'Inter-LICENSE.txt'));
  let css = '';
  for (const weight of [400,600,800]) {
    for (const subset of ['latin','cyrillic']) {
      const file = `inter-${subset}-${weight}-normal.woff2`;
      fs.copyFileSync(path.join(inter, 'files', file), path.join(dest, file));
      css += `@font-face{font-family:Inter;src:url(assets/fonts/${file});font-weight:${weight};unicode-range:${unicode[subset]}}\n`;
    }
  }
  return css;
}

// Force the raster decoder. Never autodetect a playlist or a media container from an episode path.
function checkStill(file, id, ext) {
  const decoder = {'.png':'png','.jpg':'mjpeg','.jpeg':'mjpeg','.webp':'webp'}[ext];
  const result = spawnSync('ffprobe',['-v','error','-protocol_whitelist','file,pipe',
    '-f','image2pipe','-c:v',decoder,'-err_detect','explode','-show_frames','-show_entries','frame=width,height',
    '-of','json',file],{encoding:'utf8'});
  const frames = result.status === 0 && !result.stderr && JSON.parse(result.stdout).frames;
  assert(frames?.length === 1 && frames[0].width > 0 && frames[0].height > 0,
    'Для ' + id + ' нужен один читаемый кадр PNG, JPEG или WebP');
  return frames[0];
}

// Each shot refers to a reviewed local still or an explicitly marked sketch.
// Only the approved display copy enters the renderer. Author notes and file paths stay out.
export function buildComposition(dir, tmp, doc, timeline, assets = {}) {
  const {fps, duration, scenes} = timeline;
  assert(scenes.length === doc.beats.length && Number.isFinite(duration) && duration > 0 &&
    Number.isInteger(fps) && fps > 0, 'Проверьте длительность и сцены аниматика');
  const [width,height] = sizes[doc.project.aspect];
  const dest = localFile(tmp, 'composition');
  fs.mkdirSync(dest);
  const media = path.join(dest, 'assets');
  fs.mkdirSync(media);
  let css = installFonts(path.join(media, 'fonts'));
  const windows = doc.visual?.windows;
  if (windows) {
    assert(width === 1920 && height === 1080, 'Окна терминала рассчитаны на Full HD');
    for (const name of ['DejaVuSansMono.ttf','DejaVuSansMono-LICENSE.txt']) {
      fs.copyFileSync(path.join(root,'design-system/style-bake-off/shared/fonts',name),path.join(media,'fonts',name));
    }
    css += '@font-face{font-family:Code;src:url(assets/fonts/DejaVuSansMono.ttf) format("truetype");font-weight:400}';
  }
  fs.copyFileSync(path.join(root, 'node_modules/gsap/dist/gsap.min.js'), path.join(media, 'gsap.min.js'));
  const images = new Map();
  const shots = scenes.map(({id,start,duration,speech,captions},i) => {
    const b = doc.beats[i];
    assert(id === b.id, 'Порядок сцен аниматика расходится с каноном');
    const {labels, focus, detail, label, initialFocus, focusAt, focusScale, parallel, terminal, fullscreen} = b.draft ?? {};
    let image;
    if (Object.hasOwn(assets,id)) {
      const file = localFile(dir, path.relative(dir, assets[id]));
      const ext = path.extname(file).toLowerCase();
      assert(/^\.(png|jpe?g|webp)$/.test(ext), 'Нужен растровый кадр для ' + id);
      const {sha256} = b.draft.frame;
      if (!images.has(sha256)) {
        const name = 'still-' + i;
        const copy = path.join(media, name + ext);
        fs.copyFileSync(file, copy);
        assert(hashFile(copy) === sha256, 'Изменился исходный снимок ' + id);
        images.set(sha256, {name, ext, size:checkStill(copy,id,ext)});
      }
      image = images.get(sha256).name;
      if (fullscreen) {
        const size = images.get(sha256).size;
        assert(size.width*height === size.height*width, 'Неверные пропорции полноэкранного снимка ' + id);
      }
    }
    assert(!fullscreen || (image && !parallel && (focusScale ?? 1) === 1),
      'Для полного экрана нужен снимок без кадрирования ' + id);
    for (const rect of [initialFocus,focus].filter(Boolean)) {
      const [x,y,w,h] = rect;
      assert(image && x>=0 && y>=0 && w>0 && h>0 && x+w<=1 && y+h<=1,
        'Укажите область фокуса внутри проверенного кадра ' + id);
    }
    const material = b.academy.material;
    const kind = image ? 'still' : labels ? 'diagram' : material === 'code' && detail ? 'code' :
      material !== 'title' && detail ? 'explain' : 'title';
    const ui = ['screen-recording','screenshot'].includes(material);
    assert(!terminal || kind === 'code', 'Команда терминала требует плана с кодом ' + id);
    const tag = {still:'Кадр интерфейса', diagram:'Условная схема', code:terminal ? 'Терминал · пример' : 'Пример кода',
      explain:ui ? 'Эскиз интерфейса' : 'Эскиз', title:ui ? 'Эскиз интерфейса' : 'Аниматик'}[kind];
    const pane = windows?.[id];
    if (pane) {
      assert(kind === 'code' && [1,2,3].includes(pane.number) && typeof pane.folder === 'string' &&
        Array.isArray(pane.rows) && pane.rows.length > 0 && pane.rows.length <= 3 &&
        pane.rows.every(row => typeof row === 'string' && row.length <= 80) &&
        pane.active === pane.rows.length-1 && pane.rows[pane.active] === detail, 'Проверьте команды в окне ' + id);
    }
    const typing = doc.visual?.typing?.[id];
    if (typing) {
      const {x,y,w,h,text} = typing;
      assert(fullscreen && image && [x,y,w,h].every(Number.isFinite) &&
        x>=0 && y>=0 && w>0 && h>0 && x+w<=width && y+h<=height &&
        typeof text==='string' && text.length>0 && text.length<=64,
        'Проверьте поле ввода ' + id);
    }
    // Keep timed cues in the review timeline and VTT even when the picture is clean.
    const visibleCaptions = doc.visual?.burn_in_subtitles === false ? [] : captions;
    return {id,start,duration,speech,captions:visibleCaptions,kind,image,labels,focus,detail,tag,label,pane,typing,
      initialFocus,focusAt,focusScale,parallel,terminal,fullscreen,
      title:b.headline?.trim() || b.purpose, transition:doc.beats[i-1]?.transition || 'cut'};
  });
  const tokens = readJson(path.join(root,'design-system/video-brand/tokens/academy.json'));
  // Keep data safe even if a renderer inlines this script into HTML.
  const data = JSON.stringify(shots).replaceAll('<','\\u003c');
  fs.writeFileSync(path.join(dest,'scene.js'), [
    'function buildScene(tl) {',
    `const T=${JSON.stringify(tokens)}, shots=${data}, duration=${duration};`,
    source('design-system/components/identity.js'),
    source('design-system/components/connection.js'),
    windows ? source('tools/episode/draft-windows.js') : '',
    source('tools/episode/draft-scene.js'),
    '}'
  ].join('\n'));
  fs.writeFileSync(path.join(dest,'index.html'), `<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><title>Human Guided SDLC Academy · Аниматик</title>
<link rel="icon" href="data:,"><style>${css}
body,main{margin:0;width:${width}px;height:${height}px;overflow:hidden;background:${tokens.brand.ink};position:relative}
</style><script src="assets/gsap.min.js"></script></head><body>
<main data-composition-id="animatic" data-width="${width}" data-height="${height}" data-start="0" data-duration="${duration}" data-fps="${fps}">
<canvas id="field" class="clip" data-start="0" data-duration="${duration}" data-track-index="0" data-track-kind="graphics" width="${width}" height="${height}"></canvas>
${[...images.values()].map(({name,ext})=>`<img hidden id="${name}" src="assets/${name + ext}" alt="">`).join('\n')}
</main><script src="scene.js"></script><script>
(() => {
  const tl = gsap.timeline({paused:true});
  buildScene(tl);
  window.__timelines = window.__timelines || {};
  window.__timelines.animatic = tl;
})();
</script></body></html>\n`);
  return dest;
}
