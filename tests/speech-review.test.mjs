import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {blank,get,put} from './helpers/episode.mjs';
import {speechReport,speechTemplate,verifySpeechReview} from '../tools/episode/speech-review.mjs';

function fixture(t,lines,steps=[]) {
  const dir=blank(t);
  const doc=get(dir,'beats.json');
  const template=doc.beats[0];
  doc.beats=lines.map((narration,i)=>({...template,id:'b'+i,narration,
    academy:{...template.academy,actions:i===0 ? steps.map(s=>s.id) : []}}));
  put(dir,'beats.json',doc);
  put(dir,'recording-plan.json',{...get(dir,'recording-plan.json'),steps});
  return dir;
}
const signals=dir=>speechReport(dir).signals.map(s=>s.id);
const fill={id:'branch',action:'fill',target:{role:'textbox',name:'Ветка'},value:'fixture-value'};
const result={id:'done',action:'wait',target:{css:'#state'},
  expect:{phase:'result',read:'text',equals:'Шаг выполнен',claim:'verify',outcome:'check'}};

test('I01 находит механическое описание и соседние повторы во всём сценарии', t=>{
  const dir=fixture(t,[
    'Установим программу на учебном Маке.',
    'Я открываю терминал в этой папке.',
    'Теперь откроем меню.',
    'Откроем настройки.',
    'Нажмём «Сохранить».',
    'Дождёмся подтверждения, что настройки сохранены.',
    'Навожу указатель на поле.',
    'Выберем папку и нажмём «Далее».'
  ]);
  assert.deepEqual(signals(dir),['platform:b0','mechanical:b1','repeat:b3','mechanical:b4',
    'mechanical:b5','mechanical:b6','mechanical:b7']);
});

test('I01 сохраняет подсказки с пояснением и учитывает соседние реплики',t=>{
  for (const lines of [
    ['Нажмём «Сохранить» и дождёмся подтверждения.'],
    ['Введём ключ.','Он нужен для подключения. Шаг выполнен.'],
    ['','Статус UP означает, что приложение отвечает.']
  ]) {
    const dir=fixture(t,lines,[fill,result]);
    assert.deepEqual(signals(dir),[]);
    verifySpeechReview(dir);
    assert.equal(fs.existsSync(path.join(dir,'tutorial/speech-review.json')),false);
  }
});

test('I01 указывает действия, которые требуют объяснения, без вывода значений полей',t=>{
  const dir=fixture(t,['Введём ключ.'],[fill,result]);
  const report=speechReport(dir);
  assert.deepEqual(report.signals.map(s=>[s.id,s.actions]),[['result:b0',['done']],['action:b0',['branch']]]);
  assert.ok(!JSON.stringify(report).includes(fill.value));
  assert.deepEqual(signals(fixture(t,[''],[fill])),['action:b0']);
  assert.deepEqual(signals(fixture(t,['Проверяем монтаж.'],[result])),['result:b0']);
});

test('I01 проверяет и результат без отдельного кадра, и длинную фразу при вводе',t=>{
  const dir=fixture(t,['Теперь введём в поле название ветки.'],[fill,result]);
  const doc=get(dir,'beats.json');
  doc.beats[0].academy.actions=['branch'];
  put(dir,'beats.json',doc);
  assert.deepEqual(signals(dir).filter(id=>!id.startsWith('mechanical')),['result:b0','action:b0']);
});

test('I01 требует заполнить каждую причину и пересматривать изменения канона или действий',t=>{
  const dir=fixture(t,['Нажмём «Далее».'],[result]);
  const target='tutorial/speech-review.json';
  const original=get(dir,'beats.json');
  const report=speechReport(dir);
  assert.match(report.subject,/^[a-f0-9]{64}$/);
  const review=speechTemplate(report);
  assert.deepEqual(review,{subject:report.subject,reviewer:'',notes:{'mechanical:b0':'','result:b0':''}});
  assert.throws(()=>verifySpeechReview(dir),/I01/);
  assert.deepEqual(get(dir,'beats.json'),original);
  fs.mkdirSync(path.join(dir,'tutorial'),{recursive:true});
  fs.writeFileSync(path.join(dir,target),'{');
  assert.throws(()=>verifySpeechReview(dir),/I01/);
  put(dir,target,review);
  assert.throws(()=>verifySpeechReview(dir),/I01/);
  review.reviewer='Редактор';
  review.notes['mechanical:b0']='На экране две похожие кнопки';
  for (const note of ['ok','Всё в порядке.',report.signals.find(s=>s.kind==='result').detail]) {
    review.notes['result:b0']=note;
    put(dir,target,review);
    assert.throws(()=>verifySpeechReview(dir),/I01.*result:b0/);
  }
  review.notes['result:b0']='Текст результата читается на экране';
  put(dir,target,review);
  verifySpeechReview(dir);
  const doc=get(dir,'beats.json');
  doc.beats[0].duration=12;
  put(dir,'beats.json',doc);
  verifySpeechReview(dir);
  doc.beats[0].narration='Нажмём «Продолжить».';
  put(dir,'beats.json',doc);
  assert.throws(()=>verifySpeechReview(dir),/I01/);
  put(dir,'beats.json',original);
  const plan=get(dir,'recording-plan.json');
  plan.steps[0].expect.equals='Настройки сохранены';
  put(dir,'recording-plan.json',plan);
  assert.throws(()=>verifySpeechReview(dir),/I01/);
});
