# Проекты и репозитории

**Кому пригодится.** Администратор, Team Lead, разработчик, владелец продукта. **Связанные понятия области.** Project, Team, Repository, LaunchProfile.

Карточки дают путь проверки и идею кадра. Доступность результатов каждого действия на стенде определяет поле `verification_status` в [индексе](index.json). Поле `evidence` соответствующего Claim в [реестре](sources.json) содержит пути и строки в закреплённом исходном коде. Инструкции допускают подготовку только на синтетических данных.

<a id="f-project-create"></a>

### F-PROJECT-CREATE · Создание и жизненный цикл проекта

ProjectService создаёт, читает, обновляет, архивирует и восстанавливает проект. [C-PROJECT-CREATE](sources.json)

**Условия.** Команда, права на создание и параметры учебного проекта. **Действие.** Создать проект и прочитать его по ID. **Проверка результата и задача зрителя.** Получить общую область работы для запусков команды.

**Граница.** Архивирование и удаление требуют раздельных условий.

`#/projects`
 `POST /api/projects` ·  `GET /api/projects/{projectId}` ·  `POST /api/projects/{projectId}/archive` ·  `POST /api/projects/{projectId}/restore`

Код и первичные материалы. [ProjectService.java, L82](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/project/ProjectService.java).

<a id="f-project-repos"></a>

### F-PROJECT-REPOS · Несколько репозиториев и псевдонимы

ProjectService нормализует привязки репозиториев и проверяет их связь с SCM-провайдером при создании и изменении. [C-PROJECT-REPOS](sources.json)

**Условия.** Проект, разрешённые учебные репозитории и алиасы. **Действие.** Сопоставить репозитории проекта с именами в Flow. **Проверка результата и задача зрителя.** Понять, где искать файлы каждого checkout.

**Граница.** Изменение списка не подтверждает фактический clone.

`#/projects/:projectId/settings`
 `PATCH /api/projects/{projectId}` ·  `GET /api/projects/{projectId}`

Код и первичные материалы. [ProjectService.java, L153](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/project/ProjectService.java).

<a id="f-project-rules"></a>

### F-PROJECT-RULES · Инструкции проекта

Правила хранятся на уровне проекта. API отдаёт их, шаблон провайдера и принимает обновление. [C-PROJECT-RULES](sources.json)

**Условия.** Право редактировать выбранный проект. **Действие.** Открыть настройки и проверить текст правила для провайдера. **Проверка результата и задача зрителя.** Различить инструкцию агенту и исполняемую проверку.

**Граница.** Подчинение конкретной модели инструкции требует проверки запуска.

`#/projects/:projectId/settings`
 `GET /api/projects/{projectId}/rules` ·  `GET /api/projects/{projectId}/rules/templates/{provider}` ·  `PATCH /api/projects/{projectId}/rules`

Код и первичные материалы. [ProjectRulesTemplateService.java, L15](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/project/ProjectRulesTemplateService.java).

<a id="f-project-commit"></a>

### F-PROJECT-COMMIT · Авторство коммита и шаблоны публикации

Настройки проекта содержат режим идентичности автора gate-коммита и отдельные шаблоны публикации. [C-PROJECT-COMMIT](sources.json)

**Условия.** Проект с правом настройки. **Действие.** Прочитать commit-settings и publication-templates. **Проверка результата и задача зрителя.** Установить правила формирования метаданных результата.

**Граница.** Сохранение шаблона не подтверждает создание PR.

`#/projects/:projectId/settings`
 `GET /api/projects/{projectId}/commit-settings` ·  `PATCH /api/projects/{projectId}/commit-settings` ·  `GET /api/projects/{projectId}/publication-templates` ·  `PUT /api/projects/{projectId}/publication-templates`

Код и первичные материалы. [ProjectCommitSettingsService.java, L30](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/project/ProjectCommitSettingsService.java).

<a id="f-project-profile"></a>

### F-PROJECT-PROFILE · Профили запуска и интерфейс владельца продукта

Проект сохраняет launch profile с разрешением product-owner-access. Запуск из него имеет отдельный endpoint. [C-PROJECT-PROFILE](sources.json)

**Условия.** Опубликованный допустимый Flow, профиль и доступ пользователя. **Действие.** Выбрать разрешённый профиль и передать задачу. **Проверка результата и задача зрителя.** Разделить настройку сценария и ввод задачи владельцем.

**Граница.** Доступ проверяется для выбранного профиля и проекта.

`#/projects/:projectId/settings` · `#/product-pipeline`
 `PUT /api/projects/{projectId}/launch-profiles` ·  `PUT /api/projects/{projectId}/launch-profiles/{profileId}/product-owner-access` ·  `POST /api/projects/{projectId}/launch-profiles/{profileId}/runs` ·  `GET /api/launch-profiles/search` ·  `GET /api/product-pipeline/flows`

Код и первичные материалы. [ProjectLaunchProfileService.java, L311](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/project/service/ProjectLaunchProfileService.java).
