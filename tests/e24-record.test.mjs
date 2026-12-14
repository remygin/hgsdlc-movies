import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { countRecords, inspectDirectList, isDirectPlan, saveCopyConfirmation } from '../recording/playwright/e24.mjs';

const cwd = new URL('../',import.meta.url);

test('the isolated CLI route fails closed before touching a stand or opening Chrome', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'academy-test-'));
  t.after(() => fs.rmSync(dir,{recursive:true,force:true}));
  fs.writeFileSync(path.join(dir,'recording-plan.json'), JSON.stringify({fixture:{id:'e24-clean-cli',version:1}}));
  for (const [label, auth, reason] of [['../another','','E24_PROFILE'],['test','forbidden','две чистые сессии']]) {
    const child = spawnSync(process.execPath,['recording/playwright/record.mjs',dir],{
      cwd,encoding:'utf8',env:{...process.env,E24_PROFILE:label,ACADEMY_AUTH_STATE:auth}
    });
    assert.equal(child.status,1);
    assert.ok(child.stderr.includes(reason),child.stderr);
    assert.deepEqual(fs.readdirSync(dir),['recording-plan.json']);
  }
});

test('one or two private logins must fall between the segments of the exact approved plan', () => {
  const child = spawnSync('python3',['-B','tests/e24_cases.py'],{cwd,encoding:'utf8'});
  assert.equal(child.status,0,child.stderr);
});

test('a matching step count alone never selects the E24 route', () => {
  const pin = {commit:'5cd4e4b71352e9130b787f0d4223e5751fa189e1',version:'2.4.0'};
  for (const size of [39,70]) {
    const plan = {steps:Array.from({length:size}, (_,i) => ({id:'action-'+i}))};
    assert.throws(() => isDirectPlan(plan,pin,pin.commit), /план E24/);
    assert.throws(() => isDirectPlan(plan,pin,'0'.repeat(40)), /сборка E24/);
    assert.throws(() => isDirectPlan(plan,{...pin,version:'2.5.0'},pin.commit), /сборка E24/);
  }
});

test('the direct route checks the empty search before and after the filter change', async () => {
  const list = (selected,agent,search,cards) => inspectDirectList({
    getByPlaceholder: (name,options) => {
      assert.equal(name,'Поиск сценариев');
      assert.deepEqual(options,{exact:true});
      return {inputValue:async () => search};
    },
    locator: css => {
      assert.equal(css,'.resource-card.status-published');
      return {count:async () => cards};
    }
  },{
    filter: ({hasText}) => {
      assert.equal(hasText,selected ? 'claude' : 'qwen');
      return {waitFor:async options => assert.equal(options.state,'visible')};
    },
    innerText:async () => agent
  },selected);
  assert.deepEqual(await list(false,'qwen','',0),{initialFilter:'qwen'});
  assert.deepEqual(await list(true,'claude','',1),{search:'',cards:1});
  for (const args of [[false,'qwen','text',0],[false,'qwen','',1],[false,'codex','',0],
    [true,'claude','text',1],[true,'claude','',0],[true,'claude','',2],[true,'qwen','',1]]) {
    await assert.rejects(list(...args),/фильтр/);
  }
});

test('capture the confirmation before switching to the blank editor', async () => {
  for (const id of ['version-copied','recheck-copied']) {
    const calls = [];
    const item = {isVisible:async () => !calls.includes('paste')};
    await saveCopyConfirmation(id,item,async name => calls.push(name),async () => calls.push('paste'));
    assert.deepEqual(calls,[id+'.png','paste']);
  }
});

test('a disappearing confirmation blocks the editor step', async () => {
  let visible = true;
  await assert.rejects(saveCopyConfirmation('version-copied',{isVisible:async () => visible},
    async () => {visible=false;},async () => assert.fail('Unexpected editor')), /исчезло/);
});

test('record count is scoped to the requested flow ID', () => {
  const flow = 'meetingroom-booking';
  const items = [{flow_id:flow+'-copy'},{flow_id:flow},{flow_id:'unrelated'}];
  assert.deepEqual(countRecords(items),{records:1,records_scope:{search:flow,flow_id:flow}});
  assert.equal(countRecords([]).records,0);
});
