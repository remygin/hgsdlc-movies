import test from 'node:test';
import assert from 'node:assert/strict';
import childProcess from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {draftVoice, verifyDraftVoice} from '../voiceover/draft.mjs';
import {audioDuration} from '../voiceover/integrity.mjs';
import {get, put, temp} from './helpers/episode.mjs';

// Keep the unit suite independent of macOS speech services. The film integration uses real say.
function fixture(t, voices=['Milena'], silent=[]) {
  const dir = temp(t);
  const work = () => fs.mkdtempSync(path.join(dir,'.draft-'));
  const doc = {project:{aspect:'16:9'},beats:[
    {id:'one',narration:'Установим Human Guided SDLC. Подключим AI-агента.'},
    {id:'hold',narration:''},
    {id:'two',narration:'Проверим MCP.'}
  ]};
  const calls = [];
  const run = childProcess.execFileSync;
  t.mock.method(childProcess,'execFileSync',(cmd,args,opts)=>{
    if (cmd !== '/usr/bin/say') {
      assert.equal(cmd,'ffmpeg');
      return run(cmd,args,opts);
    }
    if (args[1] === '?') return 'Alex en_US # hello\n' + voices.map(v => v+'  ru_RU # Тест').join('\n');
    const voice = args[1];
    calls.push({voice,text:opts.input});
    const source = silent.includes(voice) ? 'anullsrc' : 'sine=frequency=310';
    run('ffmpeg',['-v','error','-f','lavfi','-i',source,'-t',opts.input.includes('хью́ман') ? '0.5' : '0.2',args.at(-1)]);
  });
  return {dir,work,doc,calls};
}

test('draft speech follows the canon, measures each cue and reuses unchanged takes',t=>{
  const {dir,work,doc,calls} = fixture(t,['Голос','Milena']);
  const base = work();
  const first = draftVoice(dir,base,doc);
  assert.deepEqual(verifyDraftVoice(base,doc),first);
  assert.equal(first.fallback,false);
  assert.equal(first.generated,2);
  assert.deepEqual(calls.map(c=>c.voice),['Milena','Milena','Milena']);
  assert.match(calls[0].text,/хью́ман га́йдид эс-ди-эл-си/);
  assert.match(calls[1].text,/эй-ай-агента/);
  assert.match(calls[2].text,/эм-си-пи/);
  const [a,b] = first.takes;
  assert.equal(a.captions.map(c=>c.text).join(' '),doc.beats[0].narration);
  assert.equal(a.captions[1].start,a.captions[0].end);
  assert.ok(a.captions[1].start > a.duration/2);
  assert.equal(a.captions[1].end,audioDuration(path.join(base,a.path)));
  assert.equal(b.beatId,'two');
  doc.beats[2].narration='Теперь проверим API.';
  assert.throws(()=>verifyDraftVoice(base,doc),/реплика/);
  const second = draftVoice(dir,work(),doc);
  assert.equal(second.reused,1);
  assert.equal(second.generated,1);
  assert.equal(second.takes[0].sha256,a.sha256);
  assert.equal(calls.length,4);
  assert.match(calls.at(-1).text,/эй-пи-ай/);
  assert.ok(!fs.existsSync(path.join(dir,'audio')));
  const cache = path.join(dir,'draft/cache',a.cacheKey,'voice.wav');
  fs.appendFileSync(cache,'X');
  assert.throws(()=>draftVoice(dir,work(),doc),/Повреждён/);
});

test('agent names use the local pronunciation while preserving product and filter spelling',t=>{
  const {dir,work,doc,calls} = fixture(t);
  const narration = 'Qwen и GigaCode. Выберите gigacode. OpenCode и opencode.';
  doc.beats = [{id:'agent', narration}];
  const read = draftVoice(dir,work(),doc);
  assert.equal(calls.map(x=>x.text).join(' '),'Квэ́н и ГигаКо́д. Выберите ГигаКо́д. О́пен Ко́д и О́пен Ко́д.');
  assert.equal(read.takes[0].captions.map(c=>c.text).join(' '),narration);
});

test('local reading keeps quoted UI labels intact in captions and isolates the pace in the cache',t=>{
  const {dir,work,doc,calls} = fixture(t);
  doc.beats = [{id:'ui', narration:'Откройте «Настройки Git». Выберите claude.'}];
  const base = work();
  const first = draftVoice(dir,base,doc);
  assert.equal(first.rate,150);
  assert.deepEqual(calls.map(x=>x.text), ['Откройте Настройки Гит.', 'Выберите Клод.']);
  assert.equal(first.takes[0].captions.map(c=>c.text).join(' '),doc.beats[0].narration);
  doc.project.draft_rate = 181;
  assert.throws(()=>verifyDraftVoice(base,doc));
  const faster = draftVoice(dir,work(),doc);
  assert.equal(faster.rate,181);
  assert.notEqual(faster.takes[0].cacheKey,first.takes[0].cacheKey);
  assert.equal(faster.reused,0);
  assert.equal(draftVoice(dir,work(),doc).reused,1);
  doc.project.draft_rate = -1;
  assert.throws(()=>draftVoice(dir,work(),doc),/темп/);
});

test('draft GitVerse walkthrough keeps technical names visible and phonetics in speech only',t=>{
  const {dir,work,doc,calls}=fixture(t);
  const narration='GitVerse, master и main. OpenSpec и qwen. Bash, Gradle, Java и Node.js с npm.';
  doc.beats=[{id:'one',narration}];
  const manifest=draftVoice(dir,work(),doc);
  assert.deepEqual(calls.map(c=>c.text),[
    'Гитвёрс, ма́стер и мэйн.', 'О́пен Спэ́к и Квэ́н.',
    'бэш, Грэйдл, Джа́ва и Ноуд джей эс с эн пи эм.'
  ]);
  assert.equal(manifest.takes[0].captions.map(c=>c.text).join(' '),narration);
});

test('a silent primary voice triggers only a local Russian fallback and reports it',t=>{
  const {dir,work,doc,calls}=fixture(t,['Milena','Другой голос'],['Milena']);
  const warning=t.mock.method(console,'error',()=>{});
  const base=work();
  const manifest=draftVoice(dir,base,doc);
  assert.deepEqual(verifyDraftVoice(base,doc),manifest);
  assert.equal(manifest.voice,'Другой голос');
  assert.equal(manifest.fallback,true);
  assert.match(warning.mock.calls[0].arguments[0],/Другой голос/);
  assert.deepEqual(calls.map(c=>c.voice),['Milena','Другой голос','Другой голос','Другой голос']);
});

test('no local Russian voice fails closed',t=>{
  const {dir,work,doc,calls}=fixture(t,[]);
  assert.throws(()=>draftVoice(dir,work(),doc),/русский голос/);
  assert.deepEqual(calls,[]);
});

test('draft rejects detached cues, substituted bytes, incomplete narration and unsafe paths',t=>{
  const {dir,work,doc}=fixture(t);
  const base=work();
  const m=draftVoice(dir,base,doc);
  for (const edit of [
    x=>x.takes.pop(),
    x=>x.takes[0].path='../audio/production.wav',
    x=>x.takes[0].captions[0].text='Подмена',
    x=>x.takes[0].duration++,
    x=>x.takes[0].spoken[0]='Другая строка',
    x=>x.provider='elevenlabs'
  ]) {
    const data=get(base,'audio/manifest.json');
    edit(data);
    put(base,'audio/manifest.json',data);
    assert.throws(()=>verifyDraftVoice(base,doc));
    put(base,'audio/manifest.json',m);
  }
  fs.appendFileSync(path.join(base,m.takes[0].path),'X');
  assert.throws(()=>verifyDraftVoice(base,doc),/Повреждён/);
  const other=temp(t);
  fs.symlinkSync(base,path.join(other,'draft'),'dir');
  assert.throws(()=>draftVoice(other,work(),doc),/ссылка/);
  doc.beats[0].narration='[[slnc 1000]]';
  assert.throws(()=>draftVoice(dir,work(),doc),/say/);
});
