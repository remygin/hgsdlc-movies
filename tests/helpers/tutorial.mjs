import {episode,get,put} from './episode.mjs';
import fs from 'node:fs';
import {hashFile} from '../../tools/episode/files.mjs';
import {digest,initTutorial} from '../../tools/episode/tutorial.mjs';
import path from 'node:path';

export function prepareSpeech(dir) {
  episode(dir,'speech','--prepare');
  const file='tutorial/speech-review.json';
  if (!fs.existsSync(path.join(dir,file))) return;
  const review=get(dir,file);
  review.reviewer='Тестовый редактор';
  for (const id of Object.keys(review.notes)) review.notes[id]='В одноразовой фикстуре контрольный титр поясняет итог действия';
  put(dir,file,review);
}

export function answerAudit(dir,stage) {
  const file='tutorial/'+stage+'-audit.json';
  const audit=get(dir,file);
  audit.maker='Исполнитель фикстуры';
  audit.reviewer='Рецензент фикстуры';
  for (const t of audit.transitions) Object.assign(t,{
    attempt:'Тестовое нажатие кнопки',observed:'В фикстуре изменился статус',evidence:'Тестовый элемент output',status:'pass'
  });
  put(dir,file,audit);
  return audit;
}

export function sampleRoute(dir,doc) {
  initTutorial(dir);
  put(dir,'tutorial/brief.json',{guide:'`controls.html`',path:'Нажать кнопку и проверить статус',risk:'Одинаковый экран до и после',outcome:'confirmed'});
  const plan=get(dir,'recording-plan.json');
  plan.steps=[
    {id:'initial',action:'wait',target:{css:'output'},expect:{phase:'start',read:'text',equals:'Готово к записи'}},
    {id:'confirm',action:'click',target:{css:'button'},guide:'Проверка записи'},
    {id:'result',action:'wait',target:{css:'output'},expect:{phase:'result',read:'text',equals:'Шаг выполнен',outcome:'confirmed',claim:'sample'}}
  ];
  put(dir,'recording-plan.json',plan);
  const commit=get(dir,'platform-lock.json').commit;
  const actions=plan.steps.map(s=>s.id);
  Object.assign(doc.beats[0].academy,{claims:['sample'],actions});
  put(dir,'beats.json',doc);
  put(dir,'sources.json',{claims:[{id:'sample',kind:'demo',statement:'В фикстуре изменился статус',
    evidence:[{source:'Локальная фикстура',locator:'output',revision:commit}]}]});
  return {ok:true,actions,commit,fixture:plan.fixture,plan_sha256:hashFile(path.join(dir,'recording-plan.json')),
    observations:plan.steps.filter(s=>s.expect).map(s=>({id:s.id,sha256:digest(s.expect.equals)}))};
}
