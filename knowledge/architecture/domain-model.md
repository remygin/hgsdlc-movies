# От команды до конкретного решения

В учебном примере команда владеет проектом, автор настраивает версию сценария, участник передаёт задачу. Чтобы получить проверяемый ответ на вопрос «что произошло?», открывают Run, находят попытку шага и проверяют связанное решение или версию файла. При повторном прохождении того же узла номер попытки меняется. [A-IDENTITY, A-GRAPH, A-CREATE, A-ENTITY, A-ARTIFACT](sources.json)

```mermaid
flowchart LR
    T[Команда] --> P[Проект с репозиториями]
    F[Версия сценария] -->|снимок| R[Запуск задачи]
    P --> R
    R --> N[Попытка узла]
    N --> G[Открытый gate]
    G --> D[Решение участника]
    D -->|продолжение или возврат| N
    N --> A[Версия артефакта]
```

## Реальные записи и ссылки

На схеме показаны логические связи по идентификаторам. Имена сущностей соответствуют коду. У исторической версии артефакта поле nodeExecutionId может быть пустым. Узлы и переходы определены внутри YAML и снимка. [A-STORE, A-GRAPH, A-REPO, A-ENTITY](sources.json)

```mermaid
erDiagram
    Team o|--o{ User : teamId
    Team ||--o{ Project : teamId
    Project ||--o{ ProjectRepositoryEntity : projectId
    Project ||--o{ RunEntity : projectId
    FlowVersion ||..o{ RunEntity : canonicalName_and_snapshot
    RunEntity ||--o{ RunRepositoryEntity : runId
    RunEntity ||--o{ NodeExecutionEntity : runId
    NodeExecutionEntity ||--o{ GateInstanceEntity : nodeExecutionId
    GateInstanceEntity ||--o| GateReviewCycleEntity : gateId
    GateReviewCycleEntity ||--o{ GateReviewSlotEntity : reviewCycleId
    RunEntity ||--o{ ArtifactVersionEntity : runId
    NodeExecutionEntity o|--o{ ArtifactVersionEntity : nodeExecutionId
    Project ||--o{ RunScheduleEntity : projectId
    RunScheduleEntity o|--o{ RunEntity : scheduleId
```

## Каталог сущностей

Адреса ниже относятся к компонентам на исследуемом SHA. Метки UI и доступность действий для конкретной роли проверяют на стенде. Профессиональные роли в учебном брифе и системные роли доступа сопоставляйте отдельно. [A-SCREENS, A-IDENTITY, A-API](sources.json)

| Понятие и реализация | Свойства и место в процессе | Операция, участник и ограничение | Раздел UI и источник |
| --- | --- | --- | --- |
| User, Team | У пользователя teamId, globalRole, teamRole, enabled. У команды имя, статус и флаг defaultTeam. | Администратор управляет составом. Приложение при обращении проверяет право на конкретный объект. | /users · A-IDENTITY |
| Project | teamId, status, правила подготовки, SCM, связь с последним Run | Участник с правом редактирования настраивает проект. Старт требует ACTIVE. | /projects, /projects/:projectId/settings · A-IDENTITY, A-CREATE |
| ProjectRepositoryEntity → RunRepositoryEntity | Alias, URL и defaultBranch у проекта, выбор и workBranch у запуска | Автор запуска выбирает репозитории. При нескольких alias соответствие сверяется со ссылками Flow. | Настройки проекта, параметры и Git-результат Run · A-REPO |
| Workflow → FlowVersion | flowId объединяет версии, canonicalName адресует flowId@version. Поля flowYaml, status, lifecycleStatus, resourceVersion | Конфигуратор сохраняет, отправляет на публикацию и при необходимости делает следующую версию. | /flows, /flow-editor, /requests · A-GRAPH, A-DRAFT, A-PUBLISH |
| NodeModel и HandlerConfig | Идентификатор и вид узла, набор handlers, transition у обработчика | Автор связывает узлы. Для AI с dynamic результат выбирает имя объявленного handler. | Редактор Flow · A-GRAPH, A-ROUTE |
| Execution → RunEntity | projectId, flowCanonicalName, flowSnapshotJson, featureRequest, currentNodeId, status, workspaceRoot | Уполномоченный участник запускает задачу. После остановки/ошибки доступны только допустимые для состояния операции. | /run-launch, /run-console · A-CREATE, A-RUNSTATES |
| Step Execution → NodeExecutionEntity | runId, nodeId, nodeKind, attemptNo, status, summary, времена и ошибка | Runtime создаёт попытку. Оператор сверяет конкретные попытку, журнал и переход в аудите. | Консоль, /audit-runtime, /audit-agent · A-STEP, A-SIGNALS |
| Human Gate → GateInstanceEntity | runId, nodeExecutionId, assigneeRole, payload, status, openedAt и closedAt | Ввод закрывается submit. Решению approval соответствуют свои действия и версия gate. | /gates-inbox, /gate-input, /gate-approval · A-OPEN, A-DECISION |
| Review → GateReviewCycleEntity, GateReviewSlotEntity | Gate, исходный verdict, инициатор, слоты reviewerRole, выбор и комментарии | Ответственный открывает цикл, рецензенты занимают свои слоты. Расхождение требует финального решения ответственного. | Экран human approval · A-REVIEW, A-ENTITY |
| Decision | В ревью GateReviewVerdict имеет APPROVE/REWORK. У Run зафиксированы gate, переход и audit. Заявка публикации имеет собственное решение. | Владелец решения проверяет версию и состояние. Одно поле статуса не заменяет историю голосов. | /gate-approval, /audit-review; отдельно /requests · A-REVIEW, A-DECISION, A-PUBLISH |
| Artifact → ArtifactVersionEntity | runId, artifactKey, scope PROJECT/RUN, путь, versionNo, checksum и связь с попыткой | Runtime проверяет выход и регистрирует версию. Создатель Flow задаёт требуемую политику проверки. | /artifacts и конкретный Run · A-ARTIFACT |
| Skill → SkillVersion | Версионированный пакет, источник содержимого, canonicalName и совместимость с агентом | Конфигуратор подключает ссылку к узлу, runtime готовит контекст. Наличие ссылки ещё не подтверждает использование. | /skills, AI-узел · A-CATALOG |
| Subagent → SubagentVersion | Определение и версия вспомогательного агента, формат зависит от Coding Agent | Автор выбирает определение. Факт делегирования проверяют в событиях конкретного агентного хода. | /subagents, AI-узел · A-CATALOG, A-LIMITS |
| MCP → McpServerSettingEntity | canonicalName, projectId, enabled, transport STDIO/HTTP, параметры и требования среды | Пользователь с правами на глобальные/проектные настройки регистрирует сервер, runtime разрешает ссылки для Run. | /settings, настройки проекта, AI-узел · A-MCP, A-API |
| Coding Agent → стратегия и ACP-сессия | Код стратегии у Flow, выбранная модель и session ID у попытки; доступность CLI зависит от среды | Runtime вызывает bridge. Конфигуратор проверяет соответствие модели и подключённых ресурсов. | Настройки и параметры Run · A-AGENT, A-PROVIDERS |
| Benchmark → определение / прогон | Таблица benchmarks хранит конфигурацию, basketId и resourceVersion, benchmark_runs — снимок отдельного прогона | Оператор создаёт/обновляет определение и запускает сравнение. Исторический прогон сохраняет отдельный ID. | /benchmark/:benchmarkId, /benchmark/runs/:runId · A-BENCH |
| Test basket / case | Basket задаёт projectId, referenceFlow, aliases; BasketCase ссылается на sourceRunId; CaseView отдельного прогона имеет candidateRunUuid | Оператор набирает пригодные исходные Run. Сервис сверяет health и manifest при старте. | Создание Benchmark, карточка кейса · A-BENCH, A-ENTITY |
| Judge → сервис и evaluation | Модель, инструкция, schema, evidence и попытка оценки. Вычисленная рекомендация и пользовательское решение сохраняются отдельно. | Judge запускает выделенный ACP-ход. Проверка структуры результата не доказывает правильность оценки. | Кейс и отчёт Benchmark · A-JUDGE |
| Schedule → RunScheduleEntity | projectId, flowCanonicalName, cronExpr, timezone, nextFireAt, lastRunId, overlapStrategy | Уполномоченный пользователь создаёт, ставит на паузу и возобновляет. ACTIVE запускается диспетчером при подходящем окне. | /schedule · A-SCHEDULE |

Для модели состояний воспользуйтесь [жизненными циклами](lifecycle-models.md), для сверки путей, свойств и ролей — [реестром утверждений](sources.json).
