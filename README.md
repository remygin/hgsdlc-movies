# HGSDLC Academy

Локальная среда для подготовки русскоязычных видео о HGSDLC. Один сценарий связывает исследование продукта, работу режиссёра, запись реального интерфейса и монтаж в HyperFrames. Тему, сценарий, визуальное направление и предварительную версию утверждает человек.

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

Заполните brief.md и learning-objectives.md, проведите Gate 1. Затем исследуйте платформу, внесите утверждения и источники, отредактируйте beats.json, выполните команды ниже и предъявите полный сценарий для Gate 2. После выбора раскадровки и визуального направления на Gate 3 становятся доступны команды записи, озвучки и сборки preview.

```bash
npm run episode -- views episodes/EP-001-example
npm run episode -- validate episodes/EP-001-example
```

Для готовой HTML-композиции предусмотрены `npm run cut -- preview episodes/EP-001-example` и, после QA и Gate 4, `npm run cut -- final episodes/EP-001-example`. Порядок действий, возврат на доработку и поля реестра разобраны в [процессе производства](docs/production-workflow.md) и [контракте артефактов](docs/artifacts.md).

### Примеры запросов к Codex

- «Используй $hgsdlc-video-director. Подготовь бриф Tutorial для инженера, который впервые открывает платформу. Предложи наблюдаемый результат и покажи бриф на согласование».
- «Используй $hgsdlc-product-researcher. Обнови локальный master, проверь действие из брифа и привяжи источники к утверждениям».
- «Используй $hgsdlc-narration-editor. Прочитай реплики вслух, проверь произношение терминов и предложи правки в каноне».
- «Используй $hgsdlc-video-qa. Проверь текущий preview, запиши наблюдения с таймкодами и подготовь файлы для Gate 4».

[Архитектура и версии](docs/architecture.md) · [Контракт Codex](AGENTS.md) · [Отчёт о запуске](docs/initialization-report.md) · [База знаний](knowledge/README.md) · [Визуальная система](design-system/README.md)
