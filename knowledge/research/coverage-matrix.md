# Покрытие исследования

Знаменатели различаются. Для инвентаризации зафиксированы 63 продуктовые карточки в 11 областях, 48 объявлений frontend с path и отдельный индексный redirect, 259 уникальных пар «HTTP-метод и шаблон пути» в 39 REST-контроллерах. В таблице каждая карточка учитывается один раз в своей области. Числа отражают объём доказательств, доступных для повторной проверки.

| Область | Карточки | Документ | Frontend | Backend | API | UI | Исполнение | Пути | Подготовка демо и число путей | Учебная связь | Открытый вопрос |
| --- | ---: | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [Администрирование](../features/administration.md) | 9 | complete 9/9 | partial 2/9 | partial 8/9 | partial 8/9 | partial 7/9 | partial 5/9 | complete 3/3 | Fixture-required, Live-ready; 3 | partial 1/9 | OIDC и чистая установка CLI. |
| [Проекты](../features/projects.md) | 5 | complete 5/5 | not-started 0/5 | complete 5/5 | complete 5/5 | complete 5/5 | partial 3/5 | complete 3/3 | Fixture-required; 3 | partial 2/5 | Внешний SCM и сохранение проектной конституции. |
| [Flow](../features/workflows.md) | 8 | complete 8/8 | partial 2/8 | complete 8/8 | complete 8/8 | complete 8/8 | partial 6/8 | partial 3/5 | Fixture-required; 5 | partial 3/8 | Внешняя публикационная заявка; динамическая ветка только в Spring-тесте. |
| [Контекст](../features/context.md) | 6 | partial 5/6 | partial 3/6 | partial 5/6 | partial 5/6 | complete 6/6 | partial 5/6 | complete 2/2 | Fixture-required; 2 | partial 3/6 | Фактические инструменты и материалы одной реальной AI-попытки. |
| [Исполнение](../features/execution.md) | 10 | complete 10/10 | partial 3/10 | complete 10/10 | complete 10/10 | complete 10/10 | partial 8/10 | partial 9/11 | Fixture-required; 11 | partial 3/10 | Push/PR и восстановление снимка после реального сбоя. |
| [Участие человека](../features/human-gates.md) | 8 | complete 8/8 | not-started 0/8 | complete 8/8 | complete 8/8 | complete 8/8 | complete 8/8 | complete 7/7 | Fixture-required, Live-ready; 7 | partial 6/8 | Внешняя IDE; поведение при конфликте одновременных решений. |
| [Интеграции](../features/integrations.md) | 6 | complete 6/6 | not-started 0/6 | complete 6/6 | complete 6/6 | complete 6/6 | partial 3/6 | complete 2/2 | Fixture-required; 2 | partial 1/6 | Живой агент, Git-хостинг и корпоративные сервисы. |
| [Аналитика](../features/analytics.md) | 4 | complete 4/4 | partial 1/4 | partial 3/4 | partial 3/4 | partial 3/4 | partial 1/4 | complete 2/2 | Fixture-required, Live-ready; 2 | partial 1/4 | Репрезентативные данные и исходы бизнес-гипотез. |
| [Benchmark](../features/benchmarking.md) | 3 | complete 3/3 | not-started 0/3 | complete 3/3 | complete 3/3 | partial 2/3 | partial 1/3 | not-started 0/1 | Integration-required; 1 | complete 3/3 | Сквозной прогон с реальным Final Judge. |
| [Автоматизация](../features/automation.md) | 2 | complete 2/2 | not-started 0/2 | complete 2/2 | complete 2/2 | complete 2/2 | complete 2/2 | complete 2/2 | Fixture-required; 2 | not-started 0/2 | Поведение при производственной нагрузке и пересечении долгих запусков. |
| [Ассистент](../features/assistant.md) | 2 | complete 2/2 | partial 1/2 | complete 2/2 | complete 2/2 | complete 2/2 | not-started 0/2 | not-applicable | Not-verified; 0 | not-started 0/2 | Ответ обычного page-context агента и действие по предложению. |

## Как читать ячейки

- Документ, frontend и backend считают карточки с хотя бы одним локатором соответствующего типа в feature-реестре. Для frontend одной строки из общего роутера недостаточно. API считает наличие конкретной операции в карточке. Полный каталог аннотаций прочитан статически. Числа по API не означают, что каждый endpoint вызван.
- UI считает карточки, связанные с хотя бы одним экраном с наблюдением, включая пустое состояние. Рабочий эффект конкретного действия проверяйте отдельно по verification_scope. «Исполнение» учитывает подтверждённый объём VERIFIED_RUNTIME, в том числе три теста механизмов в Spring.
- Пути считают полностью воспроизведённые карточки среди связанных с областью. Один путь может проходить через несколько областей. Подготовка демо относится к тем же связанным путям. Учебная связь требует явной ссылки на образовательную возможность.
- complete означает наличие свидетельства для каждого элемента указанного знаменателя. partial означает наличие для части. not-started в этой таблице означает отсутствие адресуемого свидетельства данного типа в выбранном реестре. not-applicable означает отсутствие связанного пути. Статус blocked применим к конкретному испытанию, например полному прогону с реальной моделью без согласованного подключения. Это ограничение не отменяет состоявшихся проверок в той же области.

[Возможности и объём каждой проверки](../features/feature-verification-matrix.md) · [Список REST](../features/api-surface.md) · [Указатель рабочих наблюдений](sources.json) · [Вопросы и условия закрытия](open-questions.md)
