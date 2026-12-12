const $ = sel => document.querySelector(sel);
const $$ = sel => Array.from(document.querySelectorAll(sel));
const v=$('#film'), follow=$('#follow'), chapters=$$('#chapters button');
let tab='speech', active, activeChapter;
const byID=new Map(cuts.map(c=>[c.id,c]));
const which = t => cuts.findLast(c=>c.start<=t+.001)||cuts[0];

function scrollToCurrent(force=false) {
  if(!active || (!force && !follow.checked) || (tab!=='speech' && tab!=='board'))return;
  const panel=$('#'+tab),node=panel.querySelector('.focus');
  if(!node)return;
  const heading=panel.querySelector('h2[data-heading="'+CSS.escape(active.id)+'"]');
  const box=panel.getBoundingClientRect(),r=node.getBoundingClientRect();
  const top=(heading||node).getBoundingClientRect().top;
  if(force || top<box.top-2 || r.bottom>box.bottom+2){
    panel.scrollTop+=top-box.top-(heading?8:14);
  }
}
function select(c,force=false) {
  if(!c||(!force && c===active))return;
  active=c;
  if(activeChapter?.dataset.beat!==c.beat){
    activeChapter=chapters.find(b=>b.dataset.beat===c.beat);
    for(const b of chapters){
      if(b===activeChapter)b.setAttribute('aria-current','true');
      else b.removeAttribute('aria-current');
    }
    activeChapter?.scrollIntoView({block:'nearest',inline:'nearest'});
    $('#choose').value=activeChapter?.dataset.go||'';
    $('#caption').textContent=activeChapter?.dataset.caption||'';
  }
  $('#now').textContent=c.id;
  for(const n of $$('[data-current]'))n.classList.toggle('focus',n.dataset.current===c.id);
  scrollToCurrent(force);
}
function display(tabID,force=false) {
  tab=tabID;
  for(const el of $$('[data-show]'))el.setAttribute('aria-pressed',el.dataset.show===tab?'true':'false');
  for(const panel of $$('.pane'))panel.hidden=panel.id!==tab;
  $('.context').hidden=!(tab==='speech'||tab==='board');
  $('#hint').textContent=tab==='speech'?'Таймкод ведёт к реплике':'Кадр можно увеличить';
  scrollToCurrent(force);
}
if(v){
  v.addEventListener('timeupdate',()=>select(which(v.currentTime)));
  v.addEventListener('seeked',()=>select(which(v.currentTime)));
  v.addEventListener('error',()=>{$('#caption').textContent='Не удалось открыть видео';});
}
function jump(id) {
  const shot=byID.get(id);
  if(!shot)return;
  select(shot,true);
  if(!v)return;
  v.currentTime=shot.start;
  v.play().catch(e=>{if(e.name!=='AbortError')$('#caption').textContent='Нажмите «Воспроизвести» в плеере';});
}
for(const button of $$('[data-show]'))button.onclick=()=>display(button.dataset.show);
for(const button of $$('[data-go]'))button.onclick=()=>jump(button.dataset.go);
for(const pane of [$('#speech'),$('#board')]){
  for(const event of ['wheel','touchmove'])pane.addEventListener(event,()=>follow.checked=false,{passive:true});
  pane.addEventListener('keydown',e=>{if(['ArrowDown','ArrowUp','PageDown','PageUp','Home','End'].includes(e.key))follow.checked=false});
}
for(const panel of $$('#board details')){
  panel.addEventListener('toggle',()=>{if(panel.open)follow.checked=false});
}
$('#choose').onchange=e=>jump(e.currentTarget.value);
follow.onchange=()=>scrollToCurrent();
$('#now').onclick=()=>display('board',true);
select(cuts[0]);

const reader=$('#reader'),zoom=$('#zoom'),view=$('#view');
function read(name) {
  const template=name?$$('template[data-file]').find(x=>x.dataset.file===name):$('#index');
  if(!template)return;
  view.replaceChildren(template.content.cloneNode(true));
  $('#back').hidden=!name;
  $('#raw').hidden=!name;
  if(name)$('#raw').href=encodeURIComponent(name);
  if(!reader.open)reader.showModal();
  view.scrollTop=0;
}
$('#library').onclick=()=>read();
$('#back').onclick=()=>read();
document.addEventListener('click',e=>{
  const link=e.target.closest('a[data-doc]');
  if(link&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){
    e.preventDefault();read(link.dataset.doc);
  }
});
for(const button of $$('[data-zoom]')){
  button.onclick=()=>{
    const img=button.querySelector('img');
    $('#zoom img').src=img.src;
    $('#zoom img').alt=img.alt;
    $('#frame-name').textContent=button.dataset.zoom+' · '+img.alt;
    zoom.showModal();
  };
}
for(const dlg of [zoom,reader]){
  dlg.querySelector('.close').onclick=()=>dlg.close();
  dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
}
document.addEventListener('keydown',e=>{
  if(e.code!=='Space'||e.metaKey||e.ctrlKey||e.altKey||!v||reader.open||zoom.open||
     e.target.closest('button,input,summary,video,a,select'))return;
  e.preventDefault();
  if(v.paused)v.play().catch(()=>{});else v.pause();
});
