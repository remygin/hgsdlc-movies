# Администрирование и вход

**Кому пригодится.** Администратор платформы, дежурный инженер. **Связанные понятия области.** User, Team, Role, настройки среды.

Карточки дают путь проверки и идею кадра. Доступность результатов каждого действия на стенде определяет поле `verification_status` в [индексе](index.json). Поле `evidence` соответствующего Claim в [реестре](sources.json) содержит пути и строки в закреплённом исходном коде. Инструкции допускают подготовку только на синтетических данных.

<a id="f-admin-login"></a>

### F-ADMIN-LOGIN · Вход и текущий профиль

Локальная авторизация выдаёт сессию, а me возвращает вошедшего пользователя. [C-ADMIN-LOGIN](sources.json)

**Условия.** Активный синтетический пользователь. **Действие.** Войти и запросить профиль. **Проверка результата и задача зрителя.** Сопоставить идентификатор профиля с выбранной ролью.

**Граница.** Истечение сессии проверяется отдельно.

`#/login`
 `POST /api/auth/login` ·  `GET /api/auth/me` ·  `POST /api/auth/logout`

Код и первичные материалы. [LoginPage.tsx, L99](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/frontend/src/domains/auth/ui/LoginPage.tsx).

<a id="f-admin-oidc"></a>

### F-ADMIN-OIDC · Вход с внешним провайдером

Публичный конфиг включает OIDC при настроенном jwk-set-uri. После callback сервер разрешает профиль по JWT. [C-ADMIN-OIDC](sources.json)

**Условия.** Настроенный тестовый IdP и клиент. **Действие.** Прочитать config и пройти возврат с IdP. **Проверка результата и задача зрителя.** Различить тип входа и локально назначенный профиль.

**Граница.** Тестовый IdP требуется для проверки полного обмена.

`#/login` · `#/login/callback`
 `GET /api/auth/config`

Код и первичные материалы. [OidcUserResolver.java, L64](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/auth/oidc/OidcUserResolver.java).

<a id="f-admin-users"></a>

### F-ADMIN-USERS · Учебные пользователи и права

Административный API поддерживает создание пользователя, обновление и смену пароля. Отдельный метод возвращает каталог ролей. [C-ADMIN-USERS](sources.json)

**Условия.** Администратор и свободное учебное имя. **Действие.** Создать участника с ролью, открыть список. **Проверка результата и задача зрителя.** Найти участника и объяснить его область доступа.

**Граница.** Индивидуальные роли требуют раздельных сессий.

`#/users`
 `POST /api/admin/users` ·  `GET /api/admin/users` ·  `GET /api/auth/role-catalog`

Код и первичные материалы. [RoleCatalogService.java, L25](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/auth/RoleCatalogService.java).

<a id="f-admin-teams"></a>

### F-ADMIN-TEAMS · Команды

API команд поддерживает создание и изменение. Административный список и список команд пользователя имеют разные маршруты. [C-ADMIN-TEAMS](sources.json)

**Условия.** Администратор и уникальная учебная команда. **Действие.** Создать команду и открыть её карточку. **Проверка результата и задача зрителя.** Привязать проект и участника к нужной команде.

**Граница.** Список администратора шире пользовательского представления.

`#/users`
 `POST /api/admin/teams` ·  `PATCH /api/admin/teams/{teamId}` ·  `GET /api/admin/teams` ·  `GET /api/teams`

Код и первичные материалы. [AdminTeamController.java, L19](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/team/AdminTeamController.java).

<a id="f-admin-health"></a>

### F-ADMIN-HEALTH · Состояние и версия сервера

Сервер отдаёт health и сведения о версии приложения отдельными ответами. [C-ADMIN-HEALTH](sources.json)

**Условия.** Работающий учебный экземпляр. **Действие.** Сопоставить health, версию и SHA с lock. **Проверка результата и задача зрителя.** Установить, на каком бинарном файле воспроизводится действие.

**Граница.** Защищённый version требует сессии.

Отдельный маршрут UI не требуется
 `GET /api/health` ·  `GET /api/system/version`

Код и первичные материалы. [AppVersionController.java, L10](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/system/AppVersionController.java).

<a id="f-admin-settings"></a>

### F-ADMIN-SETTINGS · Параметры исполнения и каталога

API разделяет изменение runtime, источника каталога и repair каталога. [C-ADMIN-SETTINGS](sources.json)

**Условия.** Оператор, изолированное окружение. **Действие.** Открыть конфигурацию и сравнить наборы параметров. **Проверка результата и задача зрителя.** Определить, где задаются параметры агента и источник каталога.

**Граница.** Проверка чтения формы не подтверждает синхронизацию с SCM.

`#/settings`
 `GET /api/settings/runtime` ·  `PUT /api/settings/runtime` ·  `PUT /api/settings/catalog` ·  `PUT /api/settings/catalog/repair`

Код и первичные материалы. [SettingsPage.tsx, L2](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/frontend/src/domains/platform/settings/ui/SettingsPage.tsx).

<a id="f-admin-monitor"></a>

### F-ADMIN-MONITOR · Диагностика сервера

Оператор может получать метрики сервера, статус ACP-процессов, состояние очистки и поток app-логов. [C-ADMIN-MONITOR](sources.json)

**Условия.** Разрешение на платформенную диагностику. **Действие.** Сопоставить снимок сервера и поток событий. **Проверка результата и задача зрителя.** Отличить состояние сервера от состояния отдельного Run.

**Граница.** Системный поток может содержать частные данные.

`#/settings`
 `GET /api/runtime/server-state/metrics` ·  `GET /api/runtime/acp/processes` ·  `GET /api/runtime/workspace-cleanup` ·  `GET /api/app-logs/stream`

Код и первичные материалы. [AppLogsController.java, L36](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/settings/AppLogsController.java).

<a id="f-admin-cli"></a>

### F-ADMIN-CLI · Установка и управление процессом

В дистрибутиве есть пользовательский CLI для запуска и остановки приложения. [C-ADMIN-CLI](sources.json)

**Условия.** Совместимые Java и Node, отдельный каталог. **Действие.** Определить версию JAR и проверить управление процессом. **Проверка результата и задача зрителя.** Проверить компоненты перед первым входом.

**Граница.** Стенд Academy запускает JAR собственным инструментом.

Отдельный маршрут UI не требуется
Источник вне REST приложения

Код и первичные материалы. [commands.js, L39](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/cli/npm/hgsdlc-cli/lib/commands.js).

<a id="f-admin-cleanup"></a>

### F-ADMIN-CLEANUP · Очистка рабочего каталога и истории

Автоматическая очистка workspace и ручной purge запусков имеют отдельные сервисы и следствия для сохраняемой истории. [C-ADMIN-CLEANUP](sources.json)

**Условия.** Только расходуемая учебная база для эксперимента с очисткой. **Действие.** Прочитать параметры удержания и сверить область каждой операции. **Проверка результата и задача зрителя.** Спланировать доступность артефактов и источников бенчмарка.

**Граница.** Разрушительные операции не нужны для знакомства с настройками.

`#/settings`
 `GET /api/runtime/workspace-cleanup` ·  `POST /api/runs/purge`

Код и первичные материалы. [RunWorkspaceCleanupService.java, L48](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/execution/service/RunWorkspaceCleanupService.java) · [RunCleanupService.java, L41](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/execution/service/RunCleanupService.java).
