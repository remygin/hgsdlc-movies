import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { hashFile, schemaCheck } from '../../tools/episode/files.mjs';
const root = fileURLToPath(new URL('../..', import.meta.url));
const file = (...names) => path.join(root,...names);
const delay = ms => new Promise(resolve => setTimeout(resolve,ms));

function locate(page, selector) {
  if (selector.role) return page.getByRole(selector.role, {name:selector.name, exact:true});
  if (selector.text) return page.getByText(selector.text,{exact:true});
  if (selector.css) return page.locator(selector.css);
  throw Error('Ожидается локатор role/name, text или css');
}
async function run() {
  const name = process.argv[2];
  if (!name) throw Error('record fixture|platform|episodes/EP-...');
  const smoke = ['fixture','platform'].includes(name);
  const planFile = smoke ? file('recording/fixtures',name + '.json') : path.resolve(name,'recording-plan.json');
  const bytes = await fs.readFile(planFile);
  const plan = schemaCheck('recording-plan',JSON.parse(bytes.toString('utf8')));
  const planHash = createHash('sha256').update(bytes).digest('hex');
  if (new Set(plan.steps.map(step => step.id)).size !== plan.steps.length) throw Error('Повторяются ID шагов записи');
  const platform = name !== 'fixture';
  if (plan.target !== (platform ? 'platform' : 'fixture')) throw Error('Неверная цель записи');
  const pace = Number(process.env.ACADEMY_ACTION_MS || 700);
  if (!Number.isInteger(pace) || pace < 0 || pace > 60000) throw Error('Некорректный ACADEMY_ACTION_MS');
  const match = /^(\d+)x(\d+)$/.exec(process.env.ACADEMY_VIEWPORT || '1920x1080');
  if (!match) throw Error('Ожидается размер окна ШИРИНАxВЫСОТА');
  const viewport = {width:Number(match[1]),height:Number(match[2])};
  let server, browser, context, video, token, platformVersion, demo, origin, out, error, display;
  const actions = [];
  try {
    let storageState;
    if (platform) {
      const chunks = [];
      for await (const chunk of process.stdin) chunks.push(chunk);
      const managed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      platformVersion = managed.platform;
      demo = managed.fixture;
      origin = platformVersion.url;
      if (origin !== 'http://127.0.0.1:18843' || !/^[0-9a-f]{40}$/.test(platformVersion.commit) ||
          demo.commit !== platformVersion.commit || !demo.verified ||
          demo.fixture.id !== plan.fixture.id || demo.fixture.version !== plan.fixture.version) {
        throw Error('Дубль требует проверенную учебную фикстуру и версию платформы');
      }
      if (process.env.ACADEMY_AUTH_STATE) storageState = process.env.ACADEMY_AUTH_STATE;
      else {
        const password = (await fs.readFile(file('.local/platform/pins', platformVersion.commit, 'admin-password'),'utf8')).trim();
        const login = await fetch(origin + '/api/auth/login',{method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'academy',password})});
        if (!login.ok) throw Error('Локальная авторизация: HTTP ' + login.status);
        token = (await login.json()).data?.token;
        if (!token) throw Error('Платформа не вернула сессию');
        storageState = {cookies:[],origins:[{origin,localStorage:[{name:'authToken',value:token},{name:'hg-i18n-lang',value:'ru'}]}]};
      }
    } else {
      const fixture = await fs.readFile(file('recording/fixtures/controls.html'));
      server = createServer((req,res) => {res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(fixture);});
      await new Promise((resolve,reject) => server.once('error',reject).listen(0,'127.0.0.1',resolve));
      origin = 'http://127.0.0.1:' + server.address().port;
    }
    const target = new URL(plan.path,origin);
    if (target.origin !== origin) throw Error('Сценарий должен открывать локальный стенд');
    const base = smoke ? file('output','recordings',name) : path.resolve(name,'recordings');
    await fs.mkdir(base,{recursive:true});
    out = await fs.mkdtemp(path.join(base,'take-'));
    browser = await chromium.launch({chromiumSandbox:true, executablePath:process.env.ACADEMY_CHROMIUM || undefined});
    context = await browser.newContext({viewport,storageState,locale:'ru-RU',timezoneId:'Europe/Moscow',serviceWorkers:'block',recordVideo:{dir:out,size:viewport}});
    await context.route('**/*',route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await context.routeWebSocket('**/*', ws => { if (new URL(ws.url()).host === new URL(origin).host) ws.connectToServer(); else ws.close(); });
    await context.addInitScript(({redact}) => {
      function install() {
        if (!document.documentElement) return;
        const style = document.createElement('style');
        style.textContent = ['input[type=password]', ...redact].join(', ') + '{visibility:hidden!important}';
        document.documentElement.append(style);
        const dot = document.createElement('div');
        dot.style.cssText = 'position:fixed;left:0;top:0;width:28px;height:28px;display:none;border:3px solid #1978bc;border-radius:100%;background:#a9d8fa44;pointer-events:none;z-index:2147483647;box-sizing:border-box';
        document.documentElement.append(dot);
        window.addEventListener('pointermove',e => {dot.style.display='block';dot.style.transform='translate('+(e.clientX-14)+'px,'+(e.clientY-14)+'px)';},true);
      }
      if (document.documentElement) install();
      else {
        const observer = new MutationObserver(() => { if (document.documentElement) {observer.disconnect();install();} });
        observer.observe(document,{childList:true});
      }
    },{redact:plan.redact || []});
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    video = page.video();
    await page.goto(target.href, {waitUntil:'domcontentloaded'});
    await locate(page,plan.initial).waitFor({state:'visible'});
    display = await page.evaluate(() => ({
      dpr:window.devicePixelRatio, browserLocale:navigator.language, documentLang:document.documentElement.lang
    }));
    await page.screenshot({path:path.join(out,'initial.png')});
    await delay(pace);
    for (const step of plan.steps) {
      const item = locate(page,step.target);
      await item.waitFor({state:'visible'});
      if (step.action !== 'wait') {
        await item.scrollIntoViewIfNeeded();
        const box = await item.boundingBox();
        if (!box) throw Error('Не видна цель ' + step.id);
        await page.mouse.move(box.x+box.width/2,box.y+box.height/2,{steps:16});
        await delay(pace/2);
      }
      if (step.action === 'click') await item.click();
      else if (step.action === 'fill') await item.fill(step.value);
      else if (!['hover','wait'].includes(step.action)) throw Error('Неизвестное действие ' + step.action);
      actions.push(step.id);
      await delay(pace);
    }
    await locate(page,plan.final).waitFor({state:'visible'});
    await page.screenshot({path:path.join(out,'final.png')});
    await delay(pace);
    if (!smoke) execFileSync(process.execPath,[file('tools/episode/episode.mjs'),'require',name,'visual'],{stdio:'inherit'});
  } catch (e) { error = e; }
  finally {
    try {
      await context?.close();
      if (video) {
        await video.saveAs(path.join(out,'capture.webm'));
        await video.delete();
      }
    } catch (e) { error ??= e; }
    finally {
      try { await browser?.close(); } catch (e) { error ??= e; }
      if (server) server.close();
      if (token) await fetch(origin + '/api/auth/logout',{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+token}}).catch(()=>{});
      if (out) {
        const files = {};
        if (!error) {
          try {
            if (hashFile(planFile) !== planHash) throw Error('План изменился во время дубля');
            for (const asset of ['capture.webm','initial.png','final.png']) {
              const artifact = path.join(out,asset);
              if (!(await fs.stat(artifact)).size) throw Error('Пустой файл ' + asset);
              files[asset] = hashFile(artifact);
            }
          } catch (e) { error = e; }
        }
        await fs.writeFile(path.join(out,'capture.json'),JSON.stringify({
          ok:!error, target:plan.target, viewport, display, pace, actions, plan_sha256:planHash,
          files:error ? {} : files, platform:platformVersion || null, fixture:demo || null,
          at:new Date().toISOString()
        },null,2) + '\n');
        console.log(out);
      }
    }
  }
  if (error) throw error;
}
run().catch(e => {console.error(e.message); process.exitCode = 1;});
