# Автоматический запуск

**Кому пригодится.** DevOps, оператор, интегратор. **Связанные понятия области.** Project, Run, параметры запуска.

Карточки дают путь проверки и идею кадра. Доступность результатов каждого действия на стенде определяет поле `verification_status` в [индексе](index.json). Поле `evidence` соответствующего Claim в [реестре](sources.json) содержит пути и строки в закреплённом исходном коде. Инструкции допускают подготовку только на синтетических данных.

<a id="f-auto-schedule"></a>

### F-AUTO-SCHEDULE · Расписание запусков

Сервис поддерживает создание расписания, pause, resume и немедленную попытку. Диспетчер обрабатывает момент срабатывания и случаи пересечения. [C-AUTO-SCHEDULE](sources.json)

**Условия.** Проект, параметры допустимого запуска, cron и часовой пояс. **Действие.** Сохранить расписание, проверить ближайшее срабатывание и последующий Run. **Проверка результата и задача зрителя.** Отличить паузу расписания от отмены работающего Run.

**Граница.** Поведение зависит от overlap strategy и платформенного ограничения параллельности.

`#/schedule`
 `POST /api/run-schedules` ·  `GET /api/run-schedules` ·  `POST /api/run-schedules/{scheduleId}/pause` ·  `POST /api/run-schedules/{scheduleId}/resume` ·  `POST /api/run-schedules/{scheduleId}/trigger`

Код и первичные материалы. [RunScheduleDispatchJob.java, L17](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/execution/service/RunScheduleDispatchJob.java) · [RunScheduleOverlapStrategy.java, L7](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/domain/execution/RunScheduleOverlapStrategy.java).

<a id="f-auto-api"></a>

### F-AUTO-API · Внешний запуск с проектным доступом

Платформа предоставляет внешний endpoint запуска и управляет ключами API с привязками к проектам и отзывом. [C-AUTO-API](sources.json)

**Условия.** Разрешённый синтетический API-клиент, тестовый проект. **Действие.** Передать параметры запуска и проверить созданный Run в пределах проекта. **Проверка результата и задача зрителя.** Связать вызывающую систему с наблюдаемым запуском.

**Граница.** Сам endpoint не определяет, какую задачу нужно выбрать в трекере.

`#/settings`
 `POST /api/external/v1/runs/launch` ·  `POST /api/settings/api-keys` ·  `PUT /api/settings/api-keys/{id}/projects` ·  `POST /api/settings/api-keys/{id}/revoke`

Код и первичные материалы. [ApiKeyService.java, L24](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/auth/ApiKeyService.java).
