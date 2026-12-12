# Как называть сущности Human Guided SDLC

Во всех русскоязычных эпизодах Academy действует **Russian-first**. Диктор говорит «сценарий», «запуск», «кодинг-агент». Русское название ставим в заголовок. Когда зрителю пригодится термин из документации, при первом объяснении даём второй строкой английское название в скобках. В следующем кадре достаточно русского. В субтитрах остаются слова диктора.

Различайте объект, раздел интерфейса и действие. «Открываю „Консоль запусков“ и выбираю запуск» помогает найти нужный раздел. «Возвращаю отчёт на доработку» описывает действие. Когда зрителю нужно нажать кнопку, называйте её дословно. Текст на снимках остаётся как в продукте, даже если локализация неполная.

[Единый словарь](glossary.json) содержит карточки исследования (`terms`), дополнения для Academy (`academy_terms`) и отдельные подписи действий (`ui_actions`). В карточке `preferred_ru` задаёт основное название, `short_ru` — краткую форму. Ключ `ui.key` связывает надписи RU и EN в [русской](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/frontend/src/shared/i18n/locales/ru.json) и [английской](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/frontend/src/shared/i18n/locales/en.json) локалях 2.4.0. Существование ключа ещё не подтверждает, что надпись видна пользователю в данной роли.

## Речь и подписи интерфейса

| Понятие | В речи и главном титре | Пример в интерфейсе RU / EN |
| --- | --- | --- |
| Project | проект | Проект / Project |
| Flow | сценарий | Сценарии / Flows |
| Workflow | сценарий | В карточке запуска «Рабочий процесс» / Workflow |
| Run | запуск | Консоль запусков / Runs |
| Node | узел | Узел / Node |
| Step Attempt | попытка выполнения шага, кратко «попытка шага» | Попытка / Attempt |
| Coding Agent | кодинг-агент | Кодинг-агент / Coding agent |
| Context Management | управление контекстом | В редакторе «Контекст выполнения» / Execution context |
| Execution Context | контекст выполнения | Контекст выполнения / Execution Context |
| Skill | навык | Навыки / Skills |
| Subagent | субагент | Субагенты / Subagents |
| Human Gate | ручной гейт | Ручной гейт / Human Gate |
| Human Input Gate | гейт ввода данных | Гейт ввода данных / Human Input Gate |
| Human Approval Gate | гейт согласования | Гейт согласования / Human Approval Gate |
| External Gate | внешний гейт | Внешний гейт / External gate |
| Rework | возврат на доработку | В меню согласования «Отправить на доработку» / Rework |
| Artifact | артефакт | Артефакты / Artifacts |
| Execution History | история исполнения | Понятие из [документации](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/docs/product/product-en/README.md), отдельная подпись не установлена |
| Execution Timeline | хронология выполнения | Хронология выполнения / Execution Timeline |
| Analytics | аналитика | Аналитика / Analytics |
| Benchmarking | бенчмаркинг | Метод сравнения. В [описании возможностей](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/docs/product/product-ru/capability-map.md) — «Сравнительные испытания» |
| Benchmark | бенчмарк | Бенчмарки / Benchmarks |
| Baseline | эталон | Эталон / Reference |
| Challenger, Candidate | кандидат | Кандидат / Challenger |
| AI | ИИ, ИИ-агент или агент по смыслу | Сохраняйте исходное AI в именах и надписях продукта |

В редакторе поле «Сценарий» (`flowEditor.panelFlow`) и в карточке запуска строка «Рабочий процесс» (`runInfo.workflow`) могут показывать одно и то же имя с версией. В [графе](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/frontend/src/domains/runtime/flow-graph/FlowNode.tsx) сами типы узлов, в том числе `AI Executor`, `Shell Command` и `Human Approval Gate`, остаются английскими даже в русской локали.

В гейте ввода данных кнопка «Отправить ввод» (`gate.submitInput`) передаёт ответ. В меню «Действия» на согласовании доступны «Одобрить результат» (`gate.review.actionApprove`) и «Отправить на доработку» (`gate.review.actionRework`). Подписи «Доработка» (`gate.rework`) и «Запросить доработку» (`gate.requestReworkBtn`) относятся к другим элементам. Сверяйте нужную кнопку на снимке конкретного шага.

## Другие термины

| Понятие | Как объяснить | Пример в интерфейсе RU / EN |
| --- | --- | --- |
| Human Guided SDLC | полное название, затем «платформа» | Сохраняйте написание в самом интерфейсе |
| SDLC | жизненный цикл разработки ПО | В названии продукта оставляем SDLC |
| SDD | разработка по спецификации | Термин методики |
| Agentic workflow | сценарий с участием агента | Описание распределения задач |
| Execution | исполнение | Уточните, идёт ли речь о запуске или о попытке шага |
| Runtime | среда исполнения | Настройки рантайма / Runtime Settings |
| AI Node | ИИ-узел, также «узел агента» | Инструкция для AI-узла. / Instruction for the AI node. |
| Takeover | перехват управления | Редактировать самостоятельно / Human Takeover |
| Multi-review | ревью с несколькими участниками | Уточните роль каждого рецензента |
| Dynamic Routing | динамическая маршрутизация | Динамические обработчики / Dynamic handlers |
| MCP | протокол MCP | MCP-серверы / MCP Servers |
| ACP | протокол ACP | Связь среды с агентом |
| AI Judge | итоговый судья | Судья / Judge |
| Scheduler | планировщик запусков | Запуск по расписанию / Schedule Run |
| Pull Request | запрос на слияние | Оригинал уместен при показе элемента Git-сервиса |

Сохраняйте Human Guided SDLC, названия OpenSpec, BMAD и HyperFrames, протоколы, API, Git, YAML, JSON и другие технические обозначения. Команды, код, имена файлов, ключи, версии и статусы переписывайте посимвольно. Например, `checks`, `report.md`, `input-checks-v1@0.1`, `engineering-review@0.1`, `Waiting Gate`. Длинную строку оставьте в кадре и объясните её назначение.

[Произношение](pronunciation.md) · [Проверка канона, титров и UI](../../tools/terminology/README.md) · [Типографика](../../design-system/video-brand/typography.md)
