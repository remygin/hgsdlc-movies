# Обзор и аналитика

**Кому пригодится.** Руководитель команды, инженерный менеджер, владелец продукта. **Связанные понятия области.** Team, Project, Run, период наблюдения.

Карточки дают путь проверки и идею кадра. Доступность результатов каждого действия на стенде определяет поле `verification_status` в [индексе](index.json). Поле `evidence` соответствующего Claim в [реестре](sources.json) содержит пути и строки в закреплённом исходном коде. Инструкции допускают подготовку только на синтетических данных.

<a id="f-analytics-team"></a>

### F-ANALYTICS-TEAM · Аналитика команд и участников

Сервис строит выборку запусков по периоду, команде и проекту. В результатах отдельно представлены покрытие данных о токенах, времени AI и ожидании человека. [C-ANALYTICS-TEAM](sources.json)

**Условия.** История запусков в выбранном периоде. **Действие.** Выбрать период и сопоставить метрику с её покрытием и исходными Run. **Проверка результата и задача зрителя.** Объяснить, что измерено и сколько наблюдений отсутствует.

**Граница.** Пустая выборка и отсутствующий замер различаются. Сводка не доказывает экономию команды.

`#/analytics`
 `GET /api/analytics/teams` ·  `GET /api/analytics/members/runs` ·  `GET /api/analytics/options`

Код и первичные материалы. [TeamAnalyticsService.java, L82](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/analytics/TeamAnalyticsService.java) · [TeamAnalyticsResult.java, L12](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/analytics/result/TeamAnalyticsResult.java).

<a id="f-analytics-project"></a>

### F-ANALYTICS-PROJECT · Автономность проекта

Сервис сравнивает проект по периодам и вычисляет признаки по снимку Flow, событиям гейтов и запускам. [C-ANALYTICS-PROJECT](sources.json)

**Условия.** Проект с историей. **Действие.** Сопоставить значения по Flow и периодам. **Проверка результата и задача зрителя.** Различить заложенное в граф и фактическое участие человека.

**Граница.** Смена состава задач меняет интерпретацию сравнения.

`#/analytics`
 `GET /api/analytics/projects/{projectId}/autonomy`

Код и первичные материалы. [ProjectAutonomyService.java, L62](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/application/project/ProjectAutonomyService.java).

<a id="f-analytics-overview"></a>

### F-ANALYTICS-OVERVIEW · Обзор работы

Отдельный маршрут и агрегирующий endpoint предоставляют сводку обзора. [C-ANALYTICS-OVERVIEW](sources.json)

**Условия.** Вход в платформу. **Действие.** Открыть обзор и затем перейти к исходному разделу. **Проверка результата и задача зрителя.** Найти отправную точку для проверки конкретного Run или гейта.

**Граница.** Содержимое сводки зависит от данных и прав.

`#/overview`
 `GET /api/overview`

Код и первичные материалы. [OverviewPage.tsx, L161](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/frontend/src/domains/overview/OverviewPage.tsx).

<a id="f-analytics-outcome"></a>

### F-ANALYTICS-OUTCOME · Проверка бизнес-гипотезы после поставки

Проверка эффекта после развёртывания обозначена авторами как направление развития. [C-ANALYTICS-OUTCOME](sources.json)

**Условия.** Нужны внешние бизнес-метрики и определение гипотезы. **Действие.** Открыть ограничения продукта и сравнить с показателями Run. **Проверка результата и задача зрителя.** Различить план и доступную аналитику процесса.

**Граница.** Срок появления и контракт будущего решения не указаны.

Отдельный маршрут UI не требуется
Источник вне REST приложения

Код и первичные материалы. [limitations.md, L22](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/docs/product/product-ru/limitations.md).
