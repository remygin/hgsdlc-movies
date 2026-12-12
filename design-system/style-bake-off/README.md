# Визуальные пробы E02 «Как работает HGSDLC»

Четыре самостоятельных коротких фильма проверяют выбор визуального языка для инженерной аудитории. У всех один монтаж на 56 секунд, одинаковые субтитры, русская черновая речь и исходный кадр редактора. [Общий бриф](shared/brief.md) · [Сцены и таймкоды](shared/scene-contract.json) · [Рубрика](shared/evaluation-criteria.md)

Для просмотра откройте `output/style-bake-off/review.html`. Архив передачи находится рядом с этой страницей. [Сравнение](comparison.md) · [Пакет решений](decision-package.md) · [Отчёт](report.md)

## Как повторить видеопробу

При чистом клонировании положите в `shared/fonts/` два локальных файла DejaVu 2.37 из разрешённого дистрибутива. В Git хранятся тексты лицензий. Сверьте SHA-256 исходных шрифтов командой `shasum -a 256 design-system/style-bake-off/shared/fonts/*.ttf` из корня проекта.

| Файл | SHA-256 проверенной копии |
| --- | --- |
| DejaVuSansMono.ttf | `b4a6c3e4faab8773f4ff761d56451646409f29abedd68f05d38c2df667d3c582` |
| DejaVuSerif.ttf | `42d1edeb7952f31b1f96d767ed7030b08a39e0c372b0071641518864e2bffb51` |

Работайте из корня Academy с зависимостями из текущего package-lock.json и установленным Chromium Playwright. Для получения той же картинки используйте сохранённый `output/style-bake-off/ui/flow-editor.png`. Проверяемая сумма и способ повторной съёмки закреплённого редактора находятся в [квитанции](shared/ui-evidence.md). Кнопка «Все четыре в движении» открывает синхронный монтаж 2 × 2 из четырёх готовых MP4 с одной дорожкой. Можно зациклить выбранную сцену, остановиться на общей контрольной отметке и сменить направление без сброса времени.

Голос четырёх вариантов берётся из одного `output/style-bake-off/guide.wav`. Его можно заново синтезировать в macOS с установленной Milena и FFmpeg. Сравнение нового голоса требует нового рендера всех четырёх вариантов.

```sh
# Только для замены сохранённого WAV на новый дубль
# python3 design-system/style-bake-off/shared/guide-voice.py
python3 -B design-system/style-bake-off/shared/build.py
python3 design-system/style-bake-off/shared/render.py
python3 design-system/style-bake-off/shared/media-qa.py
node design-system/style-bake-off/shared/check-seek.mjs
python3 design-system/style-bake-off/shared/check-ui-in-reels.py
python3 design-system/style-bake-off/shared/comparison-video.py
node design-system/style-bake-off/shared/check-layout.mjs
node design-system/style-bake-off/shared/check-playback.mjs
python3 design-system/style-bake-off/shared/delivery.py
node design-system/style-bake-off/shared/check-page.mjs
```

Команды рассчитаны на текущую рабочую папку исследования. Для новой редакции сначала сверяют календарь сцен, пересматривают новые MP4 и обновляют отчёты, суммы рецензий и qa/versions.json. Сборка архива сверяет входы проверки перемотки, версии текста, SHA-256 кинофайлов, измерений и утверждений о проверке. При изменении кадрирования пересмотрите область измерения в check-ui-in-reels.py. Пакет просмотра содержит результаты и описания. Редактируемые композиции остаются в рабочем проекте.

У `build.py`, `render.py` и `media-qa.py` можно указать буквы для отдельных вариантов. Сценарий рендера вызывает проверку локальных ресурсов и штатный `npm run --silent hf`. Для рендера и браузерной проверки требуется разрешённый локальный Chromium. После HyperFrames FFmpeg переносит неизменённый H.264 видеопоток в MP4 с общей монофонической дорожкой AAC, сохраняя громкость исходного WAV. Для подписей контактных листов `media-qa.py` использует Python с Pillow. На рабочей машине доступен Pillow 13 из установленного Python среды Codex. Все входные медиа локальные.

## Где вносить изменения

| Материал | Управляет |
| --- | --- |
| [scene-contract.json](shared/scene-contract.json) | Порядок сцен, границы реплик, единая шкала сравнения |
| [workflow-nodes.json](shared/workflow-nodes.json) | Список исполнителей на пути, названия, результаты, время активности и высота узла в каждом направлении. Для добавления узла укажите одну из существующих ролей, разместите её по времени внутри сцены и проверьте длину подписей. |
| [directions.json](shared/directions.json) | Семантические цвета, шрифт заголовка, крупность, скругление, направление, длительность и easing входа |
| [graphics.py](shared/graphics.py) | SVG узлов, рёбер, доступных ресурсов, попыток и документов. Пространственная группировка и маршруты передачи. |
| [build.py](shared/build.py) и [style.css](shared/style.css) | Раскадровка, временные акценты, камера на настоящем кадре, шкалы GSAP и субтитры HyperFrames |
| [Engineering Editorial](concept-a/art-direction.md) · [Cinematic Tech](concept-b/art-direction.md) · [Educational Motion](concept-c/art-direction.md) · [Product Native](concept-d/art-direction.md) | Правила верстки, роли токенов, типографика, привязка движений и ограничения масштабирования |

Исходные шесть сцен каждого варианта лежат в `concept-*/composition/scenes`. Генератор выпускает обычные редактируемые HTML-композиции. Ручные изменения сгенерированного HTML для повторной сборки нужно перенести в общий источник. Увеличение графа или смена языка требует новой проверки отступов, пересечений, темпа чтения и маршрута камеры.

Локальные шрифты Inter из lockfile сопровождаются SIL OFL в assets; DejaVu Serif и DejaVu Sans Mono 2.37 скопированы из установленного дистрибутива LibreOffice. Текст лицензии Bitstream Vera и сведения о правообладателях извлечены из name table каждого неизменённого файла и лежат в [shared/fonts](shared/fonts/). Дубли шрифтов, GSAP и медиаресурсов в композициях восстанавливает build.py. Собственный знак Academy и палитры являются эскизами этой пробы.
