// Launch Chromium outside the macOS Codex sandbox with the browser sandbox enabled.
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import {root, temp} from '../helpers/episode.mjs';
import {hashFile} from '../../tools/episode/files.mjs';
import {writeReviewPage} from '../../tools/episode/study-page/review.mjs';

async function fixture(page, dir) {
  const frame = path.join(dir,'frame.png');
  await page.setContent(`<body style="margin:100px;background:linear-gradient(115deg,#062534,#063534);font:32px sans-serif;color:#dcebed">
    <p style="color:#47ffd0">Human Guided SDLC Academy</p>
    <h1 style="font-size:84px;letter-spacing:-3px;margin:100px 0 30px">Первый запуск</h1>
    <p>Открываем учебный проект и проверяем результат.</p>
    <p style="margin-top:40px;color:#9cb7bd">Тестовый кадр</p></body>`);
  await page.screenshot({path:frame});
  const mp4 = path.join(dir,'fixture.mp4');
  execFileSync('ffmpeg',['-v','error','-loop','1','-framerate','8','-i',frame,'-t','24','-pix_fmt','yuv420p',
    '-c:v','libx264','-threads','2',mp4]);
  const sha256 = hashFile(mp4);
  const video = 'review-media/' + sha256 + '.mp4';
  fs.mkdirSync(path.join(dir,'review-media'));
  fs.renameSync(mp4,path.join(dir,video));
  const scenes = [
    ['Первый запуск','Введение','В этом уроке откроем учебный проект и проверим, как прошёл первый запуск.','Стартовый экран платформы.'],
    ['Первый запуск','Вход','Войдите под своей учётной записью.','Форма входа и переход к списку проектов.'],
    ['Выбор проекта','Список','Откройте раздел «Проекты».','Навигация по меню.'],
    ['Выбор проекта','Поиск','Найдите учебный проект по названию.','Результат поиска.'],
    ['Запуск','Подтверждение','Проверьте параметры и запустите проект.','Карточка проекта.'],
    ['Результат','Проверка','Убедитесь, что запуск завершился успешно.','Статус запуска.']
  ].map(([chapter,title,narration,visual],i) => ({chapter,title,narration,visual,id:'b0'+(i+1),start:i*4,end:i*4+4,changed:i===2}));
  return {title:'Запуск учебного проекта',stage:'draft',gate:'script',video,sha256,duration:24,scenes,
    revision:'7af1893d5e'.repeat(6)+'abc1',previous:'e'.repeat(64),removed:['old1'],
    reviewer:'Независимый редактор',limitations:['Временный голос'],findings:[
      {id:'F1',beat:'b03',at:9,severity:'warning',issue:'Увеличить меню',status:'open'},
      {id:'F2',beat:'b04',at:13,severity:'blocker',issue:'Сократить ожидание',status:'resolved',
        resolution:'Убрана пауза',recheck:'Повторно проверен переход к результатам поиска.'}
    ]};
}

test('I03 · просмотр, таймкоды, локальная обратная связь без изменения Gate', async t => {
  const dir = temp(t);
  const browser = await chromium.launch({headless:true,chromiumSandbox:true,executablePath:chromium.executablePath()});
  t.after(() => browser.close());
  const page = await browser.newPage({offline:true,viewport:{width:1280,height:720}});
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('request', req => { if (/^https?:/.test(req.url())) errors.push(req.url()); });
  const model = await fixture(page,dir);
  const file = writeReviewPage(dir,model);
  const click = selector => page.click(selector);
  const time = async expected => assert.equal(await page.$eval('video', v => v.currentTime),expected);
  const download = async selector => {
    const [file] = await Promise.all([page.waitForEvent('download'),click(selector)]);
    return fs.readFileSync(await file.path(),'utf8');
  };
  await page.goto(pathToFileURL(file).href);
  await page.waitForSelector('#reply:enabled');
  await page.waitForFunction(() => document.querySelector('video').readyState >= 3);
  await page.evaluate(async () => {
    const film = document.querySelector('video');
    await film.play();
    film.pause();
    film.currentTime = 0;
  });
  await page.waitForFunction(() => !document.querySelector('video').seeking);
  assert.equal(await page.locator('#speech .line').count(),model.scenes.length);
  for (const [width,height] of [[320,680],[390,844],[800,600],[1440,900]]) {
    await page.setViewportSize({width,height});
    await page.evaluate(() => document.fonts.ready);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Выход за край ' + width);
    if (process.env.P1_SCREENSHOTS === '1') {
      await page.screenshot({path:path.join(root,'.local/p1-evidence','review-'+width+'.png')});
    }
  }
  await click('#chapters button:nth-child(2)');
  await time(8);
  await page.selectOption('#choose','b05');
  await time(16);
  await click('#plain');
  assert.ok(await page.locator('.visual').first().isHidden());
  assert.equal(await download('#save-text'),model.scenes.map(s=>s.narration).join('\n\n')+'\n');
  await click('[data-show=changes]');
  assert.match(await page.textContent('#changes'),/old1/);
  await click('#changes .jump');
  await time(8);
  await click('[data-show=audit]');
  assert.match(await page.textContent('#audit'),/Открыто.*Исправлено.*Убрана пауза/s);
  await click('#audit summary');
  assert.ok(await page.isVisible('#audit details p'));
  await click('#audit .jump');
  await time(9);
  await click('#add');
  await page.fill('#message','<svg onload=alert(1)> Укрупнить меню');
  await click('#record');
  await page.reload();
  await page.waitForSelector('#reply:enabled');
  await click('[data-show=notes]');
  assert.equal(await page.locator('#items svg').count(),0);
  await click('#items .jump');
  await time(9);
  const notes = await download('#save-notes');
  assert.match(notes,/00:09 .*b03.*Укрупнить меню/);
  assert.doesNotMatch(notes,/Решение/);
  await click('#reply');
  assert.ok(await page.isDisabled('#export'));
  assert.match(await page.textContent('#warnings'),/Временный голос/);
  await click('[value=Rework]');
  const reply = await download('#export');
  for (const value of ['Решение Rework',model.revision,model.sha256,'b03']) assert.ok(reply.includes(value));
  assert.ok(!fs.existsSync(path.join(dir,'production-state.json')));
  writeReviewPage(dir,{...model,stage:'preview',gate:'preview',revision:'a'.repeat(64)});
  await page.reload();
  assert.match(await page.textContent('#stage'),/Gate 4/);
  assert.equal(await page.locator('#items .jump').count(),0);
  fs.renameSync(path.join(dir,model.video),path.join(dir,'missing.mp4'));
  await page.reload();
  await page.waitForSelector('#missing:visible');
  assert.ok(await page.isDisabled('#reply'));
  assert.deepEqual(errors,[]);
});
