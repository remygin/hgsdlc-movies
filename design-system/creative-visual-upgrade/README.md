# Creative Visual Upgrade · Phase 6.2

[Страница просмотра](../../output/phase62/review/review.html) · [Пакет решения](decision-package.md) · [Итоговый отчёт](final-report.md)

Это частный эксперимент вне episodes. Контракт отдельного выпуска и решения Gate не менялись. Каждое направление содержит свой stage.html, motion.js и три самостоятельных каталога HyperFrames. Общий build.py упаковывает оболочку, проверяет хеш источника UI и подключает локальные ресурсы. Художественные алгоритмы раздельны. Проект не требует загрузки Registry для повторной сборки.

## Материалы и воспроизведение

Нужны зависимости lockfile, Chromium Playwright, системные FFmpeg и FFprobe, а для повторной генерации голоса macOS с Milena. Используйте исходный снимок из output/style-bake-off/ui и четыре исходных MP4. Снимок имеет фиксированную контрольную сумму из [паспорта](../style-bake-off/shared/ui-evidence.md). Голос можно оставить в output/phase62/assets. Для повторной генерации на этой машине служит sound.py. Собственный синтезатор добавляет фильтрованный шум, короткий низкий импульс и затухающий тон, финальная нота длиннее. Шум имеет фиксированный seed. В аудио нет сторонних записей и музыки.

Команды из корня проекта в zsh. Переменная reels — массив. Для повторного рендера используйте новый каталог вывода или предварительно сохраните рассмотренные байты. Команды сборки перезаписывают производные материалы.

```sh
D=design-system/creative-visual-upgrade
reels=(E-hero F-hero G-hero E-context F-context G-context E-product F-product G-product)
node "$D/studies.mjs"
python3 "$D/sound.py"
python3 "$D/build.py"
python3 "$D/render.py" review "${reels[@]}"
python3 "$D/finish.py" review "${reels[@]}"
node "$D/seek.mjs" "${reels[@]}"
python3 "$D/qa.py" "${reels[@]}"
python3 "$D/deliver.py"
node "$D/player-test.mjs"
python3 "$D/deliver.py" --archive
```

В Codex на Mac запускайте render.py, seek.mjs и player-test.mjs отдельно за пределами песочницы Codex с разрешением на запуск браузера. Защита Chromium включена. Скрипт render.py вызывает только check и render через npm run hf. Остальные операции выполняются отдельно. Отчёт по кадрам ищите в output/phase62/qa, медиа и страницу в output/phase62/review. Для сравнения нужны сохранённые первые монтажи в output/phase62/rough. Рецензия scores.json относится к рассмотренным байтам. После содержательной правки запросите новую проверку. Пакет просмотра не содержит исходной записи интерфейса и отдельных звуковых дорожек.
