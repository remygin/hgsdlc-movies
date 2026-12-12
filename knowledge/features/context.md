# Контекст

**Кому пригодится.** Конфигуратор, разработчик, AI-инженер. **Связанные понятия области.** AI Node, Skill, Subagent, MCP server, Execution Context.

Карточки дают путь проверки и идею кадра. Доступность результатов каждого действия на стенде определяет поле `verification_status` в [индексе](index.json). Поле `evidence` соответствующего Claim в [реестре](sources.json) содержит пути и строки в закреплённом исходном коде. Инструкции допускают подготовку только на синтетических данных.

<a id="f-context-skill"></a>

### F-CONTEXT-SKILL · Версионированный Skill

Каталог хранит версии Skill и их файлы. API умеет искать навыки, читать содержимое файлов и сохранять версии. [C-CONTEXT-SKILL](sources.json)

**Условия.** catalog_view для чтения, catalog_edit для изменения. **Действие.** Открыть навык и конкретную версию с файлами. **Проверка результата и задача зрителя.** Выбрать инструкцию для переиспользования в AI-узле.

**Граница.** Чтение карточки не подтверждает фактическую загрузку агентом.

`#/skills` · `#/skills/create` · `#/skills/:skillId`
 `GET /api/skills/query` ·  `GET /api/skills/{skillId}/versions/{version}` ·  `GET /api/skills/{skillId}/versions/{version}/files` ·  `POST /api/skills/{skillId}/versions/{version}/files/content` ·  `POST /api/skills/{skillId}/save` ·  `GET /api/skill-templates/{provider}`

Код и первичные материалы. [SkillEditorPage.tsx, L2](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/frontend/src/domains/catalog/editor/ui/SkillEditorPage.tsx).

<a id="f-context-subagent"></a>

### F-CONTEXT-SUBAGENT · Версия конфигурации субагента

Каталог предоставляет поиск, сохранение и жизненный цикл версии Subagent. [C-CONTEXT-SUBAGENT](sources.json)

**Условия.** Доступ к каталогу. **Действие.** Открыть конфигурацию субагента и прочитать версию. **Проверка результата и задача зрителя.** Отличить декларацию помощника от свидетельства его вызова.

**Граница.** Для вызова нужны поддержка среды и свидетельство конкретной сессии.

`#/subagents` · `#/subagents/create` · `#/subagents/:subagentId`
 `GET /api/subagents/query` ·  `GET /api/subagents/{subagentId}/versions/{version}` ·  `POST /api/subagents/{subagentId}/save` ·  `POST /api/subagents/{subagentId}/versions/{version}/approve`

Код и первичные материалы. [SubagentEditorPage.tsx, L2](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/frontend/src/domains/catalog/editor/ui/SubagentEditorPage.tsx).

<a id="f-context-node"></a>

### F-CONTEXT-NODE · Контекст отдельного узла

Схема AI-узла задаёт execution_context, skill_refs, subagent_refs и mcp_refs. Эти ссылки относятся к конкретному шагу. [C-CONTEXT-NODE](sources.json)

**Условия.** Валидные ссылки на данные и компоненты. **Действие.** Открыть YAML одного AI-узла и проверить ссылки. **Проверка результата и задача зрителя.** Назвать, что дано шагу и из какого источника.

**Граница.** Наличие ссылок не измеряет размер контекстного окна модели.

`#/flows/:flowId`
 `POST /api/flows/validate` ·  `POST /api/runs/model-preflight`

Код и первичные материалы. [node-ai.schema.json, L36](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/resources/schemas/node-ai.schema.json) · [AiNodeExecutionService.java, L206](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/execution/service/AiNodeExecutionService.java).

<a id="f-context-mcp"></a>

### F-CONTEXT-MCP · Глобальные и проектные серверы MCP

Реестр разрешает настройки по проекту. Одноимённая проектная запись перекрывает глобальную, а preflight проверяет ссылки запуска. [C-CONTEXT-MCP](sources.json)

**Условия.** Учебная конфигурация MCP, допустимый проект. **Действие.** Сопоставить mcp_refs и ответ preflight. **Проверка результата и задача зрителя.** Найти отсутствующий или отключённый сервер до старта.

**Граница.** Успешное сопоставление конфигурации не подтверждает вызов инструмента.

`#/settings` · `#/projects/:projectId/settings` · `#/run-launch`
 `GET /api/settings/mcp-servers` ·  `GET /api/projects/{projectId}/mcp-servers` ·  `POST /api/runs/mcp-preflight`

Код и первичные материалы. [McpSettingsResolver.java, L33](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/execution/mcp/McpSettingsResolver.java).

<a id="f-context-runtime"></a>

### F-CONTEXT-RUNTIME · Данные предыдущих шагов и окружения

StepContextResolver собирает step, run и env. Для узла выбирается последняя SUCCEEDED по номеру попытки. Пустой или неразбираемый summary не попадёт в step. [C-CONTEXT-RUNTIME](sources.json)

**Условия.** Run с историей успешных шагов. **Действие.** Сопоставить ссылку в шаблоне и summary предыдущей попытки. **Проверка результата и задача зрителя.** Объяснить происхождение подстановки в инструкции.

**Граница.** Если summary выбранной попытки отсутствует, возврата к более старому summary нет. В историю может попасть успешная попытка вне активной линии после revisit.

`#/flows/:flowId`
 `GET /api/runs/{runId}/nodes` ·  `GET /api/runs/{runId}/launch-params`

Код и первичные материалы. [StepContextResolver.java, L34](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/execution/service/StepContextResolver.java).

<a id="f-context-sample"></a>

### F-CONTEXT-SAMPLE · Экран образца system_header

PromptPackagePage рисует статичный фрагмент system_header. Данных Run компонент не загружает. [C-CONTEXT-SAMPLE](sources.json)

**Условия.** Авторизованный экран prompt-package. **Действие.** Посмотреть фрагмент и сверить с реализацией страницы. **Проверка результата и задача зрителя.** Предупредить ошибку атрибуции образца конкретному AI-вызову.

**Граница.** Содержимое реального запроса этим экраном не установлено.

`#/prompt-package`
Клиентское представление

Код и первичные материалы. [PromptPackagePage.tsx, L23](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/frontend/src/domains/runtime/prompt-package/ui/PromptPackagePage.tsx).
