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

test('public preview requires an LFS pointer and three reports for the same Git version',t=>{
  const dir=temp(t);
  const git=(...args)=>execFileSync('git',args,{cwd:dir,stdio:'pipe'}).toString();
  const check=(scope='staged')=>spawnSync(process.execPath,[path.join(root,'tools/public/check.mjs'),scope],{cwd:dir,encoding:'utf8'});
  git('init','-q');
  fs.copyFileSync(path.join(root,'.gitignore'),path.join(dir,'.gitignore'));
  const folder='reviews/E02/';
  fs.mkdirSync(path.join(dir,folder),{recursive:true});
  const video=folder+'preview.mp4';
  const sha='a'.repeat(64);
  const pointer='version https://git-lfs.github.com/spec/v1\noid sha256:'+sha+'\nsize 1234\n';
  write(dir,video,'raw preview');
  write(dir,folder+'draft.md','private draft');
  write(dir,folder+'take.mp4',pointer);
  git('add','reviews');
  assert.equal(git('ls-files').trim(),video);
  assert.match(check().stderr,/Git LFS/);
  write(dir,video,pointer);
  git('add',video);
  assert.match(check().stderr,/SHA-256/);
  for (const name of ['production-report','product-capture-quality-report','creative-review']) {
    write(dir,folder+name+'.md','SHA-256 MP4 — `'+sha+'`\n');
  }
  git('add','reviews');
  assert.equal(check().status,0);
  git('-c','user.name=Test','-c','user.email=test@example.com','commit','-qm','Review');
  write(dir,video,pointer.replace(sha,'b'.repeat(64)));
  git('add',video);
  write(dir,video,pointer);
  assert.match(check().stderr,/SHA-256/);
  assert.equal(check('HEAD').status,0);
  git('add',video);
  git('add','-f',folder+'take.mp4');
  assert.match(check().stderr,/take\.mp4/);
  fs.copyFileSync(path.join(root,'.gitattributes'),path.join(dir,'.gitattributes'));
  assert.match(git('check-attr','filter','--',video),/filter: lfs/);
  assert.match(git('check-attr','filter','--','episodes/EP-002-e02/previews/preview.mp4'),/unspecified/);
});
