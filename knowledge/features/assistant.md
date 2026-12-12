# Контекстный ассистент

**Кому пригодится.** Пользователь платформы, автор сценария. **Связанные понятия области.** User, Conversation, Message, Proposal.

Карточки дают путь проверки и идею кадра. Доступность результатов каждого действия на стенде определяет поле `verification_status` в [индексе](index.json). Поле `evidence` соответствующего Claim в [реестре](sources.json) содержит пути и строки в закреплённом исходном коде. Инструкции допускают подготовку только на синтетических данных.

<a id="f-assistant-chat"></a>

### F-ASSISTANT-CHAT · Контекстный ассистент

Ассистент хранит разговоры и сообщения, предоставляет каталог моделей и поток ответа. PageContextResolver выбирает доменный контекст. [C-ASSISTANT-CHAT](sources.json)

**Условия.** Сессия пользователя и доступная модель для получения ответа. **Действие.** Открыть вопрос в контексте экрана и проверить историю. **Проверка результата и задача зрителя.** Сопоставить ответ с доступными данными страницы и логами.

**Граница.** Панель или история без ответа не подтверждает работу модели.

`#/flows/:flowId` · `#/overview`
 `POST /api/assistant/conversations` ·  `GET /api/assistant/conversations/{id}/messages` ·  `GET /api/assistant/conversations/{id}/chat/models` ·  `POST /api/assistant/conversations/{id}/chat/stream`

Код и первичные материалы. [AssistantOverlay.tsx, L11](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/frontend/src/domains/assistant/ui/AssistantOverlay.tsx) · [PageContextResolver.java, L10](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/assistant/service/PageContextResolver.java).

<a id="f-assistant-proposal"></a>

### F-ASSISTANT-PROPOSAL · Решения по предложениям ассистента

Хранящиеся предложения и pending proposals можно прочитать, а решение отправляется отдельным методом. События доступны через поток. [C-ASSISTANT-PROPOSAL](sources.json)

**Условия.** Предложение текущего пользователя, права редактора для изменения Flow. **Действие.** Прочитать предложение, принять или отклонить, проверить состояние редактора. **Проверка результата и задача зрителя.** Различить согласие на изменение и сохранённую опубликованную версию.

**Граница.** Требуется исходное предложение. Принятая правка черновика ещё требует сохранения и проверки.

`#/flows/:flowId`
 `GET /api/assistant/proposals/pending` ·  `POST /api/assistant/proposals/{id}/decide` ·  `GET /api/assistant/events`

Код и первичные материалы. [AssistantProposalService.java, L34](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/assistant/service/AssistantProposalService.java).
