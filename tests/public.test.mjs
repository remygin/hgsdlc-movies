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

function reviewRepo(t) {
  const dir=temp(t);
  const git=(...args)=>execFileSync('git',args,{cwd:dir,stdio:'pipe'}).toString();
  const check=(scope='staged')=>spawnSync(process.execPath,[path.join(root,'tools/public/check.mjs'),scope],{cwd:dir,encoding:'utf8'});
  git('init','-q');
  for (const name of ['.gitignore','.gitattributes']) {
    const source=path.join(root,name);
    if (fs.existsSync(source)) fs.copyFileSync(source,path.join(dir,name));
  }
  fs.mkdirSync(path.join(dir,'reviews/E02'),{recursive:true});
  return {dir,git,check};
}

test('public reports agree on one local MP4 hash without needing any video in Git or on disk',t=>{
  const {dir,git,check}=reviewRepo(t);
  const folder='reviews/E02/';
  const sha='a'.repeat(64);
  const report='SHA-256 MP4 `'+sha+'`\n';
  for (const name of ['production-report','product-capture-quality-report','creative-review']) {
    write(dir,folder+name+'.md',report);
  }
  write(dir,folder+'draft.md','private draft');
  git('add','reviews');
  assert.equal(git('ls-files').trim().split('\n').length,3);
  assert.equal(check().status,0);
  git('-c','user.name=Test','-c','user.email=test@example.com','commit','-qm','Review');
  const file=folder+'production-report.md';
  for (const [body,error] of [
    [report.replace(sha,'b'.repeat(64)),/SHA-256/],
    [report+report,/SHA-256/],
    ['No digest',/SHA-256/],
    [report+'[Смотреть](preview.mp4)',/видео/],
    [report+'/Users/test/recordings',/локальный путь/],
  ]) {
    write(dir,file,body);
    git('add',file);
    write(dir,file,report);
    assert.match(check().stderr,error);
  }
  assert.equal(check('HEAD').status,0);
  git('add',file);
  git('add','-f',folder+'draft.md');
  assert.match(check().stderr,/draft\.md/);
});

test('forced media and LFS pointers are rejected even outside reviews',t=>{
  const {dir,git,check}=reviewRepo(t);
  const video='reviews/E02/preview.mp4';
  const pointer='version https://git-lfs.github.com/spec/v1\noid sha256:'+'a'.repeat(64)+'\nsize 1234\n';
  const media=[video,'preview.mp4','max.wav','take.webm','voice.m4a','voice.flac','contact.jpg','cover.png','screen.avif','rc.mkv'];
  for (const name of media) write(dir,name,name===video?pointer:'media');
  assert.deepEqual(git('check-ignore','--',...media).trim().split('\n'),media);
  assert.match(git('check-attr','filter','--',video),/unspecified/);
  write(dir,'renamed.txt',pointer);
  write(dir,'RC.MP4','media');
  git('add','-f',...media,'renamed.txt','RC.MP4');
  const result=check();
  assert.equal(result.status,1);
  for (const name of [...media,'RC.MP4','renamed.txt']) assert.ok(result.stderr.includes('"'+name+'"'),result.stderr);
  assert.match(result.stderr,/указатель Git LFS/);
  git('-c','user.name=Test','-c','user.email=test@example.com','commit','-qm','Fixture');
  assert.equal(check('HEAD').status,1);
});
