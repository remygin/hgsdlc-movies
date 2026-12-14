import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {runSession} from '../../recording/playwright/session.mjs';
import {blank,decision,episode,fillBrief,fillScript,get,put,root} from '../helpers/episode.mjs';
import {sampleRoute} from '../helpers/tutorial.mjs';

test('Playwright rehearsal checks real states and never produces a screen take',async t=>{
  const dir=blank(t);
  fillBrief(dir); fillScript(dir);
  const proof=sampleRoute(dir,get(dir,'beats.json'));
  episode(dir,'views');
  decision(dir,'brief');
  const html=fs.readFileSync(path.join(root,'recording/fixtures/controls.html'));
  const server=createServer((req,res)=>{res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(html);});
  await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  const config={rehearse:true,platform:{url:'http://127.0.0.1:'+server.address().port,commit:proof.commit},
    fixture:{verified:true,fixture:proof.fixture,commit:proof.commit}};
  const run=()=>runSession(dir,{config,server});
  await run();
  const {at,...actual}=get(dir,'tutorial/replay.json');
  assert.ok(Date.parse(at)); assert.deepEqual(actual,proof);
  const plan=get(dir,'recording-plan.json');
  plan.steps[0].expect.equals='Другой старт';
  put(dir,'recording-plan.json',plan);
  await assert.rejects(run(),/P01/);
  assert.equal(get(dir,'tutorial/replay.json').ok,false);
  const {summary}=get(dir,'metrics.json').attempts;
  assert.equal(summary.rehearsals,2);
  assert.equal(summary.failed,1);
  assert.equal(summary.capture_attempts,0);
  assert.deepEqual(fs.readdirSync(path.join(dir,'recordings')),[]);
});
