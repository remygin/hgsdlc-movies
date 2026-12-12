# Исполнение

**Кому пригодится.** Разработчик, оператор, тестировщик. **Связанные понятия области.** Project, Run, NodeExecution, рабочий каталог.

Карточки дают путь проверки и идею кадра. Доступность результатов каждого действия на стенде определяет поле `verification_status` в [индексе](index.json). Поле `evidence` соответствующего Claim в [реестре](sources.json) содержит пути и строки в закреплённом исходном коде. Инструкции допускают подготовку только на синтетических данных.

<a id="f-run-launch"></a>

### F-RUN-LAUNCH · Запуск по сценарию

API создаёт Run с параметрами задачи в проекте и позволяет прочитать сохранённые параметры. Для моделей и MCP предусмотрены отдельные preflight. [C-RUN-LAUNCH](sources.json)

**Условия.** Проект, подходящая версия Flow, режим gates и публикации. **Действие.** Запустить учебную задачу и сопоставить ID с параметрами Run. **Проверка результата и задача зрителя.** Убедиться, какая задача, версия и режим реально выбраны.

**Граница.** Успешное создание Run не гарантирует завершение шагов.

`#/run-launch`
 `POST /api/runs` ·  `POST /api/projects/{projectId}/runs` ·  `GET /api/runs/{runId}/launch-params` ·  `POST /api/runs/model-preflight`

Код и первичные материалы. [RuntimeCommandService.java, L212](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/execution/service/RuntimeCommandService.java).

<a id="f-run-console"></a>

### F-RUN-CONSOLE · Консоль и история исполнения

API читает Run, список исполнений узлов, событий аудита и лог определённой попытки. [C-RUN-CONSOLE](sources.json)

**Условия.** Run с правом просмотра. **Действие.** Открыть узел, выбрать попытку и сверить журнал с историей. **Проверка результата и задача зрителя.** Установить, на каком шаге остановился конкретный Run.

**Граница.** Пустой журнал не доказывает успешное действие агента.

`#/run-console` · `#/audit-agent` · `#/audit-runtime`
 `GET /api/runs/{runId}` ·  `GET /api/runs/{runId}/nodes` ·  `GET /api/runs/{runId}/audit/query` ·  `GET /api/runs/{runId}/nodes/{nodeExecutionId}/log`

Код и первичные материалы. [RunConsolePage.tsx, L7](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/frontend/src/domains/runtime/run-console/ui/RunConsolePage.tsx).

<a id="f-run-control"></a>

### F-RUN-CONTROL · Продолжить, отменить, повторить или восстановить

API предлагает resume, cancel, retry и recover как разные действия. Восстановление обрабатывает прерванный Run. [C-RUN-CONTROL](sources.json)

**Условия.** Право управления и состояние, разрешающее операцию. **Действие.** Выбрать действие по состоянию и снова прочитать Run. **Проверка результата и задача зрителя.** Отличить отмену, ожидание человека и восстановление после остановки процесса.

**Граница.** В инвентаризации нет самостоятельного универсального pause Run. Pause расписания имеет иной контракт.

`#/run-console`
 `POST /api/runs/{runId}/resume` ·  `POST /api/runs/{runId}/cancel` ·  `POST /api/runs/{runId}/retry` ·  `POST /api/runs/{runId}/recover`

Код и первичные материалы. [RuntimeCommandService.java, L261](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/execution/service/RuntimeCommandService.java).

<a id="f-run-command"></a>

### F-RUN-COMMAND · Шаг команды

CommandNodeExecutionService исполняет команду с вычисленными аргументами и рабочей директорией. Схема задаёт success_exit_codes. [C-RUN-COMMAND](sources.json)

**Условия.** Изолированный каталог и разрешённая безвредная команда. **Действие.** Сопоставить конфигурацию команды с исходом конкретной попытки. **Проверка результата и задача зрителя.** Проверить технический результат без генерации ответа моделью.

**Граница.** Системные права процесса ограничивает среда развёртывания.

`#/run-console`
 `GET /api/runs/{runId}/nodes` ·  `GET /api/runs/{runId}/nodes/{nodeExecutionId}/log`

Код и первичные материалы. [CommandNodeExecutionService.java, L115](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/execution/service/CommandNodeExecutionService.java) · [node-command.schema.json, L32](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/resources/schemas/node-command.schema.json).

<a id="f-run-artifact"></a>

### F-RUN-ARTIFACT · Артефакты и контроль выходов узла

Runtime хранит версии артефактов и отдаёт их содержимое. Настройки Flow задают строгую остановку при отсутствии заявленного выхода или ожидаемого изменения. [C-RUN-ARTIFACT](sources.json)

**Условия.** Run с объявленным выходом и разрешением на чтение. **Действие.** Открыть версию результата и проверить контракт узла. **Проверка результата и задача зрителя.** Различить существующий файл, зарегистрированный артефакт и успешную валидацию.

**Граница.** Флаги остановки нужно сверить отдельно от required на самом выходе.

`#/artifacts` · `#/run-console`
 `GET /api/runs/{runId}/artifacts` ·  `GET /api/runs/{runId}/artifacts/{artifactVersionId}/content` ·  `POST /api/flows/validate`

Код и первичные материалы. [flow.schema.json, L23](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/resources/schemas/flow.schema.json).

<a id="f-run-code"></a>

### F-RUN-CODE · Дерево кода, изменения и diff

Рабочие файлы, список изменений и diff Run читаются разными запросами. Запись файла проходит отдельную проверку. [C-RUN-CODE](sources.json)

**Условия.** Run с сохранённым рабочим каталогом. **Действие.** Выбрать репозиторий и проверить изменённую строку в diff. **Проверка результата и задача зрителя.** Найти материальный результат конкретной попытки.

**Граница.** Чтение файла не предоставляет право редактирования.

`#/run-console`
 `GET /api/runs/{runId}/tree` ·  `GET /api/runs/{runId}/changes` ·  `GET /api/runs/{runId}/diff` ·  `GET /api/runs/{runId}/file` ·  `PUT /api/runs/{runId}/file`

Код и первичные материалы. [RunCodeEditService.java, L63](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/execution/service/RunCodeEditService.java).

<a id="f-run-publish"></a>

### F-RUN-PUBLISH · Итоговая публикация результата

Движок различает branch, direct_push, pr и local. Публикация имеет собственный повтор и запрос статуса PR. [C-RUN-PUBLISH](sources.json)

**Условия.** Для внешних режимов нужны учебный SCM и доступ. Для local достаточно локального результата. **Действие.** Сопоставить режим с итогом публикации у запуска. **Проверка результата и задача зрителя.** Понять, где искать изменения после завершения графа.

**Граница.** local не обещает появление удалённой ветки или PR.

`#/run-console`
 `POST /api/runs/{runId}/publish/retry` ·  `GET /api/runs/{runId}/pr-states` ·  `GET /api/settings/publish-modes`

Код и первичные материалы. [RunPublishMode.java, L8](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/domain/execution/RunPublishMode.java) · [RunPublishService.java, L191](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/execution/service/RunPublishService.java).

<a id="f-run-snapshot"></a>

### F-RUN-SNAPSHOT · Сохранение результата сбоя

Отдельная операция создаёт failure snapshot и допускает повтор отправки уже сохранённого снимка. [C-RUN-SNAPSHOT](sources.json)

**Условия.** Подходящий FAILED Run с доступным рабочим каталогом и нелокальной публикацией. **Действие.** Проверить доступность снимка, соотнести отчёт с каждым репозиторием. **Проверка результата и задача зрителя.** Сохранить диагностируемый результат сбоя отдельно от попытки узла.

**Граница.** Отправка требует учебного SCM. Снимок не переводит Run в успешный.

`#/run-console`
 `POST /api/runs/{runId}/failure-snapshots` ·  `GET /api/runs/{runId}/failure-snapshots/latest` ·  `POST /api/runs/{runId}/failure-snapshots/{operationId}/retry-push`

Код и первичные материалы. [FailureSnapshotService.java, L56](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/execution/service/FailureSnapshotService.java).

<a id="f-run-delta"></a>

### F-RUN-DELTA · Сводка выходов запуска

DeltaSummaryPage по runId считает версии артефактов, выходы, изменения и исполнения узлов. [C-RUN-DELTA](sources.json)

**Условия.** Run с артефактами. **Действие.** Сверить счётчики экрана со списком артефактов и попыток. **Проверка результата и задача зрителя.** Определить состав зарегистрированных результатов.

**Граница.** Счётчик mutations не измеряет качество или объём изменения.

`#/delta-summary`
 `GET /api/runs/{runId}` ·  `GET /api/runs/{runId}/artifacts` ·  `GET /api/runs/{runId}/nodes`

Код и первичные материалы. [DeltaSummaryPage.tsx, L32](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/frontend/src/domains/runtime/artifacts/ui/DeltaSummaryPage.tsx).

<a id="f-run-audit"></a>

### F-RUN-AUDIT · Аудит решений и событий Run

Экран аудита ревью выбирает из событий gate_approved и gate_rework_requested. Сервер позволяет читать записи конкретного Run. [C-RUN-AUDIT](sources.json)

**Условия.** Есть runId и право чтения. **Действие.** Сопоставить тип решения, время и actor с карточкой гейта. **Проверка результата и задача зрителя.** Проверить автора действия в истории.

**Граница.** Отфильтрованный экран решений не показывает все возможные события.

`#/audit-review` · `#/audit-runtime`
 `GET /api/runs/{runId}/audit` ·  `GET /api/runs/{runId}/audit/{eventId}`

Код и первичные материалы. [AuditReviewPage.tsx, L13](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/frontend/src/domains/runtime/audit/ui/AuditReviewPage.tsx).
