'use strict';
const byId = id => document.getElementById(id);
const model = JSON.parse(byId('data').textContent);
const {scenes, revision, sha256, findings, limitations} = model;
const film = byId('film');
const label = model.stage === 'draft' ? 'Gate 2 · Аниматик' : 'Gate 4 · Чистовой просмотр';
const stamp = label + ' · ' + revision.slice(0, 10);
const openIssues = findings.filter(f => f.status === 'open');
const tabs = document.querySelectorAll('#tabs button');
const rows = new Map();
const chapters = [];
const clock = seconds => [Math.floor(seconds / 60), Math.floor(seconds % 60)]
  .map(n => String(n).padStart(2, '0')).join(':');
const sceneAt = seconds => scenes.findLast(item => item.start <= seconds) || scenes[0];
function element(parent, tag, text, cls) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (cls) node.className = cls;
  parent.append(node);
  return node;
}
function show(id) {
  for (const tab of tabs) {
    const active = tab.dataset.show === id;
    tab.setAttribute('aria-pressed', String(active));
    byId(tab.dataset.show).hidden = !active;
  }
  byId('speech-tools').hidden = id !== 'speech';
  if (id === 'speech' && byId('sync').checked) scrollToCurrent();
}
function jump(parent, at, beat) {
  const button = element(parent, 'button', null, 'jump');
  element(button, 'time', clock(at));
  element(button, 'span', beat);
  button.onclick = () => seek(at);
}
function seek(at) {
  film.currentTime = at;
  update();
}
function scrollToCurrent() {
  const pane = byId('speech');
  const row = rows.get(sceneAt(film.currentTime).id);
  pane.scrollTop += row.getBoundingClientRect().top - pane.getBoundingClientRect().top - pane.clientHeight / 4;
}

let active;
function update() {
  const current = sceneAt(film.currentTime);
  if (active === current.id) return;
  rows.get(active)?.classList.remove('focus');
  active = current.id;
  rows.get(active).classList.add('focus');
  byId('now').textContent = active;
  byId('caption').textContent = current.title;
  byId('choose').value = active;
  const chapter = chapters.findLast(item => item.at <= film.currentTime) || chapters[0];
  for (const item of chapters) {
    if (item === chapter) item.button.setAttribute('aria-current', 'true');
    else item.button.removeAttribute('aria-current');
  }
  const rail = byId('chapters');
  const dx = chapter.button.getBoundingClientRect().left - rail.getBoundingClientRect().left;
  if (dx < 0 || dx + chapter.button.offsetWidth > rail.clientWidth) rail.scrollLeft += dx;
  if (byId('sync').checked && !byId('speech').hidden) scrollToCurrent();
}

document.title = model.title + ' · ' + stamp;
byId('stage').textContent = label;
byId('rev').textContent = revision.slice(0, 10);
byId('length').textContent = clock(model.duration);
byId('title').textContent = model.title;
for (const tab of tabs) tab.onclick = () => show(tab.dataset.show);
for (const button of document.querySelectorAll('.close')) button.onclick = () => button.closest('dialog').close();
byId('plain').onchange = e => byId('speech').classList.toggle('plain', e.target.checked);
byId('sync').onchange = () => { if (byId('sync').checked) scrollToCurrent(); };
for (const event of ['wheel', 'touchmove']) {
  byId('speech').addEventListener(event, () => { byId('sync').checked = false; }, {passive:true});
}

let section;
for (const scene of scenes) {
  const {id, start, chapter, title, narration, visual} = scene;
  if (!section || chapter !== chapters.at(-1).name) {
    section = element(byId('speech'), 'section');
    const button = element(byId('chapters'), 'button');
    chapters.push({name:chapter, at:start, button});
    button.onclick = () => seek(start);
    button.title = chapter;
    element(button, 'time', clock(start));
    element(button, 'span', chapter, 'name');
    const heading = element(section, 'h2');
    element(heading, 'span', String(chapters.length).padStart(2, '0'));
    heading.append(chapter);
  }
  element(byId('choose'), 'option', id + ' · ' + title).value = id;
  const row = element(section, 'article', null, 'line');
  rows.set(id, row);
  jump(row, start, id);
  const copy = element(row, 'div');
  element(copy, 'p', narration);
  if (visual) element(copy, 'p', visual, 'visual');
}
byId('choose').onchange = e => seek(scenes.find(s => s.id === e.target.value).start);
byId('now').onclick = () => { show('speech'); scrollToCurrent(); };
show('speech');
update();

const changes = byId('changes');
const changed = scenes.filter(scene => scene.changed);
const count = changed.length + model.removed.length;
byId('num-changes').textContent = count || '';
element(changes, 'h2', 'Изменения');
element(changes, 'p', model.previous ? 'По сравнению с версией ' + model.previous.slice(0, 10) :
  'Предыдущая версия для сравнения не указана.', 'meta');
if (model.previous && !count) element(changes, 'p', 'Сценарий и таймлайн не изменились.');
for (const scene of changed) {
  const item = element(changes, 'article', null, 'issue');
  jump(item, scene.start, scene.id);
  element(item, 'h3', scene.title);
  element(item, 'p', scene.narration);
  element(item, 'p', scene.visual, 'visual');
}
if (model.removed.length) element(changes, 'p', 'Удалены сцены ' + model.removed.join(', '));

const audit = byId('audit');
byId('num-open').textContent = openIssues.length || '';
element(audit, 'h2', 'Независимая проверка');
element(audit, 'p', model.reviewer || 'Рецензент не указан.', 'meta');
if (!findings.length) element(audit, 'p', 'В этой версии нет записей о замечаниях.');
for (const f of findings) {
  const item = element(audit, 'article', null, 'issue');
  const open = f.status === 'open';
  jump(item, f.at, f.beat);
  const severity = f.severity === 'blocker' ? 'Блокирует показ' : 'Предупреждение';
  const info = element(item, 'small', f.id + ' · ' + severity + ' · ');
  element(info, 'span', open ? 'Открыто' : 'Исправлено', open ? 'pending' : 'fixed');
  element(item, 'p', f.issue);
  if (f.resolution) element(item, 'p', f.resolution, 'visual');
  if (f.recheck) {
    const details = element(item, 'details');
    element(details, 'summary', 'Как проверили исправление');
    element(details, 'p', f.recheck);
  }
}

function modal(id) {
  film.pause();
  byId(id).showModal();
}
const info = byId('info');
element(info, 'h3', label);
element(element(info, 'p', 'Ревизия'), 'code', revision);
element(element(info, 'p', 'SHA-256 фильма'), 'code', sha256);
element(info, 'h3', 'Ограничения');
if (limitations.length) {
  const list = element(info, 'ul');
  for (const text of limitations) element(list, 'li', text);
} else element(info, 'p', 'Ограничения не указаны.');
byId('details').onclick = () => modal('version');

// Keep notes private to this exact film, even if another review replaces the page.
const key = ['academy', model.gate, revision, sha256].join(':');
function storageError() {
  byId('storage').textContent = 'Хранилище недоступно. Скачайте заметки перед закрытием страницы.';
}
let notes = [];
try {
  const saved = JSON.parse(localStorage.getItem(key) || '[]');
  notes = saved.filter(n => n && typeof n.text === 'string' && Number.isFinite(n.at)
    && n.at >= 0 && n.at <= model.duration && n.beat === sceneAt(n.at).id);
} catch { storageError(); }
function saveNotes() {
  try { localStorage.setItem(key, JSON.stringify(notes)); } catch { storageError(); }
  renderNotes();
}
function renderNotes() {
  byId('items').replaceChildren();
  byId('num-notes').textContent = notes.length || '';
  byId('save-notes').disabled = !notes.length;
  if (!notes.length) element(byId('items'), 'p', 'Остановите фильм в нужном месте и нажмите «＋ Заметка».');
  notes.forEach((note, i) => {
    const row = element(byId('items'), 'article', null, 'issue');
    jump(row, note.at, note.beat);
    element(row, 'p', note.text);
    const remove = element(row, 'button', 'Удалить', 'meta');
    remove.onclick = () => { notes.splice(i, 1); saveNotes(); };
  });
}
renderNotes();
byId('add').onclick = () => {
  modal('editor');
  const at = Math.min(film.currentTime, model.duration);
  const beat = sceneAt(at).id;
  byId('editor-title').textContent = 'Заметка · ' + clock(at) + ' · ' + beat;
  const message = byId('message');
  message.value = '';
  message.focus();
  byId('record').onclick = () => {
    if (!message.value.trim()) return message.focus();
    notes.push({beat, at, text:message.value.trim()});
    saveNotes();
    byId('editor').close();
    show('notes');
    byId('notes').scrollTop = byId('notes').scrollHeight;
  };
};

function download(name, text) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], {type:'text/plain;charset=utf-8'}));
  link.download = revision.slice(0, 10) + '-' + name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
function exportNotes(decision) {
  const body = ['# ' + model.title, label, 'Ревизия ' + revision, 'SHA-256 ' + sha256];
  if (decision) body.push('Решение ' + decision, byId('comment').value.trim());
  for (const note of notes) body.push('- ' + clock(note.at) + ' (' + note.at.toFixed(3) + ' с) · ' + note.beat + ' · ' + note.text);
  download(decision ? 'answer.md' : 'notes.md', body.join('\n\n') + '\n');
}
byId('save-text').onclick = () => download('speech.txt', scenes.map(s => s.narration).join('\n\n') + '\n');
byId('save-notes').onclick = () => exportNotes();
byId('decision-version').textContent = stamp;
byId('warnings').textContent = ['Открытых замечаний — ' + openIssues.length, ...limitations].join(' · ');
byId('reply').onclick = () => {
  for (const option of document.querySelectorAll('[name=decision]')) {
    option.checked = false;
    option.onchange = () => { byId('export').disabled = false; };
  }
  byId('export').disabled = true;
  modal('answer');
};
byId('export').onclick = () => {
  const choice = document.querySelector('[name=decision]:checked');
  if (choice && !film.error) exportNotes(choice.value);
};
film.ontimeupdate = update;
film.onloadeddata = () => { byId('reply').disabled = byId('add').disabled = false; };
film.onerror = () => {
  byId('missing').hidden = false;
  byId('reply').disabled = byId('add').disabled = byId('export').disabled = true;
};
film.src = model.video;
