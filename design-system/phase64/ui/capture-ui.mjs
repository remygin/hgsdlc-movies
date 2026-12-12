import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

let input = '';
for await (const chunk of process.stdin) input += chunk;
const { origin, token, flow, version, output, platform, fixtureSha256 } = JSON.parse(input);
const viewport = { width: 1440, height: 900 };
const browser = await chromium.launch({chromiumSandbox:true});
try {
  const context = await browser.newContext({
    locale: 'ru-RU', timezoneId: 'Europe/Moscow', viewport, deviceScaleFactor: 2,
    serviceWorkers: 'block', storageState: {cookies: [], origins: [{ origin, localStorage: [
      {name: 'hg-i18n-lang', value: 'ru'}, {name: 'authToken', value: token},
    ]}]},
  });
  const externalRequests = new Set();
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === origin) return route.continue();
    externalRequests.add(url.origin);
    return route.abort();
  });
  await context.routeWebSocket('**/*', socket => {
    if (new URL(socket.url()).host === new URL(origin).host) return socket.connectToServer();
    externalRequests.add(new URL(socket.url()).origin);
    return socket.close();
  });
  const page = await context.newPage();
  await page.goto(origin + '/#/flows/' + flow);
  const versionCard = page.locator('.flow-version-item').filter({ hasText: 'published' });
  await versionCard.waitFor();
  await page.getByText('Подготовить спецификацию', {exact:true}).first().waitFor();
  await page.getByText('Завершение', {exact:true}).first().waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1000);
  assert((await versionCard.innerText()).includes(version));
  const card = await versionCard.boundingBox();
  const graph = await page.locator('.react-flow').boundingBox();
  assert(card && graph, 'Expected version card and graph on screen');
  const screenshot = await page.screenshot({path: path.join(output, 'flow-editor.png'), animations:'disabled'});
  const receipt = {
    platform, fixture: 'engineering-editor-v1', fixtureSha256, actor:'academy', profile:'prod',
    route: '/#/flows/' + flow, version, status:'published', runStarted:false,
    viewport, deviceScaleFactor:2, geometryUnits:'CSS pixels', versionCard:card, graph,
    locators:{version:'.flow-version-item (published)',graph:'.react-flow'},
    playwright:JSON.parse(await fs.readFile(new URL('../../../node_modules/playwright/package.json',import.meta.url))).version,
    chromium:browser.version(), blockedOrigins:[...externalRequests].sort(),
    sourceSha256:createHash('sha256').update(screenshot).digest('hex'),
  };
  await fs.writeFile(path.join(output, 'capture.json'), JSON.stringify(receipt, null, 2)+'\n');
  console.log('Captured published Flow', flow, version, receipt.sourceSha256);
} finally {
  await browser.close();
}
