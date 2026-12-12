import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync,spawnSync } from 'node:child_process';
import { root,temp,write } from './helpers/episode.mjs';

test('public review checks staged bytes including forced paths, not unstaged replacements',t=>{
  const dir=temp(t);
  const git=(...args)=>execFileSync('git',args,{cwd:dir,stdio:'pipe'});
  const check=()=>spawnSync(process.execPath,[path.join(root,'tools/public/check.mjs'),'staged'],{cwd:dir,encoding:'utf8'});
  git('init','-q');
  fs.copyFileSync(path.join(root,'.gitignore'),path.join(dir,'.gitignore'));
  write(dir,'example.json',JSON.stringify({cookies:[],origins:[]}));git('add','example.json');
  write(dir,'example.json','{}');const result=check();assert.notEqual(result.status,0);assert.match(result.stderr,/storageState/);
  git('add','example.json');assert.equal(check().status,0);
  fs.mkdirSync(path.join(dir,'episodes/EP-501-test/style-studies'),{recursive:true});
  write(dir,'episodes/EP-501-test/style-studies/draft.html','synthetic-test');
  git('add','-f','episodes/EP-501-test/style-studies/draft.html');assert.notEqual(check().status,0);
});
test('credential findings report filenames only',t=>{
  const dir=temp(t);execFileSync('git',['init','-q'],{cwd:dir});
  const sample='ghp_'+'a'.repeat(38);
  write(dir,'sample.txt',sample);execFileSync('git',['add','sample.txt'],{cwd:dir});
  const check=spawnSync(process.execPath,[path.join(root,'tools/public/check.mjs')],{cwd:dir,encoding:'utf8'});
  assert.equal(check.status,1);assert.match(check.stderr,/sample.txt/);assert.ok(!(check.stdout+check.stderr).includes(sample));
});
