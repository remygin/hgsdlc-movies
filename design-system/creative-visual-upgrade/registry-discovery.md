# Что пригодилось из Registry

Lockfile фиксирует HyperFrames 0.10.36, GSAP 3.14.2 и Inter 5.3.1. [Исходники Registry на SHA проекта](https://github.com/heygen-com/hyperframes/tree/e10d4a3f0c79324c1d8a193bce9e3f42e17c9394/registry). В node_modules есть CLI и служебные материалы, в Academy — справочники. Полный каталог CLI читает из main по сети. Поэтому отдельно сопоставлены имена с registry.json на SHA и сохранены [результат CLI](../../output/phase62/qa/catalog.json) и [манифест тега](../../output/phase62/qa/registry_registry.json). Совпали 210 блоков и 238 компонентов. В манифесте отдельно есть восемь примеров. Совпадение имён не гарантирует совпадения содержимого.

Из корня проекта в чистый локальный каталог выполнены команды

```sh
npm run --silent hf -- catalog --json > output/phase62/qa/catalog.json
npm run --silent hf -- add bottom-up-letters --dir output/phase62/registry --no-clipboard --json
cmp output/phase62/registry/compositions/components/bottom-up-letters.html output/phase62/qa/registry_components_bottom-up-letters_bottom-up-letters.html
```

Фрагмент [bottom-up-letters](https://github.com/heygen-com/hyperframes/blob/e10d4a3f0c79324c1d8a193bce9e3f42e17c9394/registry/components/bottom-up-letters/bottom-up-letters.html) прочитан до add. Обычный DOM, inline CSS, разбиение текста на символы, без fetch и зависимостей браузера помимо API документа. Движение задаёт локальный GSAP. cmp вернул 0. SHA-256 `058a16b38fc95139fd2400bb7eb987911c1fae912da835647e566a0022b242fd` проверяется сборщиком. [Оригинал](concept-f/bottom-up-letters.html) и [Apache-2.0](concept-f/Apache-2.0.txt) сохранены. В F эта механика заканчивает движение печатной полосы. Сам блок не меняли.

| Найдено | Тип | Решение |
|---|---|---|
| code-slice-hero, canopy-part-title | Блоки | У первого проверены манифест и входной HTML. У него WebGL2, shadows.js, surface.js, собственный шрифт и две поверхности заголовка. Не импортировали. Поворот сетки скрывал бы буквы на передаче. Листва второго чужда печати. |
| bottom-up-letters, morph-text, blur-in, shimmer-sweep | Компоненты | Взяли первый. Пороговое размытие, расфокусировка и блик мешали бы чтению номера попытки. |
| browser-device-stage, parallax-zoom, parallax-unzoom | Компоненты | Проверенный исходник parallax-zoom опирается на смещение относительно центра сетки и CSS progress. Исходник G требует точного совпадения с координатами произвольного кропа. Обошлись без рамки браузера и смонтировали собственную камеру. |
| app-showcase, aurora, blob | Блоки | Мобильный мокап не подходит редактору. Два фона на WebGPU не связывают передачу работы с формой. E проецирует собственную геометрию на Canvas 2D с сортировкой по глубине. |
| grain-overlay, grid-pixelate-wipe | Компоненты | Для зерна заявлены CSS keyframes, для перехода сетка. Не включали независимые часы и не дробили имя узла. |
| cinematic-zoom, cross-warp-morph, chromatic-radial-split | Блоки | Шейдерные переходы доступны по каталогу. Деформация строки published разрушила бы привязку к источнику. |
| beat-freeze-cut, editorial-flash-overlay | Блоки | Первый рассчитан на бит. В HTML второго найден CDN GSAP. Импорт пропущен. Для офлайн-адаптации потребовалась бы локальная копия зависимости. |

В сохранённой выдаче 52 позиции с тегом transition, 45 typography, 43 overlay, 34 background, 21 3d, 19 webgl и 17 camera. Теги пересекаются. Для перемещения камеры есть camera-dolly-zoom и camera-rig-depth-stack. Наличие в каталоге не подтверждает рендер каждой позиции. Из перечисленного импортировался только один проверенный компонент. Обновлять CLI не потребовалось.

Звук смонтирован как локальная дорожка audio с ID mix. Для одинакового уровня после рендера в каждую тройку без перекодирования видео перенесён один AAC. beat-accent и beat-timeline в каталоге есть, ритм привязан к речи. SplitText, MorphSVGPlugin, MotionPathPlugin, DrawSVGPlugin, Flip и CustomEase присутствуют в dist. [Проверка применимости](skills-integration-report.md). В E и F время GSAP управляет абсолютной функцией кадра, в G отдельные слои имеют свои интервалы. Интерактивных триггеров нет.
