# Жизненные циклы

У версий, запусков, попыток, согласований и benchmark свои наборы состояний. Перед пояснением подписи на экране укажите объект и ID. Стрелки показывают выбранные переходы, подтверждённые в коде. Разветвления зависят от прав и параметров.

## Версия Flow

По оси `FlowStatus` реализация использует два значения. Согласование, доставка в каталог и доступность жизненного цикла вынесены в отдельные поля `approvalStatus`, `publicationStatus` и `lifecycleStatus`. Запрос с ожиданием согласования может всё ещё иметь статус версии DRAFT. Новая версия и счётчик конкурентного редактирования resourceVersion служат разным целям. [A-GRAPH, A-DRAFT, A-PUBLISH](sources.json)

```mermaid
stateDiagram-v2
    [*] --> DRAFT: сохранение
    DRAFT --> DRAFT: правка или запрос публикации
    DRAFT --> PUBLISHED: финализация публикации
```

## Run

После выбора terminal движок проверяет историю переходов. Для успеха обработку продолжает публикация, в том числе в локальном режиме. Для ожидающего PR необходимо отдельно проверить исход по репозиториям. QUEUED имеет указанную причину, например ограничение активных ACP-процессов. Дополнительно существуют CANCELLED, CRASHED и WAITING_EXTERNAL_GATE; у восстановления и отмены собственные предусловия. [A-STEP, A-RESULT, A-RUNSTATES, A-RETRY](sources.json)

```mermaid
stateDiagram-v2
    [*] --> CREATED
    CREATED --> RUNNING: start
    RUNNING --> QUEUED: нет ACP capacity
    QUEUED --> RUNNING: возобновление
    RUNNING --> WAITING_GATE: открыт gate
    WAITING_GATE --> HUMAN_TAKEOVER: старт правки
    HUMAN_TAKEOVER --> WAITING_GATE: return_to_gate
    HUMAN_TAKEOVER --> RUNNING: approve_and_continue
    WAITING_GATE --> RUNNING: принято действие и переход
    RUNNING --> FAILED: terminal по маршруту ошибки
    RUNNING --> WAITING_PUBLISH: успешный terminal
    WAITING_PUBLISH --> PUBLISH_FAILED: ошибка публикации
    WAITING_PUBLISH --> AWAITING_MERGE: открыты PR
    WAITING_PUBLISH --> COMPLETED: публикация завершена
```

## Human Gate

У двух типов Human Gate разные входные состояния. При открытии новой попытки используется новый экземпляр gate. В multi-review завершившийся цикл сравнивает каждое решение с первоначальным вердиктом. Фоновая финализация применяет единый результат. Для одной операции важны версии gate/цикла и право конкретного пользователя. [A-OPEN, A-DECISION, A-REVIEW, A-REWORK, A-TAKEOVER](sources.json)

```mermaid
stateDiagram-v2
    [*] --> AWAITING_INPUT: human_input
    AWAITING_INPUT --> SUBMITTED: корректный ввод
    AWAITING_INPUT --> FAILED_VALIDATION: ошибка проверки
    FAILED_VALIDATION --> SUBMITTED: исправленный ввод
    [*] --> AWAITING_ASSIGNEE_DECISION: human_approval
    AWAITING_ASSIGNEE_DECISION --> APPROVED: решение ответственного
    AWAITING_ASSIGNEE_DECISION --> REWORK_REQUESTED: возврат
    AWAITING_ASSIGNEE_DECISION --> TAKEOVER_IN_PROGRESS: ручная правка
    TAKEOVER_IN_PROGRESS --> APPROVED: approve_and_continue
    TAKEOVER_IN_PROGRESS --> AWAITING_ASSIGNEE_DECISION: возврат в исходный gate
    AWAITING_ASSIGNEE_DECISION --> REVIEW_IN_PROGRESS: начат цикл
    REVIEW_IN_PROGRESS --> APPROVED: единое approve
    REVIEW_IN_PROGRESS --> REWORK_REQUESTED: единое rework
    REVIEW_IN_PROGRESS --> AWAITING_FINAL_ASSIGNEE_DECISION: расхождение
    AWAITING_FINAL_ASSIGNEE_DECISION --> APPROVED: финальное approve
    AWAITING_FINAL_ASSIGNEE_DECISION --> REWORK_REQUESTED: финальное rework
```

Пример стрелки возврата из takeover показан для gate, открытого из AWAITING_ASSIGNEE_DECISION. Сервис восстанавливает сохранённое исходное состояние. Для режима редактирования в IDE действуют проверки рабочей ветки и remote head.

## Benchmark

Определение Benchmark существует до старта, при launch создаётся конкретный benchmark_run. Его COMPLETED означает исчерпание активных кейсов. Один кейс при этом мог завершиться ошибкой. Для интерпретации нужны status каждого кейса, judge status, валидный evidence и итоговое решение пользователя. [A-BENCH, A-JUDGE](sources.json)

```mermaid
stateDiagram-v2
    [*] --> DRAFT: снимок конфигурации прогона
    DRAFT --> RUNNING: проверена корзина
    RUNNING --> COMPLETED: не осталось активных кейсов
    COMPLETED --> RUNNING: допустимый повтор оценки кейса
```

У кейса путь отдельный. Диспетчер обрабатывает PENDING/PREPARING, запускает кандидата и учитывает RUNNING/ASSISTANCE_REQUIRED. Завершившийся кандидат переходит к EVIDENCE_PENDING. Во время JUDGING обрабатывается отдельное состояние judge. EVIDENCE_FAILED и EVALUATION_FAILED требуют диагностики того этапа, который завершился ошибкой.
