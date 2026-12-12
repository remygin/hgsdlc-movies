# Практические случаи применения

source-example означает, что проверено определение примера в репозитории. application-hypothesis обозначает предложенный способ решения задачи. Для воспроизведения нужны данные и условия из подробной карточки.

| ID | Область | Задача | Статус | Учебный результат |
| --- | --- | --- | --- | --- |
| U-DISC | Product Discovery | Гипотеза задачи сформулирована без признака успеха. | application-hypothesis | L-INPUT |
| U-REQ | Requirements Engineering | Изменение с неоднозначным объёмом. | source-example | L-SDD |
| U-SA | System Analysis | Два шага используют разные версии требований. | application-hypothesis | L-CONTEXT |
| U-ARCH | Architecture | Описание Java-системы отстало от кода. | source-example | L-SDD |
| U-DEV | Software Development | Нужно провести изменение от согласованной задачи до проверки. | source-example | L-RUN |
| U-BUG | Bug Fixing | Поведение регрессировало для одного входа. | application-hypothesis | L-DIAG |
| U-REVIEW | Code Review | Для решения нужны разные специальности. | source-example | L-MULTI |
| U-TEST | Testing | В спецификации отсутствует проверяемый критерий. | application-hypothesis | L-CONTEXT |
| U-AUTOTEST | Test Automation | Тестовый контур выдаёт асинхронный результат. | source-example | L-EXTERNAL |
| U-DOC | Documentation | Документ передали исполнителю без контекста исправлений. | source-example | L-GATE |
| U-MIG | Migration | Переезд библиотеки затрагивает несколько конфигураций. | application-hypothesis | L-FLOW |
| U-REF | Refactoring | Нужно менять структуру без изменения поведения. | application-hypothesis | L-RUN |
| U-SEC | Security Review | В изменении нужно проверить обращение с секретами и доступом. | application-hypothesis | L-CONTEXT |
| U-OPS | Engineering Operations | Очередной тестовый тикет нужно обработать по повторяемому правилу. | application-hypothesis | L-CONTEXT |
| U-CI | Continuous Improvement | После изменения инструкции команда не знает, улучшился ли результат. | application-hypothesis | L-BENCH, L-METRICS |


## Какие SDD-подходы можно показывать

Публичный OpenSpec Flow содержит конкретные узлы, переходы и артефакты. На этой ревизии для версии 1.1 в metadata указано draft. Справочник приводит Spec Kit как возможную основу собственного сценария. В просмотренном дереве docs/aidlc не обнаружено определения готового BMAD Method Flow. Для BMAD остаётся исследовательский прототип: выбрать один артефакт метода, описать производителя и точку решения в собственном Flow, затем проверить импорт и исполнение на отдельной фикстуре. Обещать готовый адаптер, каталог или эквивалентность полному методу преждевременно. В примере C4 граф работает с документом и его согласованием без обязательного предварительного SDD-цикла. **E-SDD, E-C4.** [Публичный пример guided development](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/docs/product/product-ru/journeys/guided-development.md#L31)

[Полные карточки с традиционным процессом, инструментами, ролями, артефактами и условиями показа](use-case-index.json)
