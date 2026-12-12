# Участие человека

**Кому пригодится.** Владелец продукта, разработчик, аналитик, QA. **Связанные понятия области.** Run, GateInstance, решение, участник команды.

Карточки дают путь проверки и идею кадра. Доступность результатов каждого действия на стенде определяет поле `verification_status` в [индексе](index.json). Поле `evidence` соответствующего Claim в [реестре](sources.json) содержит пути и строки в закреплённом исходном коде. Инструкции допускают подготовку только на синтетических данных.

<a id="f-gate-inbox"></a>

### F-GATE-INBOX · Очередь гейтов и доступ

API выдаёт входящие задания, гейты конкретного Run и текущий гейт. Режим запуска участвует в решении об открытии или пропуске гейта. [C-GATE-INBOX](sources.json)

**Условия.** Вошедший пользователь с доступом к запуску. **Действие.** Открыть очередь, перейти в задание, сверить Run и роль. **Проверка результата и задача зрителя.** Понять, кто сейчас может продолжить работу.

**Граница.** Наличие маршрута не гарантирует наличие доступного задания.

`#/gates-inbox`
 `GET /api/gates/inbox` ·  `GET /api/runs/{runId}/gates/current` ·  `GET /api/runs/{runId}/gates`

Код и первичные материалы. [RunGateOrchestrationService.java, L98](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/execution/service/RunGateOrchestrationService.java).

<a id="f-gate-approve"></a>

### F-GATE-APPROVE · Прямое согласование

Решение approve принимается для текущего human_approval с проверками контекста и роли и применяет переход сценария. [C-GATE-APPROVE](sources.json)

**Условия.** Открытый approval, разрешённая роль и фаза. **Действие.** Проверить результат, согласовать и прочитать следующий шаг. **Проверка результата и задача зрителя.** Связать решение человека с движением Run.

**Граница.** Обычный approval gate поддерживает Rework для возврата. Reject публикационной заявки относится к каталогу.

`#/gate-approval`
 `POST /api/gates/{gateId}/approve` ·  `POST /api/runtime/gates/{gateId}/approve` ·  `GET /api/runs/{runId}/gates/current`

Код и первичные материалы. [GateDecisionService.java, L197](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/execution/service/GateDecisionService.java) · [GateDecisionPolicyService.java, L91](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/execution/support/GateDecisionPolicyService.java).

<a id="f-gate-input"></a>

### F-GATE-INPUT · Ввод данных человеком

Human input использует submit-input, allowed_roles и собственный контракт выходного артефакта. [C-GATE-INPUT](sources.json)

**Условия.** Run в human_input и допустимая роль. **Действие.** Ввести значение или отредактировать предусмотренный артефакт, отправить и проверить следующий узел. **Проверка результата и задача зрителя.** Убедиться, что введённые данные перешли дальше.

**Граница.** Submit отличается от принятия результата в human_approval.

`#/gate-input`
 `POST /api/gates/{gateId}/submit-input` ·  `GET /api/runtime/gates/{gateId}/permissions`

Код и первичные материалы. [GateDecisionService.java, L143](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/execution/service/GateDecisionService.java) · [node-human-input-gate.schema.json, L36](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/resources/schemas/node-human-input-gate.schema.json).

<a id="f-gate-rework"></a>

### F-GATE-REWORK · Возврат на доработку

Контракт request-rework передаёт инструкцию для повторной работы. Сервис разрешает план доработки и выполняет возврат. [C-GATE-REWORK](sources.json)

**Условия.** Открытый гейт и допустимый on_rework. **Действие.** Зафиксировать замечание, политику изменений и сессии, запросить доработку. **Проверка результата и задача зрителя.** Сопоставить новый заход в узел с исходным замечанием.

**Граница.** Повтор ограничен конфигурацией перехода и состоянием гейта.

`#/gate-input` · `#/gate-approval`
 `POST /api/gates/{gateId}/request-rework` ·  `POST /api/runtime/gates/{gateId}/request-rework`

Код и первичные материалы. [GateDecisionPolicyService.java, L141](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/execution/support/GateDecisionPolicyService.java) · [GateDecisionService.java, L281](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/execution/service/GateDecisionService.java).

<a id="f-gate-takeover"></a>

### F-GATE-TAKEOVER · Ручная правка в браузере или IDE

Режим takeover имеет операции start и continue. Платформа проверяет состояние при завершении, а код в браузере сохраняется отдельным API. [C-GATE-TAKEOVER](sources.json)

**Условия.** Открытый допускающий takeover гейт и рабочий каталог. Для IDE нужен доступ к учебной ветке. **Действие.** Начать ручную доработку, внести правку и вернуться к согласованию. **Проверка результата и задача зрителя.** Показать, что изменение сделал участник, и определить итоговое решение.

**Граница.** IDE-режим задействует удалённый Git. Полный цикл проверяется отдельно от browser editing.

`#/gate-approval` · `#/human-gate`
 `POST /api/gates/{gateId}/takeover/start` ·  `POST /api/gates/{gateId}/takeover/continue` ·  `PUT /api/runs/{runId}/file`

Код и первичные материалы. [HumanTakeoverService.java, L220](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/execution/service/HumanTakeoverService.java).

<a id="f-gate-multi"></a>

### F-GATE-MULTI · Несколько ролевых ревьюеров

У assignee и reviewer-слотов разные полномочия. Запуск review cycle, вердикт роли, комментарий и финализация обрабатываются отдельно. [C-GATE-MULTI](sources.json)

**Условия.** Approval с assignee и уникальными reviewer-ролями, несколько учебных участников. **Действие.** Начать ревью и сопоставить решения каждого слота с исходным вердиктом. **Проверка результата и задача зрителя.** При расхождении найти заключительное решение assignee.

**Граница.** Комментарий не занимает слот. Для проверки нужны отдельные сессии каждой роли.

`#/gate-approval`
 `POST /api/runtime/gates/{gateId}/start-review` ·  `POST /api/runtime/gates/{gateId}/review-decision` ·  `POST /api/runtime/gates/{gateId}/review-comments` ·  `POST /api/runtime/gates/{gateId}/review-comments/{commentId}/replies`

Код и первичные материалы. [GateReviewService.java, L151](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/execution/service/GateReviewService.java) · [GateReviewFinalizationService.java, L32](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/execution/service/GateReviewFinalizationService.java).

<a id="f-gate-clarify"></a>

### F-GATE-CLARIFY · Уточнение внутри AI-попытки

Специальный clarification gate сохраняет вопрос и принимает ответ, который используется в продолжении AI-попытки. [C-GATE-CLARIFY](sources.json)

**Условия.** Узел с включённым clarification, реальный ожидающий вопрос. **Действие.** Ответить на вопрос и сопоставить ответ с той же попыткой. **Проверка результата и задача зрителя.** Отличить запрос уточнения от заранее заданного human_input.

**Граница.** Форма настройки не подтверждает, что агент запросил уточнение.

`#/gate-clarification`
 `GET /api/gates/{gateId}/clarification` ·  `POST /api/gates/{gateId}/answer-clarification`

Код и первичные материалы. [AiClarificationGateService.java, L142](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/execution/service/AiClarificationGateService.java) · [AiNodeExecutionService.java, L280](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/execution/service/AiNodeExecutionService.java).

<a id="f-gate-chat"></a>

### F-GATE-CHAT · Обсуждение текущего результата с ассистентом

API для конкретного gate читает историю и модели и поддерживает поток ответа по вопросу. [C-GATE-CHAT](sources.json)

**Условия.** Гейт с доступом к данным и настроенный агент. **Действие.** Выбрать контекст гейта и задать вопрос по его результату. **Проверка результата и задача зрителя.** Отделить ответ в чате от формального решения по гейту.

**Граница.** Ответ требует модели, отдельные действия подчинены правам.

`#/run-console` · `#/gate-approval` · `#/human-gate`
 `GET /api/gates/{gateId}/chat` ·  `GET /api/gates/{gateId}/chat/models` ·  `POST /api/gates/{gateId}/ask/stream`

Код и первичные материалы. [GateAskService.java, L62](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/execution/service/GateAskService.java).
