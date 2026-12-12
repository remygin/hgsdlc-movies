# Каталог экранов

В AppRoutes объявлены 48 path и один index. По прямым адресам или их конкретным экземплярам проверены **35 разных шаблонов**. На prod-профиле Playwright открыл 31 адрес. На e2e-профиле той же сборки сохранены 11 содержательных наблюдений: четыре новых шаблона с ID объектов и семь повторных адресов с параметрами. Ещё два кадра показывают заполненный контекст gate-input и gate-approval. Все 44 кадра локальны. Знаменатель 48 включает родительскую оболочку, wildcard и перенаправления.

Один URL может показать пустой список и детали конкретного запуска. Четыре пути ручных гейтов используют HumanGatePage и различаются входными параметрами. Три адреса редактора каждого каталожного типа также могут вести в один компонент с разными правами и контекстом. Всего у 42 маршрутных объявлений компонент страницы; это 33 различных компонентов страниц. Остальные объявления описывают оболочку и переходы.

**Чтение карточки.** S — ID адреса, UIO — первоначальный кадр, UID — наблюдение объекта на e2e, T-EDIT — проверка работы с открытым гейтом. Роль, профиль, время, локаль, разрешение, имя файла и контрольную сумму для двух обходов смотрите в локальных протоколах по адресам из [реестра наблюдений](../research/sources.json). Источником RU/EN пары в [карточке](screen-index.json) служит точный ключ локали на закреплённом SHA. Некоторые карточки имеют только редакционное название. Общий обход снимался на русском. Один элемент интерфейса может иметь английскую подпись в русской локали, например сообщение об отсутствии flowId.

Список полей разворачивается в JSON. Элемент формы или звёздочка говорят о представлении на экране. Валидация действия и серверные ограничения требуют отдельного результата. Отсутствие зафиксированного loading означает, что снимок сделан после загрузки. Приватные файлы доступны исследователю локально.

| Screen ID | Маршрут | Область | Наблюдавшиеся состояния |
| --- | --- | --- | --- |
| S-LOGIN | /login | Вход | UIO-LOGIN: Форма локального входа видна до аутентификации. 401 от /api/auth/me в этой сессии ожидаем. |
| S-LOGIN-CALLBACK | /login/callback | Возврат OIDC | screen · только код |
| S-ROOT | / | Оболочка авторизованной сессии | shell · только код |
| S-INDEX | (index) | Перенаправление | redirect · только код |
| S-OVERVIEW | /overview | Обзор | UIO-OVERVIEW: Счётчики, отсутствие открытых гейтов и недавних запусков. |
| S-ANALYTICS | /analytics | Аналитика | UIO-ANALYTICS: Две вкладки. Для выбранных команд показаны нулевые значения и пропуски метрик. |
| S-PROJECTS | /projects | Проекты | UIO-PROJECTS: Список проектов пуст. Интерфейс предлагает создать проект. |
| S-PROJECTS-PROJECTID-RULES | /projects/:projectId/rules | Перенаправление | redirect · только код |
| S-PROJECTS-PROJECTID-SETTINGS | /projects/:projectId/settings | Настройки проекта | UID-PROJECTS-PROJECTID-SETTINGS: Вкладки настроек существующего проекта и шаблоны коммитов. |
| S-FLOWS | /flows | Сценарии | UIO-FLOWS: Строк сценариев нет, показана подсказка о создании. |
| S-FLOWS-CREATE | /flows/create | Редактор сценария | UIO-FLOWS-CREATE: На новом графе индикатор «Ошибок: 5», доступен инспектор и переключение Граф / YAML. |
| S-FLOWS-FLOWID | /flows/:flowId | Редактор сценария | UID-FLOWS-FLOWID: Граф и настройки версии действительного Flow. |
| S-FLOW-EDITOR | /flow-editor | Редактор сценария | editor-alias · только код |
| S-RULES-WILDCARD | /rules/* | Перенаправление | redirect · только код |
| S-RULE-EDITOR | /rule-editor | Перенаправление | redirect · только код |
| S-SKILLS | /skills | Навыки | UIO-SKILLS: Список навыков пуст. |
| S-SKILLS-CREATE | /skills/create | Редактор навыка | UIO-SKILLS-CREATE: Редактор файлов и метаданные, обязательные поля помечены звёздочкой. |
| S-SKILLS-SKILLID | /skills/:skillId | Редактор навыка | UID-SKILLS-SKILLID: Предпросмотр конкретного SKILL.md и его метаданные. |
| S-SKILL-EDITOR | /skill-editor | Редактор навыка | editor-alias · только код |
| S-SUBAGENTS | /subagents | Субагенты | UIO-SUBAGENTS: Список субагентов пуст. |
| S-SUBAGENTS-CREATE | /subagents/create | Редактор субагента | UIO-SUBAGENTS-CREATE: Инструкции и обязательные метаданные нового субагента. |
| S-SUBAGENTS-SUBAGENTID | /subagents/:subagentId | Редактор субагента | UID-SUBAGENTS-SUBAGENTID: Инструкция существующего субагента и его метаданные. |
| S-SUBAGENT-EDITOR | /subagent-editor | Редактор субагента | editor-alias · только код |
| S-REQUESTS | /requests | Заявки на публикацию | UIO-REQUESTS: Заголовки таблицы заявок и нулевые счётчики. |
| S-RUN-LAUNCH | /run-launch | Запуск | UIO-RUN-LAUNCH: Форма запуска ожидает выбора сценария. Значения режима видны, задача ещё не запущена. |
| S-RUN-CONSOLE | /run-console | Консоль запусков | UIO-RUN-CONSOLE: Счётчики списка запусков равны нулю. · UID-RUN-CONSOLE: Для Run видны Completed, debug и terminal-done. |
| S-SCHEDULE | /schedule | Запуск по расписанию | UIO-SCHEDULE: Пустая таблица с колонками Cron, перекрытия и времени следующего срабатывания. |
| S-SETTINGS | /settings | Настройки | UIO-SETTINGS: Открылась вкладка рантайма. Запрос каталога моделей вернул 503. |
| S-GATES-INBOX | /gates-inbox | Очередь гейтов | UIO-GATES-INBOX: Текущим фильтрам не соответствует ни один гейт. |
| S-GATE-INPUT | /gate-input | Гейт ввода данных | UIO-GATE-INPUT: Без идентификаторов видна оболочка ручного гейта с нулевой статистикой. · T-EDIT (D-input): Открыта форма ввода конкретного gate, виден Change summary. |
| S-GATE-APPROVAL | /gate-approval | Гейт согласования | UIO-GATE-APPROVAL: Без идентификаторов видна оболочка ручного гейта с нулевой статистикой. · T-EDIT (D-approval): Открыт рабочий гейт согласования текущей попытки. |
| S-GATE-CLARIFICATION | /gate-clarification | Ручной гейт | UIO-GATE-CLARIFICATION: Показано «Выбранный gate не найден». |
| S-HUMAN-GATE | /human-gate | Ручной гейт | UIO-HUMAN-GATE: Без идентификаторов видна оболочка ручного гейта с нулевой статистикой. |
| S-AUDIT-RUNTIME | /audit-runtime | Аудит рантайма | UIO-AUDIT-RUNTIME: Страница запрашивает runId и показывает формат адреса. · UID-AUDIT-RUNTIME: События с разными actor и завершение запуска. |
| S-AUDIT-AGENT | /audit-agent | Аудит агента | UIO-AUDIT-AGENT: Страница запрашивает runId и показывает формат адреса. · UID-AUDIT-AGENT: Для выбранного Run показано «Нет данных». |
| S-AUDIT-REVIEW | /audit-review | Аудит ревью | UIO-AUDIT-REVIEW: Страница запрашивает runId и показывает формат адреса. · UID-AUDIT-REVIEW: Есть зафиксированное gate_approved. |
| S-PROMPT-PACKAGE | /prompt-package | Пакет промптов | UIO-PROMPT-PACKAGE: Статичный SYSTEM_HEADER и пример текста. Привязка к попытке отсутствует. |
| S-ARTIFACTS | /artifacts | Артефакты | UIO-ARTIFACTS: Страница запрашивает runId и показывает формат адреса. · UID-ARTIFACTS: Файлы нескольких шагов и сведения о версии. |
| S-DELTA-SUMMARY | /delta-summary | Сводка изменений | UIO-DELTA-SUMMARY: Страница запрашивает runId и показывает формат адреса. · UID-DELTA-SUMMARY: Показаны агрегаты: 8 версий и 4 исполнения узлов в этом примере. |
| S-PRODUCT-PIPELINE | /product-pipeline | Идея → Разработка | UIO-PRODUCT-PIPELINE: Форма продуктового запроса ожидает проект и конфигурацию запуска. |
| S-FLOW-DEBUG | /flow-debug | Отладка | UIO-FLOW-DEBUG: Без flowId — сообщение об обязательном query-параметре и действие повтора. · UID-FLOW-DEBUG: Консоль отладки с Run, узлами и переходами. |
| S-USERS | /users | Пользователи | UIO-USERS: Видны две учебные команды и карточка выбранной команды. |
| S-BENCHMARK | /benchmark | Бенчмарки | UIO-BENCHMARK: Пока нет бенчмарков. |
| S-BENCHMARK-NEW | /benchmark/new | Запуск бенчмарка | UIO-BENCHMARK-NEW: Первый из шести этапов. Видны проект, репозитории и обе стороны сравнения. |
| S-BENCHMARK-BENCHMARKID | /benchmark/:benchmarkId | Определение бенчмарка | screen · только код |
| S-BENCHMARK-RUNS-RUNID | /benchmark/runs/:runId | Прогон бенчмарка | screen · только код |
| S-BENCHMARK-RUNS-RUNID-CASES-CASEID | /benchmark/runs/:runId/cases/:caseId | Кейс бенчмарка | screen · только код |
| S-PUBLICATION-QUEUE | /publication-queue | Перенаправление | redirect · только код |
| S-FALLBACK | * | Перенаправление | redirect · только код |

[Карта переходов](navigation-map.md) · [Маршрутизатор HG SDLC](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/frontend/src/app/routes.tsx#L95)
