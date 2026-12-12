# Сравнение версий

**Кому пригодится.** Конфигуратор, AI-инженер, ответственный за качество. **Связанные понятия области.** BenchmarkDefinition, Basket, BenchmarkRun, Case, Evaluation.

Карточки дают путь проверки и идею кадра. Доступность результатов каждого действия на стенде определяет поле `verification_status` в [индексе](index.json). Поле `evidence` соответствующего Claim в [реестре](sources.json) содержит пути и строки в закреплённом исходном коде. Инструкции допускают подготовку только на синтетических данных.

<a id="f-bench-basket"></a>

### F-BENCH-BASKET · Тестовая корзина и здоровье исходных Run

Корзина формируется из подходящих исторических запусков. Сервер проверяет исходный рабочий каталог и состояние кейса. [C-BENCH-BASKET](sources.json)

**Условия.** Доступ к проекту, пригодные завершённые Run эталонного Flow. **Действие.** Выбрать исходный Run, добавить кейс и сверить health. **Проверка результата и задача зрителя.** Установить происхождение эталона и возможность повторной проверки.

**Граница.** Очистка или изменение исходного workspace может сделать источник непригодным.

`#/benchmark/new`
 `GET /api/benchmark/projects/{projectId}/sources` ·  `POST /api/benchmark/baskets` ·  `POST /api/benchmark/baskets/{id}/cases` ·  `GET /api/benchmark/baskets/{id}/cases/{sourceRunId}/health`

Код и первичные материалы. [BenchmarkBasketService.java, L65](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/benchmark/BenchmarkBasketService.java) · [BenchmarkBasketService.java, L112](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/benchmark/BenchmarkBasketService.java).

<a id="f-bench-run"></a>

### F-BENCH-RUN · Конфигурация сравнения и запуск

Сохранение BenchmarkDefinition и запуск BenchmarkRun разделены. При запуске передаются версии конфигурации и корзины, затем создаются кейсы. [C-BENCH-RUN](sources.json)

**Условия.** ADMIN или FLOW_CONFIGURATOR, доступ к проекту, Reference Flow, Challenger, корзина. **Действие.** Сохранить определение, отдельно запустить сравнение и открыть каждый кейс. **Проверка результата и задача зрителя.** Объяснить разницу между настройкой, прогоном и дочерним Run кандидата.

**Граница.** Для воспроизводимого сравнения предпочтительна опубликованная версия. Завершение прогона не гарантирует валидную оценку всех кейсов.

`#/benchmark` · `#/benchmark/new` · `#/benchmark/:benchmarkId` · `#/benchmark/runs/:runId`
 `POST /api/benchmark/benchmarks` ·  `POST /api/benchmark/benchmarks/{id}/runs` ·  `GET /api/benchmark/runs/{id}` ·  `POST /api/benchmark/runs/{id}/cases/{caseId}/cancel`

Код и первичные материалы. [BenchmarkDefinitionService.java, L78](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/benchmark/BenchmarkDefinitionService.java) · [BenchmarkRunService.java, L98](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/benchmark/BenchmarkRunService.java).

<a id="f-bench-judge"></a>

### F-BENCH-JUDGE · Судья, evidence и решение участника

Сервис судьи оценивает кейс, допускает повтор оценки. Отчёт показывает детали и лог, а отдельная операция сохраняет решение по рекомендации. [C-BENCH-JUDGE](sources.json)

**Условия.** Существующий прогон, evidence обеих сторон и настроенная модель судьи. **Действие.** Сопоставить критерии, лог, вердикт, покрытие и действие пользователя. **Проверка результата и задача зрителя.** Оценить границы рекомендации на известных кейсах.

**Граница.** Смена критерия или модели меняет интерпретацию. Оценка AI не является измерением бизнес-эффекта.

`#/benchmark/runs/:runId` · `#/benchmark/runs/:runId/cases/:caseId`
 `GET /api/benchmark/judge-defaults` ·  `GET /api/benchmark/runs/{id}/cases/{caseId}` ·  `GET /api/benchmark/runs/{id}/cases/{caseId}/evaluations/{evaluationId}/log` ·  `POST /api/benchmark/runs/{id}/cases/{caseId}/judge/retry` ·  `POST /api/benchmark/runs/{id}/recommendations/{recommendationId}/decisions`

Код и первичные материалы. [BenchmarkJudgeService.java, L96](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/benchmark/BenchmarkJudgeService.java) · [BenchmarkReportService.java, L86](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/benchmark/BenchmarkReportService.java).
