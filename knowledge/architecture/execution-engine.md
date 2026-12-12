# Путь запроса в runtime

Номер в таблице соответствует операции исследования. Все строки описывают код закреплённой ревизии. Для ролика об успешной операции дополнительно требуется доказательство связанного запуска. Откройте [реестр](sources.json) по ID в правом столбце, чтобы получить файлы, символы и условия проверки.

| № | Вход | Что происходит и что проверить на выходе | Claim |
| --- | --- | --- | --- |
| 1 | Редактор вызывает POST /api/flows/{flowId}/save | FlowController → FlowService.doSave → парсер и валидатор → запись FlowVersion. Сверить canonicalName, DRAFT и изменившийся resourceVersion. При устаревшем resourceVersion найден конфликт. | A-DRAFT |
| 2 | Save с publish=true | Валидация публикации и ссылок → прямая ветка привилегированного team scope либо PublicationRequest → публикация в каталоге → фиксация PUBLISHED после допустимого результата. Проверить commit/sourceRef, состояние ожидания или ошибку. | A-PUBLISH |
| 3 | POST создания запуска | RunCreationFacade → prepareRun → проверки проекта, Flow, веток, env, моделей и MCP → persist снимка и записей по репозиториям → dispatch после commit. Сверить run ID и origin; рабочая папка готовится перед выполнением. | A-CREATE, A-REPO |
| 4 | Worker берёт currentNodeId | RunStepService.executeCurrentNode находит узел в snapshot. Capacity gate может отложить AI в QUEUED. После допуска создаётся NodeExecution и выбирается NodeExecutorPort. | A-STEP |
| 5 | AI-узел объявил ресурсы | Снимки запуска и ссылки ноды → разрешение контекста и файлов → подготовка параметров MCP/агента и prompt package. Сверить происхождение, режим transfer и итоговый пакет конкретной попытки. | A-CONTEXT, A-CATALOG, A-MCP |
| 6 | Выполнение AI | AiNodeExecutionService.invokeAgentTurn → AcpRuntimePort.executeNodeTurn → AcpRuntimeAdapter → bridge. Результат и сообщения привязаны к попытке и режиму сессии. | A-AGENT, A-PROVIDERS |
| 7 | Объявлены выходы | NodeExecutionSupportService передаёт снимки исходного состояния, политику попытки и флаги проверки в ArtifactMaterializer. Проверить фактический файл, scope, ключ и checksum. | A-ARTIFACT |
| 8 | Handler выбрал transition | RunStepService.applyTransition проверяет наличие цели в snapshot; транзакционный сервис обновляет текущую ноду и журнал перехода. Проверить идентификаторы source, попытки и следующего узла. | A-ROUTE |
| 9 | Human Input / Approval | skipOrOpenGate применяет gate mode. Для требуемого gate создаёт GateInstance и сохраняет WAITING_GATE; для пропуска применяет auto_on_submit/auto_on_approve. | A-OPEN |
| 10 | Участник отправил ввод или решение | Для input отдельно валидируются поля/артефакты и выполняется on_submit. Для approval проверяются права, ожидаемая версия и заключение; итог закрывает соответствующий gate. | A-DECISION, A-REVIEW |
| 11 | Запрошен Rework | GateDecisionService проверяет допустимый возврат и параметры изменения, orchestration возвращает текущую линию к целевой ноде. История попыток остаётся доступной; следующий результат имеет новую попытку. | A-REWORK |
| 12 | Начат Takeover | HumanTakeoverService переводит Run и gate в режим ручной работы. Результат IDE проходит проверку Git. При завершении можно подтвердить и перейти дальше либо вернуться на gate для решения. | A-TAKEOVER |
| 13 | У AI включён dynamic | resolveRoute читает route из step summary и находит handler. Для незаданного или неизвестного маршрута — TRANSITION_NOT_FOUND. Для настроенного цикла учитывается maxLoopCount. | A-ROUTE |
| 14 | Достигнут terminal | RunGateOrchestrationService сверяет переходы и событие give-up. При исходе ошибки завершает FAILED; успешный маршрут переводит в WAITING_PUBLISH и отправляет на публикацию. | A-RESULT |
| 15 | Подготовка результата | RunPublishService/PublishPipelineTxService обновляют этапы публикации. Проверить статус каждого репозитория, PR и ожидание merge для соответствующего режима, затем общий Run. | A-RESULT, A-REPO |
| 16 | Старт определения Benchmark | Сервис фиксирует basket/config и проверяет исходники. Диспетчер создаёт кандидата, собирает evidence и запускает судью; схема контролирует форму ответа. Рекомендация и решение человека адресуются отдельно. | A-BENCH, A-JUDGE |
| 17 | Наступило окно Schedule | DispatchJob выбирает due-кандидатов. RunScheduleService проверяет окно и пересечение, сохраняет lastRunId или причину ошибки, ставит запуск после commit и вычисляет следующий срок по cron и timezone. | A-SCHEDULE |

## Внутренний цикл шага

```mermaid
flowchart LR
    R[Run и снимок] --> W[RunStepService]
    W --> C{Тип ноды}
    C --> AI[AI / ACP]
    C --> Cmd[Command]
    C --> Gate[Human gate]
    C --> Ext[External gate]
    C --> End[Terminal]
    AI --> V[Проверки выхода и routing]
    Cmd --> V
    V --> Tx[Транзакция перехода]
    Tx --> W
    Gate --> Wait[Ожидание решения]
    Ext --> External[Ожидание внешнего итога]
    End --> Pub[Завершение или публикация]
```

## Одна попытка и человеческое решение

```mermaid
sequenceDiagram
    actor U as Участник
    participant H as REST и RunLifecycle
    participant DB as БД
    participant W as RunStepService
    participant A as ACP bridge
    U->>H: Создать Run
    H->>DB: Параметры, снимок Flow и репозитории
    H->>W: Запустить после commit
    W->>DB: Создать попытку AI
    W->>A: Prompt, модель, параметры сессии
    A-->>W: Результат хода
    W->>DB: Проверенный переход к human_approval
    W->>DB: GateInstance и WAITING_GATE
    U->>H: Approve с ожидаемой версией
    H->>DB: Решение и переход
    H->>W: Продолжить исполнение
```

Последовательность иллюстрирует путь с одним успешно завершившимся AI-шагом и обязательным approval. Ошибка проверки, ожидание capacity, запрос уточнения или rework меняют последовательность. Схема кодовой ветки подходит для Explainer. При записи Tutorial нужны переданный prompt и фактический итог именно этого Run. [A-STEP, A-AGENT, A-OPEN, A-DECISION](sources.json)
