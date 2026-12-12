# Карта продуктовых знаний HGSDLC

**С чего начать.** В [обзоре продукта](platform/product-overview.md) разобраны роли человека, графа и Coding Agent. Для подготовки демонстрации начните с [пользовательской задачи](user-journeys/index.md) и откройте только её карточку. Для решения, какие темы брать дальше, используйте [Product Deep Research Report](research/product-deep-research-report.md).

| Вопрос читателя | Куда перейти | Что взять в работу |
| --- | --- | --- |
| Зачем это команде? | [Ценность и задачи](platform/product-value-proposition.md) · [12 аудиторий](platform/target-audiences.md) | Задача роли и наблюдаемый признак результата |
| Есть ли функция и что проверяли? | [11 областей](features/feature-catalog.md) → [проверки функций](features/feature-verification-matrix.md) | ID, точная граница проверки, ссылки на исходники |
| Что происходит после действия? | [Архитектура](architecture/overview.md) → [сущности](architecture/domain-model.md), [17 цепочек](architecture/execution-engine.md), [жизненные циклы](architecture/lifecycle-models.md) | Контракт перехода, состояния и Mermaid-схема |
| Что увидит участник? | [Экран](ui/screen-catalog.md) · [навигация и доступ](ui/navigation-map.md) → [карточка пути](user-journeys/index.md) | Адрес, роли, локаль, действие, пустой или заполненный экран |
| Можно ли снять это сейчас? | [Демонстрационная готовность и фикстуры](demonstrations/demonstration-readiness.md) | Исходное состояние, зависимость, признаки результата и границы съёмки |
| Как объяснить понятие? | [Термины](terminology/glossary.md) · [произношение](terminology/pronunciation.md) · [визуальные объяснения](storytelling/narrative-opportunities.md) | Надпись в UI, рабочая формулировка, предел аналогии |
| Чему учить? | [Применение](use-cases/use-case-catalog.md) → [учебные возможности](learning/learning-opportunities.md) · [карта знаний](learning/knowledge-map.md) · [навыки](learning/skill-map.md) | Цель, предусловия, способ проверки, основание для темы |
| Что остаётся проверить? | [Границы системы](limitations/limitations.md) · [покрытие](research/coverage-matrix.md) · [вопросы](research/open-questions.md) | Открытый эксперимент, его условия и критерий закрытия |

## Поиск по идентификатору

[Индекс возможностей](features/index.json) связывает Feature с проверками, экранами и путями. [Индекс путей](user-journeys/index.json) связывает Journey с Feature, Screen и конкретными наблюдениями. В [индексе применений](use-cases/use-case-index.json) найдите учебную возможность, затем по её [карточке](learning/learning-opportunities.json) откройте нарративную модель. [Манифест](research/research-manifest.json) перечисляет все канонические реестры. Для локального поиска достаточно, например, `rg -n 'F-GATE-MULTI' knowledge`.

Исходники открываются на SHA из [platform-lock](research/platform-lock.json). Для эпизода переносите конкретную запись из соответствующего sources.json, сохраняйте условия и локатор. Дата рецензии или ссылка на каталог целиком не подтверждает фразу. [Реестр первичных источников](sources/register.md) · [семь контрольных запросов](research/independent-review.md)
