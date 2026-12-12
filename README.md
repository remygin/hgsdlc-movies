# HGSDLC Academy

Локальная среда для подготовки русскоязычных видео о HGSDLC. Один сценарий связывает исследование продукта, работу режиссёра, запись реального интерфейса и монтаж в HyperFrames. Тему, сценарий, визуальное направление и предварительную версию утверждает человек.

[Предлагаемая образовательная программа](curriculum/README.md) · [Каталог уроков](curriculum/episode-catalog.md) · [Решения по первой публикации и пилоту](curriculum/curriculum-design-report.md) · [Сценарная мастерская](narrative/README.md)

Для Academy принято художественное направление [Phase 6.5](design-system/phase65/README.md). [Video Design System](design-system/video-brand/README.md) и [46-секундный Showcase](design-system/showcase/README.md) показывают шесть семейств сцен.

## E02 · Как работает Human Guided SDLC

**[Production Preview MP4](reviews/E02/preview.mp4)** · 05:27,5 · Full HD · 187 МБ · Git LFS

Фильм собран по согласованному [сценарию V8.1](narrative/pilot/E02/candidate-v8.1/script.md). В этой версии звучит временная озвучка Milena. Автору предстоит посмотреть фильм со звуком и принять решение по Gate 4.

- [Production Report](reviews/E02/production-report.md) описывает три акта фильма и результаты технических проверок.
- [Product Capture Quality Report](reviews/E02/product-capture-quality-report.md) показывает, как изменилась читаемость интерфейса после пересъёмки.
- [Creative Review](reviews/E02/creative-review.md) разбирает все 40 монтажных переходов с таймкодами.

В [карте сцен](narrative/pilot/E02/candidate-v8.1/beat-map.md) каждая реплика привязана к плану и времени черновой начитки. [Текст диктора](narrative/pilot/E02/candidate-v8.1/narration.md) можно читать без режиссёрских пометок.

Для демонстрации возврата на доработку доступна [учебная фикстура](recording/fixtures/input-checks.md). [Генератор страницы просмотра](tools/episode/study-page/README.md) собирает локальный плеер из материалов рабочего эпизода. Исходные дубли и данные стенда остаются у автора.

В архиве сценарного конкурса доступны [пять полных сценариев](narrative/pilot/E02/all-candidates.md). Критерии сравнения и рекомендация рецензентов приведены в [отчёте Narrative & Voice Design](narrative/narrative-voice-design-report.md).

## Запуск с чистого checkout

Требуются Git, Python 3.9+, Node.js ≥22.19 с npm, JDK 21, FFmpeg и FFprobe в PATH, а также `ps` и `lsof`. Сборка и запись проверены на macOS arm64. Следующие команды выполняются из корня репозитория.

1. Установите зависимости по lockfile и браузер фиксированной версии.

   ```bash
   npm ci --ignore-scripts --no-audit --no-fund
   ./node_modules/.bin/playwright install chromium
   ```

2. Соберите и запустите HGSDLC из текущего GitVerse master. Первый запуск скачивает и собирает платформу. Повторный запуск проверяет SHA работающего сервера и обновляет экземпляр, если ветка продвинулась.

   ```bash
   npm run platform -- up
   ```

   Откройте [локальную HGSDLC](http://127.0.0.1:18842/). Учётная запись учебного стенда — `academy`, сгенерированный пароль хранится в `.local/platform/runtime/admin-password`. При автоматической записи вход выполняется до начала съёмки. [Настройка и остановка](docs/platform.md)

3. Проверьте запись и рендер на технических примерах. Композиция длится 12 секунд. Снимки, исходные экранные дубли, MP4 и контрольные измерения появляются в `output/`.

   ```bash
   npm test
   npm run record -- fixture
   npm run record -- platform
   npm run smoke:check
   npm run smoke:render
   npm run smoke:preview -- --port 19302
   ```

   Последняя команда открывает локальный Studio-сервер для просмотра и перемотки. Если нужны собственные настройки viewport, пауз, тестового голоса или browser storageState, скопируйте .env.example в .env. [Инструкция по HyperFrames](docs/hyperframes.md)

## Первый ролик

Откройте этот репозиторий в Codex. Начните с брифа. Можно передать его подготовку режиссёру или создать черновик вручную. После ID укажите режим `trailer`, `explainer`, `tutorial` или `case-study`.

```bash
npm run episode -- new EP-001-example tutorial
npm run episode -- status episodes/EP-001-example
```

Заполните разделы brief.md и learning-objectives.md. Команда `npm run episode -- ready episodes/EP-001-example brief` проверяет комплект для Gate 1. Решение принимает человек. После исследования latest master закрепите версию продукта командой `npm run platform -- lock episodes/EP-001-example`. Внесите утверждения и источники, отредактируйте beats.json и выполните команды ниже. Рецензент связывает technical-review.json с результатом review-target. Предъявите полный сценарий для Gate 2. После выбора раскадровки и визуального направления на Gate 3 становятся доступны команды записи, озвучки и сборки preview.

```bash
npm run episode -- views episodes/EP-001-example
npm run episode -- validate episodes/EP-001-example
npm run episode -- review-target episodes/EP-001-example technical
```

Запись использует закреплённый SHA и версию учебной фикстуры. Изменение SHA выполняйте явно через `npm run platform -- update-lock episodes/EP-001-example` с повторной рецензией. Для готовой HTML-композиции предусмотрены `npm run cut -- preview episodes/EP-001-example` и, после QA и Gate 4, `npm run cut -- final episodes/EP-001-example`. Первая команда формирует также timeline, контактный лист и машинный QA. Вторая выдаёт копию одобренных байтов с release.json. Порядок действий, возврат на доработку и поля реестра разобраны в [процессе производства](docs/production-workflow.md) и [контракте артефактов](docs/artifacts.md).

## Регрессионные проверки и публичный Git

- `npm test` выполняет воспроизводимые проверки контрактов, решений, голоса, платформы и материалов для Git. Для медиапроверок нужен FFmpeg/FFprobe.
- `npm run test:integration` прогоняет одноразовый эпизод через все четыре Gate, настоящий HyperFrames и публикацию копии. Для него нужны локальный Chromium и возможность открыть loopback-порт.
- `ACADEMY_TEST_LIVE=1 npm run test:integration` на macOS дополнительно закрепляет текущий HGSDLC, восстанавливает версию демоданных, записывает реальный браузер и синтезирует голос локальным say. Доказательства сохраняются в отдельный output/hardening-live-*.
- Рабочие эпизоды приватны по умолчанию. Перед коммитом проверьте индекс с помощью `npm run public:check -- staged`, а перед разрешённой отправкой проверьте `npm run public:check -- HEAD`. [Правила публикации](docs/publication.md)

[Ревизия и результаты hardening](docs/hardening-report.md) · [Монтаж и машинный QA](docs/timeline-and-qa.md)

### Примеры запросов к Codex

- «Используй $hgsdlc-video-director. Подготовь бриф Tutorial для инженера, который впервые открывает платформу. Предложи наблюдаемый результат и покажи бриф на согласование».
- «Используй $hgsdlc-product-researcher. Обнови локальный master, проверь действие из брифа и привяжи источники к утверждениям».
- «Используй $hgsdlc-narration-editor. Прочитай реплики вслух, проверь произношение терминов и предложи правки в каноне».
- «Используй $hgsdlc-video-qa. Проверь текущий preview, запиши наблюдения с таймкодами и подготовь файлы для Gate 4».

[Архитектура и версии](docs/architecture.md) · [Контракт Codex](AGENTS.md) · [Отчёт о запуске](docs/initialization-report.md) · [База знаний](knowledge/README.md) · [Визуальная система](design-system/README.md)
