"""Generate offline review, per-direction reports, checksums and a self-contained review archive."""
from pathlib import Path
import json,shutil,hashlib,zipfile,sys
from html import escape
D=Path(__file__).resolve().parent
O=D.parents[1]/'output/phase62'
M=O/'review'
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def load(p):return json.loads(p.read_text())
scores=load(D/'scores.json')
labels=['Арт-дирекция','Движение','Оригинальность','Ясность','Интерфейс','Монтаж']
weights=[25,25,15,15,10,10]
titles={'hero':'Личный пример','context':'Контекст агента','product':'Два запуска'}
styles={
'E-hero':'Петля раскрывается в путь от агента к инженеру. Её изгиб превращается в знак принятия.',
'F-hero':'Диагональная полоса забирает из чата одно слово и проводит его между исполнителями.',
'G-hero':'Редактор выезжает из-под личного примера. Камера переходит от AI Executor к Human Approval Gate.',
'E-context':'Каждый вход добавляет виток. Когда камера меняет ось, у пучка появляется контур документа.',
'F-context':'Набор задачи уступает место оттиску правила. На выходе по буквам собирается ожидаемый результат.',
'G-context':'Под узлом собираются пластины задачи, инструкции, правила и кода. Затем они поворачиваются в плоскость файла.',
'E-product':'От версии расходятся две петли. Под первой меняется номер попытки и появляется ответ.',
'F-product':'Два запуска делят печатный лист. Первая колонка расширяется и прокручивает номер попытки.',
'G-product':'Строка версии поднимается из редактора. После перехода к учебной модели первая попытка переворачивается на месте.'}
data=dict(rows={},cues={s:load(O/f'assets/{s}.json') for s in titles})
totals={}
for name,style in styles.items():
    pairs=scores[name]
    assert len(pairs)==6 and all((v is None and i==4 and name[0]!='G' and 'product' not in name) or (type(v)==int and 0<=v<=weights[i]) for i,(v,t) in enumerate(pairs))
    total=sum(v or 0 for v,t in pairs)
    ui=pairs[4][0]
    totals[name]=str(total-(ui or 0))+'/90'+(' · UI '+str(ui)+'/10' if ui is not None else '')
    display=str(total)+('/90' if ui is None else '/100')
    rows=''.join(f'<div><strong>{l}　{str(v)+"/"+str(w) if v is not None else "без UI"}</strong><p>{escape(t)}</p></div>' for l,w,(v,t) in zip(labels,weights,pairs))
    data['rows'][name]=f'<p>{style}</p><details><summary>Рецензия　{totals[name]}</summary>{rows}</details><small>Итого {display}　 /　 <a href="{name}.json">Параметры</a></small>'
(M/'review.html').write_text((D/'review.html').read_text().replace('/*DATA*/null',json.dumps(data,ensure_ascii=False).replace('</','<\\/')))
for sub in ['baseline','rough']:(M/sub).mkdir(exist_ok=True)
for k in 'abcd':shutil.copyfile(O.parent/f'style-bake-off/concept-{k}.mp4',M/f'baseline/{k}.mp4')
for n in styles:shutil.copyfile(O/f'rough/{n}.mp4',M/f'rough/{n}.mp4')
if '--page' in sys.argv:sys.exit(0)
comparison=['# Сравнение по задаче зрителя','','Сначала сравните три решения одной сцены. У Hero и Context в E и F нет редактора. Для всех вариантов показана сумма пяти общих критериев из 90. Там, где есть интерфейс, его оценка дана отдельно. Суммы не измеряют усвоение материала.','','| Сцена | E | F | G |','|---|---|---|---|']
for s,title in titles.items():
    comparison.append('| '+title+' | '+' | '.join(totals[k+'-'+s] for k in 'EFG')+' |')
comparison+=['','## Что проверить при просмотре','','- В Hero проследите один пример. В E движение идёт по изгибу, в F переносится само слово. В G можно прочитать роли прямо в вынесенных узлах.','- В Context отделите файл с правилом от ожидаемого файла с примерами. В E это разные формы одного предмета. В F помогают две краски, в G — пространственное расположение.','- В Product проверьте, где находится published. Общий экран даёт G, в E и F видна только строка. Затем закройте правую или нижнюю историю. Номер попытки и ответ должны остаться в первой.','','[E](concept-e/creative-review.md) · [F](concept-f/creative-review.md) · [G](concept-g/creative-review.md) · [Черновики](rough-review.md) · [Плеер](../../output/phase62/review/review.html)']
(D/'comparison.md').write_text('\n'.join(comparison)+'\n')
for k in 'EFG':
    P=D/('concept-'+k.lower())
    report=[f'# {k} · Художественная рецензия','','Независимая оценка по [рубрике](../creative-quality-rubric.md). Сопоставлены 16 срезов каждой сцены, серии соседних кадров и график изменения яркости с [первой редакцией](../rough-review.md). Непрерывный человеческий просмотр со звуком не проводился.']
    qa=[f'# {k} · Проверка MP4','','Декодирование FFmpeg с остановкой при ошибке. Проверены 480 кадров в каждом MP4 и совпадение полезных данных AAC с общим мастер-файлом каждой сцены. Проверка 15 отметок в прямом, обратном и перемешанном порядке выполняется на нативном проигрывателе HyperFrames. Допуск из A–D — не более 64 пикселей с разницей выше 2/255, максимум 40/255 на канал, геометрия идентична.']
    for s,title in titles.items():
        name=f'{k}-{s}'
        info=load(M/(name+'.json'));seek=load(O/f'qa/seek-{name}.json')
        assert info['sha256']==sha(M/(name+'.mp4'))
        assert seek['source']==info['script_sha256']==sha(P/f'composition/{s}/index.html')
        assert not seek['errors'] and len(seek['frames'])==45
        report+=['',f'## {title} · {totals[name]}','',styles[name],'',f'![{name}](../../../output/phase62/review/{name}-key.jpg)','','| Критерий | Баллы | Наблюдение |','|---|---:|---|']
        for l,w,(v,t) in zip(labels,weights,scores[name]):report.append(f'| {l} | {str(v)+"/"+str(w) if v is not None else "—"} | {t} |')
        warnings=', '.join(f'{code} ({time} с)' if time!=None else f'{code} (0 с)' for code,time,msg in info['warnings']) or 'нет'
        qa+=['',f'## {title}','',f'[Ролик](../../../output/phase62/review/{name}.mp4) · [Контактный лист](../../../output/phase62/review/{name}.jpg) · [FFprobe и предупреждения](../../../output/phase62/review/{name}.json) · [Перемотка](../../../output/phase62/qa/seek-{name}.json)','',f'1920 × 1080, 30 fps, 16,000 с, H.264, AAC mono 48 кГц. {info["lufs"]} LUFS, {info["dbtp"]} dBTP. Самая низкая дисперсия яркости по стандартному отклонению {info["min_stddev"]} на {info["min_at"]} с. Контрольная миниатюра 96 × 54. Максимум пикселей выше допуска 2/255 при возврате на кадр — {max(x["above"] for x in seek["frames"])}.','',f'Предупреждения HyperFrames — {warnings}.','',f'SHA-256 `{info["sha256"]}`']
    qa+=['','В полноэкранном Canvas возможен выход фона и ленты за край. Проверка DOM не читает текст внутри Canvas. В G редактор на первом кадре нарисован фоном элемента, при выезде поворот совмещён со смещением. См. также [проверку кадра и ограничения](../final-report.md).']
    (P/'qa.md').write_text('\n'.join(qa).replace('Самая низкая дисперсия яркости по стандартному отклонению','Минимальное стандартное отклонение яркости')+'\n')
    (P/'creative-review.md').write_text('\n'.join(report)+'\n')
for s in titles:assert len({load(M/(k+'-'+s+'.json'))['audio_sha256'] for k in 'EFG'})==1
shutil.copyfile(D/'scores.json',M/'scores.json')
(M/'README.txt').write_text('Распакуйте папку целиком и откройте review.html в браузере. Интернет не нужен. В корне девять повторных рендеров. В rough лежат первые монтажи, в baseline — прежние A–D. Решение можно сохранить отдельным текстовым файлом.\n')
if '--archive' in sys.argv:
    files=[f for f in M.rglob('*') if f.is_file() and not f.name.startswith('.') and f.name!='SHA256SUMS.txt']
    assert len([p for p in files if p.suffix=='.mp4'])==22
    checks=M/'SHA256SUMS.txt'
    checks.write_text(''.join(f'{sha(f)}  {f.relative_to(M)}\n' for f in sorted(files)))
    out=O/'HGSDLC-6.2-review.zip'
    with zipfile.ZipFile(out,'w',compression=zipfile.ZIP_STORED) as z:
        for f in files+[checks]:z.write(f,'HGSDLC-6.2/'+str(f.relative_to(M)))
    with zipfile.ZipFile(out) as z:
        assert z.testzip() is None
        for line in checks.read_text().splitlines():
            digest,f=line.split('  ',1)
            assert hashlib.sha256(z.read('HGSDLC-6.2/'+f)).hexdigest()==digest
    print(out,out.stat().st_size,sha(out))
