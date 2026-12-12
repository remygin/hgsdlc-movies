# HyperFrames и локальное медиа

## Зафиксированное окружение

Реестр npm на 12 декабря 2026 года вернул HyperFrames 0.10.36. Установлена эта версия по lockfile. Исходники и официальные скиллы проверены на теге `v0.10.36`, SHA `e10d4a3f0c79324c1d8a193bce9e3f42e17c9394`. CLI требует Node ≥22.19.0. На рабочем Mac использовались Node 26.6.0, npm 11.18.0, FFmpeg и FFprobe 9.1. Playwright 1.66.0 поставляет Chromium 160.0.8195.19, ревизия 1259. Один браузер обслуживает запись и рендер. Фиксированный Playwright browser path подставляется при наличии файла. [Релиз](https://github.com/heygen-com/hyperframes/releases/tag/v0.10.36) · [Реестр npm](https://www.npmjs.com/package/hyperframes/v/0.10.36) · [Руководство по установке](https://github.com/heygen-com/hyperframes/blob/v0.10.36/docs/quickstart.mdx).

```sh
npm ci --ignore-scripts --no-audit --no-fund
./node_modules/.bin/playwright install chromium
npm run hf -- doctor --json
npm run smoke:check
npm run smoke:preview -- --port 19302
npm run smoke:render
```

В интерактивном терминале preview продолжает работать, для рендера используйте вторую вкладку. Для фонового запуска после `smoke:prepare` используйте `npm run hf -- preview compositions/smoke --background --no-open --port 19302`. Команда выдаёт фактический URL. Остановка этого проекта — `npm run hf -- preview compositions/smoke --stop`. Для офлайн-работы заранее установите зависимости и Chromium. CLI использует его из кэша Playwright. [Документация preview](https://github.com/heygen-com/hyperframes/blob/v0.10.36/skills/hyperframes-cli/references/preview-render.md).

## Контракт кадра и медиадорожек

`index.html` указывает размер, FPS и длительность. Дочерние сцены монтируются по `data-composition-src`, имеют начальное время, продолжительность, тип дорожки и идентификатор. Внутри `<template>` живут HTML, стили и привязанный к времени GSAP timeline. Корневая сцена и каждая дочерняя регистрируют timeline по своему ID. Текст, положение и подсветка зависят от времени seek. `data-track-index` организует дорожки редактора, визуальный порядок задаёт CSS. Для синхронизации измерьте реплики через FFprobe, переведите фактические границы в секунды локальной сцены и проверьте движение на переходах. [Модель композиций](https://github.com/heygen-com/hyperframes/blob/v0.10.36/docs/concepts/compositions.mdx) · [Анимация GSAP](https://github.com/heygen-com/hyperframes/blob/v0.10.36/docs/guides/gsap-animation.mdx).

Для исходной записи интерфейса используйте `<video>` с локальным файлом, `data-media-start` и интервалом показа. Для закадрового звука укажите отдельный `<audio>` с уникальным ID. Движок управляет воспроизведением при seek и микширует аудио при рендере. Громкость, обрезки и фактическую синхронизацию проверяют по декодированному MP4. Субтитры можно размещать в самостоятельной дорожке; технический пример проверяет вшитый русский текст. [Работа с видео](https://github.com/heygen-com/hyperframes/blob/v0.10.36/docs/guides/media.mdx) · [Аудиодорожки](https://github.com/heygen-com/hyperframes/blob/v0.10.36/docs/guides/voice-and-audio.mdx).

`lint` разбирает структуру, `check --json` запускает браузерные проверки. Смотрите поля runtime, layout, contrast, samples и фактическое число проверенных элементов. `snapshot` помогает проверять отдельные кадры. Перед финальным экспортом просмотрите все сцены и одобренный preview. Технический smoke выполняет реальный `render --quality looks`, измеряет кодеки, размер, FPS, число кадров, длительность обеих дорожек и моменты трёх сигналов, декодирует четыре кадра в контактный лист. Скрипт проверки завершается ненулевым кодом при расхождении. [Рендеринг](https://github.com/heygen-com/hyperframes/blob/v0.10.36/docs/guides/rendering.mdx).

## Интеграция и лицензии

Поставлены локальные редакции трёх официальных скиллов. `hyperframes` содержит контракт композиций, GSAP и субтитров, `hyperframes-cli` даёт цикл проверки и редактирования, `hyperframes-registry` описывает виды блоков, каталог и монтаж. В каждый каталог помещена Apache-2.0 лицензия и исходная ссылка на SHA. В официальный registry входят отдельные композиции и встраиваемые фрагменты. Перед использованием конкретного элемента проверяются его исходник, ассеты и права. [Исходники скиллов](https://github.com/heygen-com/hyperframes/tree/v0.10.36/skills) · [Каталог](https://github.com/heygen-com/hyperframes/tree/v0.10.36/registry).

Аудит выявил в исходных точках входа отправку usage events, feedback, запуск загрузчика через npx и команды облачного рендера. Проектная редакция сохраняет технические разделы и включает ограниченный набор читаемых справочников без исполняемых файлов upstream. Локальная команда `npm run hf` запускает бинарник lockfile, отключает telemetry, автообновление и автоматические необязательные установки. Шрифт и GSAP копируются из зафиксированных npm-пакетов при подготовке композиции. Служебные команды публикации и работы с облаком требуют отдельного задания. [Исходный CLI-скилл](https://github.com/heygen-com/hyperframes/blob/v0.10.36/skills/hyperframes-cli/SKILL.md).

| Компонент | Условия, проверенные для среды |
| --- | --- |
| HyperFrames, Playwright | Apache-2.0. Локально устанавливаемые инструменты. |
| AJV 8.20.0 | MIT, используется для валидации контракта эпизода. |
| GSAP 3.14.2 | Версия соответствует версии, указанной в исходниках CLI. Действует стандартная лицензия GSAP, отдельная от Apache-2.0 HyperFrames. Smoke использует локальную копию min.js с оригинальным заголовком. [Условия GSAP](https://gsap.com/standard-license/) |
| Inter через @fontsource/inter 5.3.1 | SIL OFL 1.1. При подготовке smoke лицензия копируется рядом с WOFF2. [Лицензия Inter](https://fontsource.org/fonts/inter) |
| Транзитивные пакеты | В lockfile присутствуют MIT, ISC, BSD-3-Clause, 0BSD, CC0 и LGPL-3.0-or-later для Sharp/libvips. Через npm-манифесты устанавливаются платформенные бинарные зависимости. Полный список пакетов и их заявленных лицензий сохранён в `package-lock.json`. |
| Системный FFmpeg | Homebrew-сборка 9.1 использует GPL и libx264. В репозитории хранятся команды, бинарники остаются на машине. Проверка конкретной сборки — `ffmpeg -L` и `ffmpeg -buildconf`. [Условия сборок FFmpeg](https://ffmpeg.org/legal.html) |

## Медиакоманды

```sh
npm run media -- probe output/smoke.mp4
npm run media -- screen path/to/capture.webm output/capture.mp4
npm run media -- normalize path/to/voice.wav output/voice-normalized.wav
```

`probe` печатает JSON с потоками, кодеками и длительностью. `screen` создаёт отдельную копию H.264, 30 fps и сохраняет аудио при его наличии. `normalize` измеряет интегральную громкость и пик, затем выполняет второй проход `loudnorm` с целями −16 LUFS и −1,5 dBTP и выводит PCM 24 bit / 48 kHz. FFmpeg защищает существующий выходной файл флагом `-n`. Слишком короткий сигнал или тишина не позволяют измерить интегральную громкость. Проверьте слухом нормализованный голос и совпадение его длительности с монтажом.

## Технический результат

`output/smoke.mp4` — 12,00 с, H.264/yuv420p 1280 × 720, 30 fps, 360 кадров; AAC 48 kHz, stereo. `output/smoke-probe.json` содержит метаданные и измеренные начала тестовых тонов 3,82, 5,22 и 6,62 с. Допуск относительно анимации составляет один кадр. В `output/smoke-contact.jpg` декодированы титр, первый и второй шаги подсветки, результат с акцентом и субтитром. Preview подтвердил загрузку четырёх локальных шрифтовых файлов при блокировке внешних HTTP-ресурсов. `check` проверил runtime, 10 моментов layout, 23 измерения контраста и 96 шагов визуальной проверки. В отчёте отсутствуют ошибки и предупреждения. Этот результат относится к технической композиции.
