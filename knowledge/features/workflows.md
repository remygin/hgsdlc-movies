# Конструирование и публикация Flow

**Кому пригодится.** Конфигуратор сценария, архитектор, разработчик. **Связанные понятия области.** Flow, версия, Node, переход, заявка на публикацию.

Карточки дают путь проверки и идею кадра. Доступность результатов каждого действия на стенде определяет поле `verification_status` в [индексе](index.json). Поле `evidence` соответствующего Claim в [реестре](sources.json) содержит пути и строки в закреплённом исходном коде. Инструкции допускают подготовку только на синтетических данных.

<a id="f-flow-create"></a>

### F-FLOW-CREATE · Конструктор и черновик Flow

Редактор связывает граф с YAML, а API проверяет описание и сохраняет версию по flowId. [C-FLOW-CREATE](sources.json)

**Условия.** Право catalog_edit. **Действие.** Собрать минимальный граф, проверить YAML и сохранить. **Проверка результата и задача зрителя.** Открыть сохранённый черновик по версии.

**Граница.** Проверка синтаксиса не исполняет шаги.

`#/flows/create` · `#/flows/:flowId`
 `POST /api/flows/validate` ·  `POST /api/flows/{flowId}/save` ·  `GET /api/flows/{flowId}/versions/{version}`

Код и первичные материалы. [useFlowYaml.ts, L151](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/frontend/src/domains/runtime/flow-editor/hooks/useFlowYaml.ts).

<a id="f-flow-publish"></a>

### F-FLOW-PUBLISH · Согласование и публикация версии

Сервер обрабатывает заявки Flow на approve, reject, withdraw и retry и ведёт отдельные задания публикации. [C-FLOW-PUBLISH](sources.json)

**Условия.** Допустимая версия и область публикации, пользователь с правом решения. **Действие.** Отправить версию и сверить запрос, задание и итоговый статус. **Проверка результата и задача зрителя.** Выбрать для запуска нужную опубликованную версию.

**Граница.** Маршрут зависит от области каталога и SCM-режима.

`#/flows/:flowId` · `#/requests`
 `POST /api/flows/{flowId}/save` ·  `GET /api/flows/{flowId}/versions` ·  `POST /api/publications/flows/{flowId}/versions/{version}/approve` ·  `GET /api/publications/requests` ·  `GET /api/publications/requests/{requestId}/jobs`

Код и первичные материалы. [PublicationTxService.java, L283](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/publication/PublicationTxService.java).

<a id="f-flow-catalog"></a>

### F-FLOW-CATALOG · Поиск версий и вывод из использования

Каталог позволяет запросить Flow по фильтрам, прочитать версии, удалить черновую версию и пометить Flow устаревшим. [C-FLOW-CATALOG](sources.json)

**Условия.** Доступ к каталогу и соответствующее право на изменение. **Действие.** Найти Flow и сравнить доступные версии. **Проверка результата и задача зрителя.** Различить сохранённую версию, черновик и deprecated.

**Граница.** Использование черновика зависит от типа запуска.

`#/flows`
 `GET /api/flows/query` ·  `GET /api/flows/{flowId}/versions` ·  `DELETE /api/flows/{flowId}/versions/{version}/draft` ·  `POST /api/flows/{flowId}/deprecate`

Код и первичные материалы. [FlowController.java, L22](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/catalog/workflow/FlowController.java).

<a id="f-flow-nodes"></a>

### F-FLOW-NODES · Типы шагов и группы графа

Схемы описывают AI, command, human_input, human_approval, external_gate и terminal. Группа визуально объединяет допустимую линейную цепочку. [C-FLOW-NODES](sources.json)

**Условия.** Черновик и минимальный набор переходов. **Действие.** Подобрать тип под задачу и проверить group_id. **Проверка результата и задача зрителя.** Объяснить, кто выполняет каждый шаг.

**Граница.** Группа не создаёт вложенный Run.

`#/flows/create` · `#/flows/:flowId`
 `POST /api/flows/validate`

Код и первичные материалы. [FlowGroupValidator.java, L14](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/catalog/workflow/FlowGroupValidator.java) · [flow.schema.json, L57](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/resources/schemas/flow.schema.json) · [NodeKind.java, L10](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/domain/catalog/workflow/NodeKind.java).

<a id="f-flow-route"></a>

### F-FLOW-ROUTE · Динамический выбор перехода

AI-узел допускает статическую или динамическую маршрутизацию. Runtime разрешает выход для хода агента. [C-FLOW-ROUTE](sources.json)

**Условия.** AI-узел, допустимые обработчики и выход в его ответе. **Действие.** Сравнить обработчики графа с полученным исходом. **Проверка результата и задача зрителя.** Показать, почему Run пошёл к конкретному шагу.

**Граница.** Выбор перехода реальной моделью требует отдельного запуска.

`#/flows/create` · `#/flows/:flowId`
 `POST /api/flows/validate` ·  `GET /api/runs/{runId}/nodes`

Код и первичные материалы. [AiNodeExecutionService.java, L425](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/execution/service/AiNodeExecutionService.java) · [RoutingType.java, L5](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/domain/catalog/workflow/RoutingType.java).

<a id="f-flow-retry"></a>

### F-FLOW-RETRY · Ошибка узла, повтор и ограничение цикла

Движок обрабатывает ошибку узла и проверяет допустимость автоматической повторной попытки. Валидатор контролирует max_loop_count. [C-FLOW-RETRY](sources.json)

**Условия.** Flow с политикой retry и контролируемым сбоем. **Действие.** Сопоставить номер попытки, обработчик и лимит. **Проверка результата и задача зрителя.** Объяснить разницу между новой попыткой и очередным посещением узла.

**Граница.** Автоповтор зависит от причины и конфигурации.

`#/flows/create` · `#/flows/:flowId`
 `POST /api/flows/validate` ·  `GET /api/runs/{runId}/nodes` ·  `POST /api/runs/{runId}/retry`

Код и первичные материалы. [RunStepService.java, L268](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/execution/service/RunStepService.java) · [FlowValidator.java, L102](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/catalog/workflow/FlowValidator.java).

<a id="f-flow-debug"></a>

### F-FLOW-DEBUG · Отладка и продолжение из запуска

Отладочный интерфейс выделяет запуски Flow, а API предоставляет варианты debug continuation и создание продолжения. [C-FLOW-DEBUG](sources.json)

**Условия.** Право flow_debug, подходящий исходный Run для продолжения. **Действие.** Открыть отладку и проверить доступные точки продолжения. **Проверка результата и задача зрителя.** Сопоставить изменённый черновик с новым отладочным запуском.

**Граница.** Доступность продолжения зависит от состояния и рабочего каталога.

`#/flow-debug`
 `GET /api/runs/debug` ·  `GET /api/runs/{runId}/debug-continuation/options` ·  `POST /api/runs/{runId}/debug-continuations`

Код и первичные материалы. [DebugContinuationService.java, L27](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/execution/service/DebugContinuationService.java).

<a id="f-flow-yaml"></a>

### F-FLOW-YAML · Редактирование и перенос YAML

FlowEditorPage применяет изменённый текст YAML через importFlowYaml. Обратное представление строится из графа. [C-FLOW-YAML](sources.json)

**Условия.** Редактор в доступном для изменения состоянии. **Действие.** Перенести текст учебного Flow в YAML-режим и проверить граф. **Проверка результата и задача зрителя.** Сверить переносимый текст с узлами и переходами.

**Граница.** Импорт текста не доказывает отдельного мастера файлового импорта ZIP или массовой миграции.

`#/flows/create` · `#/flows/:flowId`
 `POST /api/flows/validate` ·  `POST /api/flows/{flowId}/save`

Код и первичные материалы. [FlowEditorPage.tsx, L516](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/frontend/src/domains/runtime/flow-editor/ui/FlowEditorPage.tsx) · [useFlowYaml.ts, L151](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/frontend/src/domains/runtime/flow-editor/hooks/useFlowYaml.ts).
