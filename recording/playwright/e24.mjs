/** E24 only. e24.py owns the platform lock and is the sole writer of the receipt. */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { root, hashFile, schemaCheck, assert } from '../../tools/episode/files.mjs';

const origin = 'http://127.0.0.1:19824';
const viewport = {width:1920,height:1080};
const flow = 'meetingroom-booking';
const commit = '5cd4e4b71352e9130b787f0d4223e5751fa189e1';
const legacyHash = '458c6ccefc6519fb4efb58e377883aad20bb574c072ca59ab2ebe5fffc27afe3';
const directHash = 'e95871c8de59b7fd69898d6fcfddbeb0ad15d47050787454ac1f3587625a82c9';
const status = {step:'init'};
const now = () => Math.round(performance.now());
const target = (page, s) => s.css ? page.locator(s.css) :
  s.text ? page.getByText(s.text,{exact:true}) : page.getByRole(s.role,{name:s.name,exact:true});

export function isDirectPlan(plan,pin,sample) {
  assert(pin.commit === commit && pin.version === '2.4.0' && sample === commit,'Другая сборка E24');
  // Python verifies the original bytes. Both audited plans use this exact JSON encoding.
  const hash = createHash('sha256').update(JSON.stringify(plan,null,2)+'\n').digest('hex');
  assert(hash === legacyHash || hash === directHash,'Неизвестный план E24');
  return hash === directHash;
}

export async function inspectDirectList(page,filter,selected) {
  const agent = selected ? 'claude' : 'qwen';
  await filter.filter({hasText:agent}).waitFor({state:'visible'});
  const actual = (await filter.innerText()).trim();
  const search = await page.getByPlaceholder('Поиск сценариев',{exact:true}).inputValue();
  const cards = await page.locator('.resource-card.status-published').count();
  assert(actual === agent && search === '' && cards === (selected ? 1 : 0),
    'Проверьте фильтр, пустой поиск и карточки MeetingRoom');
  return selected ? {search,cards} : {initialFilter:actual};
}

function credentials() {
  const src = path.join(root,'.local/e24/dist-src');
  const yaml = createRequire(import.meta.url)(path.join(src,'frontend/node_modules/yaml'));
  const config = yaml.parse(fs.readFileSync(path.join(src,'backend/src/main/resources/application-local.yml'),'utf8'));
  const username = 'admin';
  const password = config.auth['seed-users'].find(u => u.username === username).password;
  assert(password,'Нет учётных данных профиля');
  return {username,password};
}

async function api(url, token, body) {
  const headers = token ? {Authorization:'Bearer ' + token} : {};
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(origin+url,{headers,method:body?'POST':'GET',body:JSON.stringify(body),
    redirect:'error',signal:AbortSignal.timeout(10000)});
  assert(res.ok,'HTTP '+res.status+' '+url);
  if (res.status === 204) return;
  const json = await res.json();
  return json.data ?? json;
}

async function identity(token, pin) {
  const me = await api('/api/auth/me',token);
  const version = await api('/api/system/version',token);
  const health = (await api('/actuator/health')).status;
  const role = me.global_role ?? me.role;
  assert(role === 'ADMIN' && me.username === 'admin' && health === 'UP','Ожидается учебный администратор и UP');
  assert(version.commit_sha === pin.commit && version.version === pin.version,'Версия CLI отличается от pin');
  return {role,health,version:version.version,commit_sha:version.commit_sha};
}

export function countRecords(items) {
  return {records:items.filter(item => item.flow_id === flow).length,records_scope:{search:flow,flow_id:flow}};
}

async function inspect(token, pin, catalog, initial) {
  const state = await identity(token,pin);
  const rt = await api('/api/settings/runtime',token);
  const scm = await api('/api/settings/scm-providers',token);
  const items = (await api('/api/flows/query?search='+flow,token)).items;
  const counts = countRecords(items);
  if (initial) {
    assert(!scm.length && !items.length && rt.workspace_root === '/tmp/workspace' &&
      rt.coding_agent === 'qwen' && !rt.catalog_repo_url,'Нужна чистая фикстура CLI');
  } else {
    assert(scm.length === 1 && scm[0].name === 'MeetingRoom' && scm[0].scm_provider === 'github' &&
      scm[0].api_base_url === origin && !scm[0].username && !scm[0].token_masked,'Неверный провайдер');
    assert(rt.catalog_repo_url === 'file://localhost/private/tmp/e24-student/catalog' &&
      rt.workspace_root === '/private/tmp/e24-student/workspace' && rt.catalog_default_branch === 'main' &&
      rt.catalog_verify_checksum === true,'Не сохранились параметры импорта');
    const versions = await api('/api/flows/'+flow+'/versions',token);
    const v = await api('/api/flows/'+flow+'/versions/1.0',token);
    state.flow_sha256 = createHash('sha256').update(v.flow_yaml).digest('hex');
    assert(items.length === 1 && counts.records === 1 && (versions.items ?? versions).length === 1 && v.status === 'published' &&
      v.canonical_name === flow+'@1.0' && state.flow_sha256 === catalog.flow_sha256,'Неверная публикация');
    Object.assign(state,{id:v.canonical_name,status:v.status,branch:rt.catalog_default_branch,checksum:true});
  }
  return {...state,workspace:rt.workspace_root,url:rt.catalog_repo_url,providers:scm.length,...counts};
}

function probeVideo(file) {
  const info = JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries',
    'stream=width,height,codec_type,start_time:format=start_time,duration','-of','json',file]));
  const [v] = info.streams;
  assert(info.streams.length === 1 && v.codec_type === 'video' && v.width === viewport.width &&
    v.height === viewport.height && Number(info.format.duration)>0,'Проверьте размер и длительность WebM');
  assert(Number(info.format.start_time) === 0 && Number(v.start_time) === 0,'Начало WebM смещено');
  return {width:v.width,height:v.height,pts_start_ms:0,duration_ms:Math.round(Number(info.format.duration)*1000)};
}

export async function saveCopyConfirmation(id,item,snap,paste) {
  assert(await item.isVisible(),'Подтверждение копирования уже исчезло');
  await snap(id+'.png');
  assert(await item.isVisible(),'Подтверждение исчезло во время снимка');
  await paste(id);
}

async function record({plan,pin,catalog,out,probe,sample}) {
  const direct = isDirectPlan(plan,pin,sample);
  schemaCheck('recording-plan',plan);
  const login = credentials(), pace = probe ? 240 : 700;
  const file = name => path.join(out,name);
  const files = {}, segments = [], events = [], sessions = [], imports = [], actions = [];
  const evidence = {viewport,pace,files,segments,events,sessions,imports,actions,probe};
  const saveHash = name => files[name] = hashFile(file(name));
  const redact = [...plan.redact,'input[type=password]','input#api_token','[role=dialog] input#username'];
  // Preserve the click target before a short-lived notification replaces it.
  const beforeClick = new Set(['settings-save','catalog-save','import-pull','repeat-pull',
    'version-copy','recheck-copy']);
  const terminal = evidence.terminal = {};
  const holds = {'import-result':4000,'repeat-open':2000,'repeat-result':3000,
    'search-empty':4000,'card-status':4000,'graph-clarify':4000};
  let browser,ctx,page,token,segment;
  const start = async name => {
    assert(!segment,'Захват уже начался');
    const filename = name+'.webm';
    segment = {filename,started_ms:now(),first_action:actions.length+1};
    await page.screencast.start({path:file(filename),size:viewport});
    segment.startup_ms = now()-segment.started_ms;
  };
  const stop = async () => {
    assert(segment,'Захват уже остановлен');
    await page.screencast.stop();
    const {filename} = segment;
    segments.push({...segment,ended_ms:now(),last_action:actions.length,
      sha256:saveHash(filename),...probeVideo(file(filename))});
    segment = null;
  };
  const snap = async name => {
    assert(segment,'Снимок вне открытого отрезка');
    const png = await page.screenshot({path:file(name),animations:'disabled',
      mask:[page.locator(redact.join(','))],maskColor:'#fff'});
    const {dpr} = evidence.display;
    assert(png.readUInt32BE(16) === viewport.width*dpr && png.readUInt32BE(20) === viewport.height*dpr,
      'Неверное разрешение снимка');
    saveHash(name);
  };
  const cleanForm = async () => {
    await target(page,plan.initial).waitFor();
    assert(new URL(page.url()).hash === '#/login' && await page.evaluate(() =>
      !localStorage.getItem('authToken') && !document.querySelector('#username').value &&
      !document.querySelector('input[type=password]').value),'Форма или сессия не пусты');
  };
  const fresh = async name => {
    if (ctx) await ctx.close();
    ctx = await browser.newContext({locale:'ru-RU',timezoneId:'Europe/Moscow',viewport,
      deviceScaleFactor:4,serviceWorkers:'block'});
    await ctx.route('**/*',r => new URL(r.request().url()).origin === origin ? r.continue() : r.abort());
    await ctx.routeWebSocket('**/*',s => new URL(s.url()).origin === origin.replace('http:','ws:') ?
      s.connectToServer() : s.close());
    if (!direct) await ctx.grantPermissions(['clipboard-write'],{origin});
    page = await ctx.newPage();
    page.setDefaultTimeout(15000);
    await page.goto(origin+plan.path);
    await cleanForm();
    // Keep controls actionable while hiding their content, including when a password is unmasked.
    await page.addStyleTag({content:redact.join(',')+', form input#username::placeholder, .profile-menu-trigger > span:not(.ant-avatar)' +
      '{opacity:0!important;transition:none!important;animation:none!important}'});
    const display = await page.evaluate(() => ({dpr:devicePixelRatio,browserLocale:navigator.language,
      documentLang:document.documentElement.lang,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone}));
    assert(display.dpr === 4 && display.browserLocale === 'ru-RU' && display.timezone === 'Europe/Moscow',
      'Проверьте параметры окна');
    evidence.display ??= display;
    sessions.push({name,display,empty:true});
    await start(name+'-form');
    if (name === 'A') await snap('initial.png');
  };
  const privateLogin = async step => {
    await stop();
    const current = sessions.at(-1);
    current.private_start_ms = now();
    await page.locator('#username').fill(login.username);
    await page.locator('input[type=password]').fill(login.password);
    assert(await page.locator('#username, input[type=password]').evaluateAll(nodes =>
      nodes.length === 2 && nodes.every(n => getComputedStyle(n).opacity === '0')),'Не работают маски входа');
    const [response] = await Promise.all([page.waitForResponse(origin+'/api/auth/login'),
      page.getByRole('button',{name:'Войти',exact:true}).click()]);
    assert(response.ok(),'Ошибка входа');
    token = (await response.json()).data.token;
    await page.waitForURL('**/overview');
    await target(page,step.target).waitFor();
    assert(!await page.locator('form input#username, input[type=password]').count(),'Форма ещё видна');
    current.overview = await identity(token,pin);
    // The short route inspects the pristine fixture with this login, before any recorded changes.
    if (direct) evidence.before = await inspect(token,pin,catalog,true);
    await delay(700);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    current.private_end_ms = now();
    await start(current.name+'-session');
  };
  const paste = async id => {
    const edit = await ctx.newPage();
    assert(sample === pin.commit && /^[a-f0-9]{40}$/.test(sample),'Неверный образец');
    await edit.setContent('<!doctype html><meta charset="utf-8"><style>body{background:#0b1528;color:#fafcff;padding:160px;font:36px system-ui}textarea,pre{font:52px/1.5 Menlo,monospace;color:#c3ffe4;background:none;border:0;padding:0;width:100%;margin:16px 0 64px;resize:none;outline:none}</style>Памятка<pre>'+sample+'</pre>Новый документ<br><textarea rows="2" spellcheck="false"></textarea>');
    const doc = edit.locator('textarea');
    assert(!await doc.inputValue(),'Ожидался пустой документ');
    await doc.focus();
    await edit.evaluate(() => {
      window.proof = [];
      for (const type of ['paste','input']) document.addEventListener(type,e =>
        window.proof.push([e.type,e.inputType,e.isTrusted]));
    });
    await edit.keyboard.press('Meta+v');
    await delay(140);
    if (!await doc.inputValue()) await edit.keyboard.press('v',{commands:['Paste']});
    const proof = await edit.evaluate(() => window.proof);
    assert(await doc.inputValue() === sample && proof.some(([t,,ok]) => t === 'paste' && ok) &&
      proof.some(([t,i,ok]) => t === 'input' && i === 'insertFromPaste' && ok),'Вставка SHA не подтверждена');
    sessions.at(-1).paste = {id,proof,sha:sample};
    const name = id+'-editor.png';
    await edit.screenshot({path:file(name),caret:'hide'});
    saveHash(name);
    await edit.close();
    await page.bringToFront();
  };
  try {
    status.step = 'before';
    if (!direct) {
      token = (await api('/api/auth/login',null,login)).token;
      evidence.before = await inspect(token,pin,catalog,true);
      await api('/api/auth/logout',token,{});
      token = null;
    }
    browser = await chromium.launch({headless:true,chromiumSandbox:true});
    evidence.browser = browser.version();
    await fresh('A');
    for (const step of plan.steps) {
      const {id,action} = step;
      status.step = id;
      if (id === 'relogin-form') await fresh('B');
      if (id.endsWith('login-overview')) await privateLogin(step);
      if (id === 'catalog-save' || id === 'import-open')
        await page.getByText('Настройки сохранены',{exact:true}).waitFor({state:'hidden'});
      if (id === 'repeat-open' || (direct && id === 'search-open'))
        await target(page,plan.steps.find(s => s.id === 'import-result').target).waitFor({state:'hidden'});
      const item = target(page,step.target);
      await item.waitFor({state:'visible'});
      if (direct && id === 'filter-open') {
        await page.getByText('Сценарии не найдены. Нажмите «Новый сценарий», чтобы создать новый сценарий.',
          {exact:true}).waitFor({state:'visible'});
        Object.assign(evidence,await inspectDirectList(page,item,false));
        await snap('before-selection.png');
      }
      if (direct && id === 'card-id') {
        const filter = target(page,plan.steps.find(s => s.id === 'filter-selected').target);
        Object.assign(evidence,await inspectDirectList(page,filter,true));
      }
      if (direct && id === 'catalog-url') await snap('before-catalog-url.png');
      if (action !== 'wait') await item.scrollIntoViewIfNeeded();
      const bounds = await item.boundingBox();
      assert(await item.count() === 1 && bounds,'Неоднозначная цель');
      const event = {id,action,segment:segment.filename,start_ms:now(),bounds,
        screenshot:beforeClick.has(id) ? 'before' : 'after'};
      if (beforeClick.has(id)) await snap(id+'.png');
      if (action !== 'wait') {
        await page.mouse.move(bounds.x+bounds.width/2,bounds.y+bounds.height/2,{steps:16});
        await delay(pace/2);
      }
      if (id === 'catalog-url') assert((await item.inputValue()).length > 0,'Нет исходного URL');
      if (id.endsWith('-copy')) await page.evaluate(() => navigator.clipboard.writeText('empty-'+location.pathname));
      const waitResponse = {
        'logout-exit':origin+'/api/auth/logout',
        'import-pull':origin+'/api/settings/catalog/repair',
        'repeat-pull':origin+'/api/settings/catalog/repair',
        'search-id':res => {
          const u = new URL(res.url());
          return u.pathname === '/api/flows/query' && u.searchParams.get('codingAgent') === 'qwen' &&
            u.searchParams.get('search') === flow;
        }
      }[id];
      event.action_ms = now();
      const [response] = await Promise.all([waitResponse && page.waitForResponse(waitResponse),
        action === 'click' ? item.click() : action === 'fill' ? item.fill(step.value) :
        action === 'hover' ? item.hover() : undefined]);
      if (response) {
        assert(response.ok(),'Не подтверждено действие');
        if (id === 'logout-exit') {
          token = null;
          sessions[0].logout_http = response.status();
        } else if (id === 'search-id') {
          evidence.qwen_count = (await response.json()).data.items.length;
          assert(evidence.qwen_count === 0,'Фильтр qwen не пуст');
        } else {
          const v = (await response.json()).data;
          assert(v.mode === 'pull_remote' && v.status === 'completed' && v.scanned_flows === 1 &&
            v.inserted === 1-imports.length && v.skipped === imports.length && v.updated === 0 &&
            v.errors.length === 0,'Расходятся результаты импорта');
          imports.push({inserted:v.inserted,skipped:v.skipped,errors:v.errors.length,status:v.status});
        }
      }
      if (id === 'scm-type') assert(await page.locator('[role=dialog] #api_token, [role=dialog] #username')
        .evaluateAll(nodes => nodes.length === 2 && nodes.every(n => !n.value && getComputedStyle(n).opacity === '0')),
        'Проверьте поля провайдера');
      if (id.endsWith('-copied')) await saveCopyConfirmation(id,item,snap,paste);
      if (id === 'logout-form') await cleanForm();
      if (id.endsWith('-expand')) await delay(500);
      if (id === 'relogin-overview' || (direct && id === 'import-result')) {
        terminal.health = execFileSync('curl',['-q','--noproxy','*','-fsS',origin+'/actuator/health'],{encoding:'utf8'}).trim();
        assert(JSON.parse(terminal.health).status === 'UP','Доступность не подтверждена');
      }
      if (!beforeClick.has(id) && !id.endsWith('-copied')) {
        await delay(320);
        await snap(id+'.png');
      }
      await delay(probe ? pace : holds[id] || pace);
      event.end_ms = now();
      if (id === 'verify-checksum' || (direct && id === 'import-result')) {
        const git = (cwd,ref) => execFileSync('git',['-C',cwd,'rev-parse',ref],{encoding:'utf8'}).trim();
        const dirs = fs.globSync('/private/tmp/e24-student/workspace/.catalog-repo/*');
        assert(dirs.length === 1,'Проверьте количество копий источника');
        terminal.main = git('/private/tmp/e24-student/catalog','refs/heads/main');
        terminal.head = git(dirs[0],'HEAD');
        assert(terminal.main === catalog.source && terminal.head === catalog.source,'Коммиты отличаются');
      }
      events.push(event);
      actions.push(id);
      if (id === 'logout-form') await stop();
    }
    status.step = 'final';
    await target(page,plan.final).waitFor();
    await page.getByText('on_success',{exact:true}).first().waitFor();
    assert(new URL(page.url()).hash === '#/flows/'+flow,'Неверный редактор');
    await snap('final.png');
    await stop();
    evidence.after = await inspect(token,pin,catalog,false);
    const expected = direct ? 1 : 2;
    assert(imports.length === expected && sessions.length === expected,'Неполная проверка E24');
  } finally {
    try { await browser?.close(); }
    finally { if (token) await api('/api/auth/logout',token,{}); }
  }
  status.step = 'concat';
  fs.writeFileSync(file('segments.txt'),segments.map(s => 'file '+s.filename+'\n').join(''));
  execFileSync('ffmpeg',['-v','error','-nostdin','-f','concat','-safe','1','-i','segments.txt',
    '-map','0:v:0','-c','copy','capture.webm'],{cwd:out,stdio:'pipe'});
  evidence.video = probeVideo(file('capture.webm'));
  // Each WebM has its own tail padding. Use its measured duration for the next clip offset.
  let offset = 0;
  for (const part of segments) {
    part.video_start_ms = offset;
    for (const event of events.slice(part.first_action-1,part.last_action)) {
      for (const key of ['start_ms','action_ms','end_ms'])
        event['video_'+key] = offset + event[key]-part.started_ms;
    }
    offset += part.duration_ms;
  }
  assert(Math.abs(evidence.video.duration_ms-offset) <= 80,'Расходится длительность склейки');
  saveHash('capture.webm');
  return evidence;
}

async function main() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const result = await record(JSON.parse(Buffer.concat(chunks).toString('utf8')));
  process.stdout.write(JSON.stringify(result));
}

if (import.meta.main) main().catch(error => {
  // Do not print browser logs, DOM text, credentials, or personal paths.
  const source = error.stack?.match(/e24\.mjs:(\d+)/)?.[1];
  console.error('E24',status.step,error.name,'L'+source);
  process.exitCode = 1;
});
