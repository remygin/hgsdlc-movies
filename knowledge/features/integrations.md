# Внешние системы

**Кому пригодится.** Платформенный инженер, DevOps, AI-инженер. **Связанные понятия области.** Project, подключение, Run, внешний сервис.

Карточки дают путь проверки и идею кадра. Доступность результатов каждого действия на стенде определяет поле `verification_status` в [индексе](index.json). Поле `evidence` соответствующего Claim в [реестре](sources.json) содержит пути и строки в закреплённом исходном коде. Инструкции допускают подготовку только на синтетических данных.

<a id="f-integration-agent"></a>

### F-INTEGRATION-AGENT · Адаптеры Coding Agent

CodingAgents перечисляет claude, qwen, gigacode, codex и opencode. Выбор модели и исполнение ACP-запроса являются отдельными операциями. [C-INTEGRATION-AGENT](sources.json)

**Условия.** Установленный и настроенный учебный адаптер, согласованный вызов модели. **Действие.** Выбрать агента, сверить модель и проследить события AI-узла. **Проверка результата и задача зрителя.** Установить, какой адаптер фактически работал в конкретной попытке.

**Граница.** Регистрация имени или список моделей не подтверждают сессию.

`#/settings` · `#/run-launch`
 `GET /api/settings/runtime/agent-command` ·  `GET /api/settings/coding-agent/models` ·  `POST /api/runs/model-preflight`

Код и первичные материалы. [CodingAgents.java, L10](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/execution/support/CodingAgents.java) · [AcpRuntimeAdapter.java, L31](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/plugin/agent/acp/AcpRuntimeAdapter.java).

<a id="f-integration-scm"></a>

### F-INTEGRATION-SCM · Подключения Git-хостинга

Настройки SCM поддерживают реестр подключений, а проект проверяет соответствие конфигурации репозиториям. [C-INTEGRATION-SCM](sources.json)

**Условия.** Учебный провайдер и полномочия оператора. **Действие.** Сопоставить подключение в settings с адресом учебного репозитория. **Проверка результата и задача зрителя.** Отличить настройку транспорта от успешной публикации.

**Граница.** Для сетевых действий нужна авторизация на стороне SCM.

`#/settings` · `#/projects/:projectId/settings`
 `GET /api/settings/scm-providers` ·  `POST /api/settings/scm-providers` ·  `PATCH /api/projects/{projectId}`

Код и первичные материалы. [ProjectService.java, L95](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/project/ProjectService.java).

<a id="f-integration-external"></a>

### F-INTEGRATION-EXTERNAL · External Gate и внешний CI

У external_gate есть проектный адаптер, preflight, отправка и принимаемый callback. Реализованы провайдеры Jenkins и GitLab. [C-INTEGRATION-EXTERNAL](sources.json)

**Условия.** Выбранный учебный адаптер, доступный внешний CI и разрешённый обратный адрес. **Действие.** Проверить привязку, найти dispatch и связать callback с нужным гейтом. **Проверка результата и задача зрителя.** Показать, кто проводит проверку и кто выбирает дальнейший переход.

**Граница.** Проверка соединения или настройка адаптера не доказывают выполнение CI job.

`#/settings` · `#/projects/:projectId/settings`
 `POST /api/projects/{projectId}/external-gates/adapters` ·  `GET /api/external-gates/providers` ·  `GET /api/runs/external-gate-preflight` ·  `GET /api/external-gates/executions/{executionId}/exchanges` ·  `POST /api/external-gates/callback/{providerType}`

Код и первичные материалы. [JenkinsExternalGateProvider.java, L31](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/externalgate/jenkins/JenkinsExternalGateProvider.java) · [GitLabExternalGateProvider.java, L32](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/externalgate/gitlab/GitLabExternalGateProvider.java).

<a id="f-integration-webhook"></a>

### F-INTEGRATION-WEBHOOK · Исходящие уведомления по событиям

Для проекта настраиваются outbound webhooks, а для Run можно запросить сохранённые записи отправки. [C-INTEGRATION-WEBHOOK](sources.json)

**Условия.** Учебный проект и разрешённый получатель. **Действие.** Связать событие с записью доставки в истории Run. **Проверка результата и задача зрителя.** Понять, что было отправлено во внешнюю систему.

**Граница.** Запись намерения и приём письма адресатом требуют разных свидетельств.

`#/projects/:projectId/settings`
 `GET /api/projects/{projectId}/webhooks/outbound` ·  `POST /api/projects/{projectId}/webhooks/outbound` ·  `GET /api/runs/{runId}/outbound-records`

Код и первичные материалы. [AfterCommitHookDispatcher.java, L16](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/webhook/service/AfterCommitHookDispatcher.java).

<a id="f-integration-notify"></a>

### F-INTEGRATION-NOTIFY · Пример отдельного получателя уведомлений

В upstream поставлен самостоятельный Python-сервис уведомлений с обработчиком webhook и конфигурацией маршрутизации получателям. [C-INTEGRATION-NOTIFY](sources.json)

**Условия.** Отдельно настроенный синтетический получатель. **Действие.** Сопоставить тип события и правило адресации. **Проверка результата и задача зрителя.** Определить, где заканчивается доставка HGSDLC.

**Граница.** Внешняя отправка не проверялась. Сам модуль не означает штатную рассылку в любой установке.

`#/projects/:projectId/settings`
 `GET /api/projects/{projectId}/webhooks/outbound`

Код и первичные материалы. [server.py, L72](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/notifications/server.py) · [README.md, L83](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/notifications/README.md).

<a id="f-integration-ticket"></a>

### F-INTEGRATION-TICKET · Получение задачи через MCP

Пример ticket-over-mcp передаёт номер тикета из env в инструкцию для get_ticket, сохраняет результат и предусматривает human_approval. [C-INTEGRATION-TICKET](sources.json)

**Условия.** Пример Flow и MCP demo-ticket, известный ticket_number. **Действие.** Прочитать контракт примера и сопоставить аргументы с выходом Flow. **Проверка результата и задача зрителя.** Объяснить границу ответственности внешнего трекера.

**Граница.** Демонстрационный get_ticket не подтверждает поставку встроенного Jira или автоматический выбор тикета.

`#/flows/:flowId` · `#/projects/:projectId/settings`
 `POST /api/runs/mcp-preflight`

Код и первичные материалы. [FLOW.yaml, L23](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/docs/aidlc/flows/ticket-over-mcp/1.0/FLOW.yaml).
