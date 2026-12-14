import fs from 'node:fs';
import {assert, localFile, readJson} from './files.mjs';
import {digest} from './tutorial.mjs';

// These are prompts for an editor. A named control or a repeated term may be essential.
const normalize = text => text.toLowerCase().replaceAll('ё','е').trim();
const words = text => normalize(text).match(/[\p{L}\p{N}]+/gu) ?? [];
const navigation = /^(?:откр(?:ою|оем|ойте|ываю|ываем)|наж(?:имаю|имаем|мите|мем|му)|клик(?:аю|аем|нем|ните)|пере(?:йдем|йдите|хожу|ходим)|выб(?:еру|ерем|ерите|ираю|ираем)|вв(?:едем|едите|ожу|одим)|встав(?:лю|им|ьте)|укаж(?:ем|ите)|закр(?:ываю|ываем|оем|ойте))$/;
const explanation = /(?:^|\s)(?:чтобы|если|иначе|поэтому|для|потому|нуж\p{L}*|означает|позволит|проверьте|проверим|увидим|появ\p{L}*|создаст|подтвержд\p{L}*|при этом)(?:\s|$)/u;
const outcome = /(?:^|\s)(?:означа\p{L}*|подтвержд\p{L}*|появ\p{L}*|увид\p{L}*|видно|успеш\p{L}*|готов\p{L}*|заверш\p{L}*|сохранен\p{L}*|выполнен\p{L}*|загружен\p{L}*|опубликован\p{L}*|отвечает|статус|результат\p{L}*)(?:\s|$)/u;

function mechanics(text) {
  const tokens=words(text);
  const phrase=tokens.join(' ');
  if (/^(?:дождемся|дождитесь|ждем) (?:подтверждения|ответа)(?: что .+)?$/u.test(phrase))
    return 'Нужна ли отдельная реплика об ожидании? Проверьте, достаточно ли видимого ответа после действия.';
  if (/(?:за кадром|\p{L}+ (?:курсор|указатель)(?:ом)?(?:\s|$))/u.test(phrase))
    return 'Проверьте, нужно ли зрителю услышать движение указателя или монтажное указание.';
  if (/(?:^|\s)(?:я )?открываю (?:папку|терминал|окно)(?:\s|$)/u.test(phrase))
    return 'Понятно ли по кадру, что открывает ведущий? Сохраните важное условие о месте запуска.';
  const commands=tokens.filter(w=>navigation.test(w));
  if (!explanation.test(phrase) && (commands.length>=2 ||
    (commands.length===1 && /^(?:наж|клик)/.test(commands[0]) && tokens.length<=7)))
    return 'Что потеряет зритель без перечисления кликов? Сохраните точное название, если иначе трудно найти действие.';
}

export function speechReport(dir) {
  const {beats}=readJson(localFile(dir,'beats.json'));
  const plan=readJson(localFile(dir,'recording-plan.json'));
  const steps=new Map(plan.steps.map(step=>[step.id,step]));
  // A state check may be a wait between visible steps, with no beat of its own.
  const links=beats.map(b=>b.academy.actions.map(id=>steps.get(id)).filter(Boolean));
  const mapped=new Map(links.flatMap((list,i)=>list.map(step=>[step.id,i])));
  let last;
  for (const step of plan.steps) {
    if (mapped.has(step.id)) last=mapped.get(step.id);
    else if (['saved','reopened','result'].includes(step.expect?.phase))
      links[last??beats.length-1]?.push(step);
  }
  const signals=[];
  let previousOpener;
  for (const [i,b] of beats.entries()) {
    const text=b.narration.trim();
    const linked=links[i];
    const add=(kind,detail,extra={})=>signals.push({id:kind+':'+b.id,beat:b.id,kind,detail,...extra});
    const mechanical=mechanics(text);
    if (mechanical) add('mechanical',mechanical);
    const tokens=words(text);
    if (tokens.some(w=>/^(?:мак[ае]?|mac|macos|windows|linux)$/.test(w)))
      add('platform','Важна ли эта ОС для задачи зрителя? Проверьте, нужна ли оговорка о совместимости.');
    const first=tokens.find(w=>!['я','мы','теперь','далее','затем','сначала'].includes(w));
    if (first && first===previousOpener && navigation.test(first))
      add('repeat','Соседние реплики начинаются с одного действия. Можно ли связать их по результату?',
        {previous:beats[i-1].id});
    previousOpener=first;

    // A phrase can start in a previous beat, or explain a short silent action in the next.
    const nearby=beats.slice(Math.max(0,i-1),i+2).map(s=>s.narration.trim()).join(' ');
    const context=words(nearby).join(' ');
    const results=linked.filter(s=>s.expect?.phase==='result' &&
      !(s.expect.equals && normalize(nearby).includes(normalize(s.expect.equals))));
    if (results.length && !outcome.test(context)) {
      add('result','Проверьте, как зритель узнает об успехе. Назовите или покажите признак завершения.',
        {actions:results.map(s=>s.id)});
    }
    const important=linked.filter(s=>s.extra_reason || s.action==='fill' ||
      ['saved','reopened'].includes(s.expect?.phase));
    if (important.length && !explanation.test(context) && !outcome.test(context)) {
      add('action','Нужна ли подсказка перед вводом, сохранением или дополнительным шагом? Проверьте соседние реплики.',
        {actions:important.map(s=>s.id)});
    }
  }
  // Timings, TTS parameters and phonetics are intentionally outside the editorial subject.
  const inputs=beats.map(b=>[b.id,b.narration,b.visual_intent,b.academy.objective,b.academy.actions]);
  return {subject:digest(['speech-review-v1',inputs,plan.steps,signals]),signals};
}

export function speechTemplate(report) {
  return {subject:report.subject,reviewer:'',notes:Object.fromEntries(report.signals.map(s=>[s.id,'']))};
}

export function verifySpeechReview(dir) {
  const report=speechReport(dir);
  if (!report.signals.length) return;
  const file=localFile(dir,'tutorial/speech-review.json');
  assert(fs.existsSync(file),'I01 Проверьте текст до черновика и заполните tutorial/speech-review.json');
  let review;
  try { review=readJson(file); }
  catch (cause) { throw Error('I01 Не удалось прочитать tutorial/speech-review.json',{cause}); }
  assert(review?.subject===report.subject,'I01 После изменения текста или плана повторите проверку речи');
  assert(typeof review.reviewer==='string' && review.reviewer.trim(),'I01 Укажите редактора речи');
  for (const {id,detail} of report.signals) {
    const note=review.notes?.[id];
    const terms=typeof note==='string' ? words(note) : [];
    assert(new Set(terms).size>=3 && terms.some(w=>/\p{L}/u.test(w)) && note.trim()!==detail &&
      !/^(?:все в порядке|оставить как есть|проверено без замечаний)$/.test(terms.join(' ')),
      'I01 Объясните, зачем оставлена подсказка или что видно в кадре, для '+id);
  }
}
