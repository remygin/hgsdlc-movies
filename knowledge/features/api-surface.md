# HTTP-контракты закреплённой ревизии

В `backend/src/main/java` найдены 259 уникальных пар HTTP-метод и путь под `/api/` в 39 контроллерах. В счёт входят объявленные алиасы одного обработчика. Вне знаменателя находятся Actuator, статические ресурсы, взаимодействие с ACP и Python CLI. Метки указывают карточки, которые прямо ссылаются на метод. Другие операции того же контроллера остаются в перечне, даже если отдельно не исследовались. Это инвентаризация деклараций Spring, доступность через сеть и проверка прав учитываются отдельно.

## AnalyticsController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/analytics/AnalyticsController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `GET /api/analytics/options` | `options` (L19) | F-ANALYTICS-TEAM |
| `GET /api/analytics/teams` | `teams` (L24) | F-ANALYTICS-TEAM |
| `GET /api/analytics/members/runs` | `memberRuns` (L32) | F-ANALYTICS-TEAM |
| `GET /api/analytics/projects/{projectId}/autonomy` | `autonomy` (L41) | F-ANALYTICS-PROJECT |

## AssistantController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/assistant/AssistantController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `GET /api/assistant/conversations` | `listConversations` (L58) |  |
| `POST /api/assistant/conversations` | `createConversation` (L79) | F-ASSISTANT-CHAT |
| `GET /api/assistant/conversations/{id}/messages` | `messages` (L96) | F-ASSISTANT-CHAT |
| `DELETE /api/assistant/conversations/{id}` | `deleteConversation` (L115) |  |
| `POST /api/assistant/conversations/{id}/rename` | `renameConversation` (L124) |  |
| `POST /api/assistant/conversations/{id}/chat` | `chat` (L142) |  |
| `GET /api/assistant/conversations/{id}/chat/models` | `chatModels` (L204) | F-ASSISTANT-CHAT |
| `GET /api/assistant/chat/models` | `chatModelCatalog` (L216) |  |
| `POST /api/assistant/conversations/{id}/chat/stream` | `chatStream` (L223) | F-ASSISTANT-CHAT |

## AssistantProposalController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/assistant/AssistantProposalController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `GET /api/assistant/events` | `events` (L48) | F-ASSISTANT-PROPOSAL |
| `GET /api/assistant/proposals` | `proposals` (L75) |  |
| `GET /api/assistant/proposals/pending` | `pendingProposals` (L87) | F-ASSISTANT-PROPOSAL |
| `POST /api/assistant/proposals/{id}/decide` | `decide` (L95) | F-ASSISTANT-PROPOSAL |

## AuthConfigController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/auth/AuthConfigController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `GET /api/auth/config` | `config` (L22) | F-ADMIN-OIDC |

## AuthController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/auth/AuthController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `POST /api/auth/login` | `login` (L30) | F-ADMIN-LOGIN |
| `POST /api/auth/logout` | `logout` (L35) | F-ADMIN-LOGIN |
| `GET /api/auth/me` | `me` (L42) | F-ADMIN-LOGIN |
| `GET /api/auth/role-catalog` | `roleCatalog` (L49) | F-ADMIN-USERS |

## UserManagementController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/auth/UserManagementController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `GET /api/admin/users` | `list` (L40) | F-ADMIN-USERS |
| `POST /api/admin/users` | `create` (L48) | F-ADMIN-USERS |
| `PATCH /api/admin/users/{userId}` | `update` (L58) |  |
| `PUT /api/admin/users/{userId}/password` | `changePassword` (L72) |  |
| `DELETE /api/admin/users/{userId}` | `delete` (L83) |  |

## BenchmarkBasketController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/benchmark/BenchmarkBasketController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `GET /api/benchmark/projects/{projectId}/sources` | `sources` (L36) | F-BENCH-BASKET |
| `POST /api/benchmark/baskets` | `create` (L44) | F-BENCH-BASKET |
| `GET /api/benchmark/baskets/{id}` | `get` (L53) |  |
| `POST /api/benchmark/baskets/{id}/copy` | `copy` (L60) |  |
| `POST /api/benchmark/baskets/{id}/cases` | `addCase` (L68) | F-BENCH-BASKET |
| `DELETE /api/benchmark/baskets/{id}/cases/{caseId}` | `removeCase` (L76) |  |
| `GET /api/benchmark/baskets/{id}/cases/{sourceRunId}/health` | `health` (L83) | F-BENCH-BASKET |

## BenchmarkDefinitionController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/benchmark/BenchmarkDefinitionController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `GET /api/benchmark/benchmarks` | `list` (L42) |  |
| `POST /api/benchmark/benchmarks` | `create` (L49) | F-BENCH-RUN |
| `GET /api/benchmark/benchmarks/{id}` | `get` (L60) |  |
| `DELETE /api/benchmark/benchmarks/{id}` | `delete` (L67) |  |
| `PUT /api/benchmark/benchmarks/{id}` | `update` (L74) |  |
| `POST /api/benchmark/benchmarks/{id}/runs` | `launch` (L81) | F-BENCH-RUN |

## BenchmarkReportController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/benchmark/BenchmarkReportController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `GET /api/benchmark/runs/{id}/report` | `report` (L36) |  |
| `GET /api/benchmark/runs/{id}/cases/{caseId}` | `caseDetail` (L43) | F-BENCH-JUDGE |
| `GET /api/benchmark/runs/{id}/cases/{caseId}/evaluations/{evaluationId}/log` | `judgeLog` (L51) | F-BENCH-JUDGE |
| `POST /api/benchmark/runs/{id}/cases/{caseId}/judge/retry` | `retry` (L60) | F-BENCH-JUDGE |
| `POST /api/benchmark/runs/{id}/recommendations/{recommendationId}/decisions` | `decide` (L71) | F-BENCH-JUDGE |

## BenchmarkRunController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/benchmark/BenchmarkRunController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `GET /api/benchmark/judge-defaults` | `judgeDefaults` (L37) | F-BENCH-JUDGE |
| `GET /api/benchmark/runs` | `list` (L42) |  |
| `GET /api/benchmark/runs/{id}` | `get` (L49) | F-BENCH-RUN |
| `DELETE /api/benchmark/runs/{id}` | `delete` (L56) |  |
| `POST /api/benchmark/runs/{id}/cases/{caseId}/cancel` | `cancelCase` (L63) | F-BENCH-RUN |

## SkillController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/catalog/skill/SkillController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `GET /api/skills` | `list` (L33) |  |
| `GET /api/skills/query` | `query` (L41) | F-CONTEXT-SKILL |
| `GET /api/skills/tags` | `tags` (L78) |  |
| `GET /api/skills/pending-publication` | `pendingPublication` (L83) |  |
| `POST /api/skills/{skillId}/versions/{version}/approve` | `approve` (L90) |  |
| `POST /api/skills/{skillId}/versions/{version}/reject` | `reject` (L101) |  |
| `DELETE /api/skills/{skillId}/versions/{version}/draft` | `deleteDraft` (L112) |  |
| `GET /api/skills/{skillId}` | `get` (L123) |  |
| `GET /api/skills/{skillId}/versions` | `versions` (L128) |  |
| `GET /api/skills/{skillId}/versions/{version}` | `getVersion` (L133) | F-CONTEXT-SKILL |
| `GET /api/skills/{skillId}/versions/{version}/files` | `listFiles` (L138) | F-CONTEXT-SKILL |
| `POST /api/skills/{skillId}/versions/{version}/files/content` | `fileContent` (L143) | F-CONTEXT-SKILL |
| `POST /api/skills/{skillId}/save` | `save` (L157) | F-CONTEXT-SKILL |
| `POST /api/skills/{skillId}/deprecate` | `deprecate` (L170) |  |

## SkillTemplateController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/catalog/skill/SkillTemplateController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `GET /api/skill-templates/{provider}` | `getTemplate` (L20) | F-CONTEXT-SKILL |

## SubagentController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/catalog/subagent/SubagentController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `GET /api/subagents` | `list` (L31) |  |
| `GET /api/subagents/query` | `query` (L39) | F-CONTEXT-SUBAGENT |
| `GET /api/subagents/tags` | `tags` (L74) |  |
| `GET /api/subagents/pending-publication` | `pendingPublication` (L79) |  |
| `POST /api/subagents/{subagentId}/versions/{version}/approve` | `approve` (L86) | F-CONTEXT-SUBAGENT |
| `POST /api/subagents/{subagentId}/versions/{version}/reject` | `reject` (L97) |  |
| `DELETE /api/subagents/{subagentId}/versions/{version}/draft` | `deleteDraft` (L108) |  |
| `GET /api/subagents/{subagentId}` | `get` (L119) |  |
| `GET /api/subagents/{subagentId}/versions` | `versions` (L124) |  |
| `GET /api/subagents/{subagentId}/versions/{version}` | `getVersion` (L129) | F-CONTEXT-SUBAGENT |
| `POST /api/subagents/{subagentId}/save` | `save` (L134) | F-CONTEXT-SUBAGENT |
| `POST /api/subagents/{subagentId}/deprecate` | `deprecate` (L147) |  |

## FlowController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/catalog/workflow/FlowController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `POST /api/flows/validate` | `validate` (L43) | F-CONTEXT-NODE, F-FLOW-CREATE, F-FLOW-NODES, F-FLOW-RETRY, F-FLOW-ROUTE, F-FLOW-YAML, F-RUN-ARTIFACT |
| `GET /api/flows` | `list` (L54) |  |
| `GET /api/flows/query` | `query` (L61) | F-FLOW-CATALOG |
| `GET /api/flows/{flowId}` | `get` (L101) |  |
| `GET /api/flows/{flowId}/versions` | `versions` (L107) | F-FLOW-CATALOG, F-FLOW-PUBLISH |
| `GET /api/flows/{flowId}/versions/{version}` | `getVersion` (L112) | F-FLOW-CREATE |
| `DELETE /api/flows/{flowId}/versions/{version}/draft` | `deleteDraft` (L118) | F-FLOW-CATALOG |
| `POST /api/flows/{flowId}/save` | `save` (L129) | F-FLOW-CREATE, F-FLOW-PUBLISH, F-FLOW-YAML |
| `POST /api/flows/{flowId}/deprecate` | `deprecate` (L141) | F-FLOW-CATALOG |

## OverviewController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/dashboard/OverviewController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `GET /api/overview` | `get` (L26) | F-ANALYTICS-OVERVIEW |

## ExternalRuntimeController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/external/ExternalRuntimeController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `POST /api/external/v1/runs/launch` | `launchRun` (L49) | F-AUTO-API |

## ExternalGateAdapterController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/externalgate/ExternalGateAdapterController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `GET /api/projects/{projectId}/external-gates/adapters/callback-info` | `callbackInfo` (L31) |  |
| `GET /api/projects/{projectId}/external-gates/adapters` | `list` (L60) |  |
| `GET /api/projects/{projectId}/external-gates/adapters/{id}` | `get` (L69) |  |
| `POST /api/projects/{projectId}/external-gates/adapters` | `create` (L80) | F-INTEGRATION-EXTERNAL |
| `PUT /api/projects/{projectId}/external-gates/adapters/{id}` | `update` (L98) |  |
| `POST /api/projects/{projectId}/external-gates/adapters/{id}/callback-token/rotate` | `rotate` (L117) |  |
| `POST /api/projects/{projectId}/external-gates/adapters/{id}/test-connection` | `testConnection` (L141) |  |
| `DELETE /api/projects/{projectId}/external-gates/adapters/{id}` | `delete` (L153) |  |

## ExternalGateCallbackController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/externalgate/ExternalGateCallbackController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `POST /api/external-gates/callback/{providerType}` | `callback` (L27) | F-INTEGRATION-EXTERNAL |
| `POST /api/external-gates/callback/{runId}/{gateId}` | `genericCallback` (L64) |  |

## ExternalGateProviderController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/externalgate/ExternalGateProviderController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `GET /api/external-gates/providers` | `list` (L16) | F-INTEGRATION-EXTERNAL |

## ExternalGateRunController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/externalgate/ExternalGateRunController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `GET /api/runs/external-gate-preflight` | `preflight` (L44) | F-INTEGRATION-EXTERNAL |
| `GET /api/runs/{runId}/external-gates` | `runGates` (L67) |  |
| `GET /api/external-gates/executions/{executionId}/exchanges` | `exchanges` (L85) | F-INTEGRATION-EXTERNAL |
| `POST /api/external-gates/executions/{executionId}/retry-dispatch` | `retryDispatch` (L97) |  |

## ProductPipelineFlowController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/productpipeline/ProductPipelineFlowController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `GET /api/product-pipeline/flows` | `launchableFlows` (L44) | F-PROJECT-PROFILE |

## LaunchProfileSearchController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/project/LaunchProfileSearchController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `GET /api/launch-profiles` | `list` (L28) |  |
| `GET /api/launch-profiles/search` | `search` (L37) | F-PROJECT-PROFILE |

## ProductOwnerProfileRunController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/project/ProductOwnerProfileRunController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `POST /api/projects/{projectId}/launch-profiles/{profileId}/runs` | `create` (L37) | F-PROJECT-PROFILE |

## ProjectController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/project/ProjectController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `GET /api/projects` | `list` (L40) |  |
| `POST /api/projects` | `create` (L47) | F-PROJECT-CREATE |
| `GET /api/projects/{projectId}` | `get` (L62) | F-PROJECT-CREATE, F-PROJECT-REPOS |
| `GET /api/projects/{projectId}/rules` | `getRules` (L68) | F-PROJECT-RULES |
| `GET /api/projects/{projectId}/rules/templates/{provider}` | `getRulesTemplate` (L77) | F-PROJECT-RULES |
| `PATCH /api/projects/{projectId}` | `update` (L93) | F-INTEGRATION-SCM, F-PROJECT-REPOS |
| `PATCH /api/projects/{projectId}/rules` | `updateRules` (L109) | F-PROJECT-RULES |
| `POST /api/projects/{projectId}/archive` | `archive` (L121) | F-PROJECT-CREATE |
| `POST /api/projects/{projectId}/restore` | `restore` (L127) | F-PROJECT-CREATE |
| `DELETE /api/projects/{projectId}` | `delete` (L133) |  |
| `GET /api/projects/{projectId}/publication-templates` | `getPublicationTemplates` (L140) | F-PROJECT-COMMIT |
| `PUT /api/projects/{projectId}/publication-templates` | `updatePublicationTemplates` (L149) | F-PROJECT-COMMIT |
| `DELETE /api/projects/{projectId}/publication-templates` | `resetPublicationTemplates` (L162) |  |
| `GET /api/projects/{projectId}/commit-settings` | `getCommitSettings` (L171) | F-PROJECT-COMMIT |
| `PATCH /api/projects/{projectId}/commit-settings` | `updateCommitSettings` (L180) | F-PROJECT-COMMIT |
| `GET /api/projects/{projectId}/runs` | `runs` (L194) |  |

## ProjectLaunchProfileController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/project/ProjectLaunchProfileController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `GET /api/projects/{projectId}/launch-profiles` | `list` (L51) |  |
| `GET /api/projects/{projectId}/launch-profiles/{profileId}` | `get` (L61) |  |
| `PUT /api/projects/{projectId}/launch-profiles` | `upsert` (L71) | F-PROJECT-PROFILE |
| `DELETE /api/projects/{projectId}/launch-profiles/{profileId}` | `delete` (L87) |  |
| `PUT /api/projects/{projectId}/launch-profiles/{profileId}/product-owner-access` | `setProductOwnerAccess` (L97) | F-PROJECT-PROFILE |

## PublicationController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/publication/PublicationController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `GET /api/publications/requests` | `requests` (L47) | F-FLOW-PUBLISH |
| `GET /api/publications/jobs` | `jobs` (L56) |  |
| `GET /api/publications/requests/{requestId}/jobs` | `jobsByRequest` (L65) | F-FLOW-PUBLISH |
| `POST /api/publications/skills/{skillId}/versions/{version}/approve` | `approveSkill` (L74) |  |
| `POST /api/publications/skills/{skillId}/versions/{version}/reject` | `rejectSkill` (L85) |  |
| `POST /api/publications/skills/{skillId}/versions/{version}/withdraw` | `withdrawSkill` (L104) |  |
| `POST /api/publications/skills/{skillId}/versions/{version}/retry` | `retrySkill` (L114) |  |
| `POST /api/publications/subagents/{subagentId}/versions/{version}/approve` | `approveSubagent` (L125) |  |
| `POST /api/publications/subagents/{subagentId}/versions/{version}/reject` | `rejectSubagent` (L136) |  |
| `POST /api/publications/subagents/{subagentId}/versions/{version}/withdraw` | `withdrawSubagent` (L153) |  |
| `POST /api/publications/subagents/{subagentId}/versions/{version}/retry` | `retrySubagent` (L163) |  |
| `POST /api/publications/flows/{flowId}/versions/{version}/approve` | `approveFlow` (L173) | F-FLOW-PUBLISH |
| `POST /api/publications/flows/{flowId}/versions/{version}/reject` | `rejectFlow` (L184) |  |
| `POST /api/publications/flows/{flowId}/versions/{version}/withdraw` | `withdrawFlow` (L201) |  |
| `POST /api/publications/flows/{flowId}/versions/{version}/retry` | `retryFlow` (L211) |  |

## AiClarificationController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/runtime/AiClarificationController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `GET /api/gates/{gateId}/clarification` | `read` (L27) | F-GATE-CLARIFY |
| `POST /api/gates/{gateId}/answer-clarification` | `answer` (L40) | F-GATE-CLARIFY |

## GateReviewController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/runtime/GateReviewController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `GET /api/runtime/gates/{gateId}/review` | `get` (L24) |  |
| `POST /api/runtime/gates/{gateId}/start-review` | `start` (L27) | F-GATE-MULTI |
| `POST /api/runtime/gates/{gateId}/review-decision` | `decide` (L36) | F-GATE-MULTI |
| `GET /api/runtime/gates/{gateId}/review-comments` | `comments` (L41) |  |
| `POST /api/runtime/gates/{gateId}/review-comments` | `comment` (L44) | F-GATE-MULTI |
| `POST /api/runtime/gates/{gateId}/review-comments/{commentId}/replies` | `reply` (L55) | F-GATE-MULTI |

## RunMcpPreflightController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/runtime/RunMcpPreflightController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `POST /api/runs/mcp-preflight` | `preflight` (L24) | F-CONTEXT-MCP, F-INTEGRATION-TICKET |

## RunScheduleController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/runtime/RunScheduleController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `POST /api/run-schedules` | `create` (L33) | F-AUTO-SCHEDULE |
| `GET /api/run-schedules` | `list` (L43) | F-AUTO-SCHEDULE |
| `PATCH /api/run-schedules/{scheduleId}` | `update` (L53) |  |
| `POST /api/run-schedules/{scheduleId}/pause` | `pause` (L64) | F-AUTO-SCHEDULE |
| `POST /api/run-schedules/{scheduleId}/resume` | `resume` (L70) | F-AUTO-SCHEDULE |
| `POST /api/run-schedules/{scheduleId}/trigger` | `triggerNow` (L76) | F-AUTO-SCHEDULE |
| `DELETE /api/run-schedules/{scheduleId}` | `delete` (L82) |  |

## RuntimeController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/runtime/RuntimeController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `GET /api/runtime/gates/{gateId}/permissions` | `getInputGatePermissions` (L60) | F-GATE-INPUT |
| `POST /api/runs/model-preflight` | `preflightRunModels` (L80) | F-CONTEXT-NODE, F-INTEGRATION-AGENT, F-RUN-LAUNCH |
| `POST /api/runs` | `createRun` (L107) | F-RUN-LAUNCH |
| `POST /api/projects/{projectId}/runs` | `createProjectRun` (L120) | F-RUN-LAUNCH |
| `GET /api/runs/{runId}` | `getRun` (L132) | F-RUN-CONSOLE, F-RUN-DELTA |
| `GET /api/runs/{runId}/launch-params` | `getRunLaunchParams` (L151) | F-CONTEXT-RUNTIME, F-RUN-LAUNCH |
| `GET /api/runs/{runId}/debug-continuation/options` | `getDebugContinuationOptions` (L157) | F-FLOW-DEBUG |
| `POST /api/runs/{runId}/debug-continuations` | `createDebugContinuation` (L171) | F-FLOW-DEBUG |
| `GET /api/runs/{runId}/debug-continuations/current` | `getCurrentDebugContinuation` (L205) |  |
| `POST /api/runs/{runId}/debug-continuations/{operationId}/retry` | `retryDebugContinuation` (L212) |  |
| `GET /api/runs` | `listRuns` (L270) |  |
| `GET /api/runs/count` | `countRuns` (L292) |  |
| `GET /api/runs/creators` | `listRunCreators` (L308) |  |
| `POST /api/runs/purge` | `purgeRuns` (L343) | F-ADMIN-CLEANUP |
| `GET /api/runtime/acp/processes` | `getAcpProcessesStatus` (L356) | F-ADMIN-MONITOR |
| `GET /api/runtime/workspace-cleanup` | `getWorkspaceCleanupStatus` (L365) | F-ADMIN-CLEANUP, F-ADMIN-MONITOR |
| `GET /api/runtime/server-state/metrics` | `getServerStateMetrics` (L374) | F-ADMIN-MONITOR |
| `GET /api/runs/debug` | `listDebugRuns` (L393) | F-FLOW-DEBUG |
| `POST /api/runs/{runId}/resume` | `resumeRun` (L402) | F-RUN-CONTROL |
| `POST /api/runs/{runId}/cancel` | `cancelRun` (L412) | F-RUN-CONTROL |
| `POST /api/runs/{runId}/retry` | `retryRun` (L422) | F-FLOW-RETRY, F-RUN-CONTROL |
| `POST /api/runs/{runId}/recover` | `recoverRun` (L433) | F-RUN-CONTROL |
| `POST /api/runs/{runId}/publish/retry` | `retryPublish` (L443) | F-RUN-PUBLISH |
| `POST /api/runs/{runId}/failure-snapshots` | `createFailureSnapshot` (L453) | F-RUN-SNAPSHOT |
| `GET /api/runs/{runId}/failure-snapshots/latest` | `latestFailureSnapshot` (L467) | F-RUN-SNAPSHOT |
| `GET /api/runs/{runId}/failure-snapshots/by-request/{requestKey}` | `failureSnapshotByRequest` (L476) |  |
| `POST /api/runs/{runId}/failure-snapshots/{operationId}/retry-push` | `retryFailureSnapshotPush` (L485) | F-RUN-SNAPSHOT |
| `GET /api/runs/{runId}/pr-states` | `listPrStates` (L520) | F-RUN-PUBLISH |
| `GET /api/runs/{runId}/nodes` | `listNodes` (L550) | F-CONTEXT-RUNTIME, F-FLOW-RETRY, F-FLOW-ROUTE, F-RUN-COMMAND, F-RUN-CONSOLE, F-RUN-DELTA |
| `GET /api/runs/{runId}/artifacts` | `listArtifacts` (L556) | F-RUN-ARTIFACT, F-RUN-DELTA |
| `GET /api/runs/{runId}/artifacts/{artifactVersionId}/content` | `getArtifactContent` (L562) | F-RUN-ARTIFACT |
| `GET /api/runs/{runId}/gates` | `listGates` (L573) | F-GATE-INBOX |
| `GET /api/runs/{runId}/gates/current` | `currentGate` (L580) | F-GATE-APPROVE, F-GATE-INBOX |
| `GET /api/gates/inbox` | `gateInbox` (L588) | F-GATE-INBOX |
| `POST /api/gates/{gateId}/submit-input` | `submitInput` (L593) | F-GATE-INPUT |
| `POST /api/gates/{gateId}/approve` | `approveGate` (L609) | F-GATE-APPROVE |
| `POST /api/runtime/gates/{gateId}/approve` | `approveGate` (L609) | F-GATE-APPROVE |
| `POST /api/gates/{gateId}/request-rework` | `requestRework` (L624) | F-GATE-REWORK |
| `POST /api/runtime/gates/{gateId}/request-rework` | `requestRework` (L624) | F-GATE-REWORK |
| `POST /api/gates/{gateId}/takeover/start` | `startTakeover` (L645) | F-GATE-TAKEOVER |
| `POST /api/gates/{gateId}/takeover/continue` | `continueTakeover` (L660) | F-GATE-TAKEOVER |
| `GET /api/gates/{gateId}/changes` | `gateChanges` (L683) |  |
| `GET /api/gates/{gateId}/diff` | `gateDiff` (L693) |  |
| `GET /api/gates/{gateId}/chat` | `getGateChat` (L705) | F-GATE-CHAT |
| `GET /api/gates/{gateId}/chat/models` | `getGateChatModels` (L716) | F-GATE-CHAT |
| `POST /api/gates/{gateId}/ask` | `askGate` (L727) |  |
| `POST /api/gates/{gateId}/ask/stream` | `askGateStream` (L743) | F-GATE-CHAT |
| `GET /api/runs/{runId}/audit` | `listAudit` (L773) | F-RUN-AUDIT |
| `GET /api/runs/{runId}/audit/count` | `countAudit` (L779) |  |
| `GET /api/runs/{runId}/audit/{eventId}` | `getAuditEvent` (L785) | F-RUN-AUDIT |
| `GET /api/runs/{runId}/audit/query` | `queryAudit` (L795) | F-RUN-CONSOLE |
| `GET /api/runs/{runId}/nodes/{nodeExecutionId}/log` | `getNodeLog` (L812) | F-RUN-COMMAND, F-RUN-CONSOLE |
| `GET /api/runs/{runId}/tree` | `runCodeTree` (L826) | F-RUN-CODE |
| `GET /api/runs/{runId}/changes` | `runCodeChanges` (L845) | F-RUN-CODE |
| `GET /api/runs/{runId}/diff` | `runCodeDiff` (L879) | F-RUN-CODE |
| `GET /api/runs/{runId}/file` | `runCodeFile` (L892) | F-RUN-CODE |
| `GET /api/runs/{runId}/file/raw` | `runCodeFileRaw` (L905) |  |
| `PUT /api/runs/{runId}/file` | `saveRunFile` (L920) | F-GATE-TAKEOVER, F-RUN-CODE |

## AppLogsController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/settings/AppLogsController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `GET /api/app-logs/stream` | `stream` (L49) | F-ADMIN-MONITOR |

## ProjectMcpSettingsController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/settings/ProjectMcpSettingsController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `GET /api/projects/{projectId}/mcp-servers` | `list` (L31) | F-CONTEXT-MCP |
| `POST /api/projects/{projectId}/mcp-servers` | `create` (L46) |  |
| `POST /api/projects/{projectId}/mcp-servers/render-preview` | `preview` (L59) |  |
| `PUT /api/projects/{projectId}/mcp-servers/{id}` | `update` (L72) |  |
| `PATCH /api/projects/{projectId}/mcp-servers/{id}/enabled` | `setEnabled` (L84) |  |
| `DELETE /api/projects/{projectId}/mcp-servers/{id}` | `delete` (L97) |  |

## SettingsController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/settings/SettingsController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `GET /api/settings/runtime` | `getRuntimeSettings` (L66) | F-ADMIN-SETTINGS |
| `GET /api/settings/publish-modes` | `getAvailablePublishModes` (L73) | F-RUN-PUBLISH |
| `GET /api/settings/runtime/agent-command` | `getRuntimeAgentCommand` (L85) | F-INTEGRATION-AGENT |
| `GET /api/settings/coding-agent/models` | `getCodingAgentModels` (L96) | F-INTEGRATION-AGENT |
| `PUT /api/settings/runtime` | `updateRuntimeSettings` (L121) | F-ADMIN-SETTINGS |
| `PUT /api/settings/catalog` | `updateCatalogSettings` (L143) | F-ADMIN-SETTINGS |
| `GET /api/settings/mcp-servers` | `listMcpServers` (L155) | F-CONTEXT-MCP |
| `POST /api/settings/mcp-servers` | `createMcpServer` (L163) |  |
| `POST /api/settings/mcp-servers/render-preview` | `renderMcpServerPreview` (L181) |  |
| `PUT /api/settings/mcp-servers/{id}` | `updateMcpServer` (L197) |  |
| `PATCH /api/settings/mcp-servers/{id}/enabled` | `setMcpServerEnabled` (L216) |  |
| `DELETE /api/settings/mcp-servers/{id}` | `deleteMcpServer` (L229) |  |
| `PUT /api/settings/catalog/repair` | `repairCatalog` (L240) | F-ADMIN-SETTINGS |
| `GET /api/settings/scm-providers` | `listScmProviders` (L251) | F-INTEGRATION-SCM |
| `POST /api/settings/scm-providers` | `createScmProvider` (L259) | F-INTEGRATION-SCM |
| `PATCH /api/settings/scm-providers/{id}` | `updateScmProvider` (L278) |  |
| `DELETE /api/settings/scm-providers/{id}` | `deleteScmProvider` (L298) |  |
| `GET /api/settings/api-keys` | `listApiKeys` (L310) |  |
| `POST /api/settings/api-keys` | `createApiKey` (L320) | F-AUTO-API |
| `PUT /api/settings/api-keys/{id}/projects` | `updateApiKeyProjects` (L345) | F-AUTO-API |
| `POST /api/settings/api-keys/{id}/revoke` | `revokeApiKey` (L360) | F-AUTO-API |

## AppVersionController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/system/AppVersionController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `GET /api/system/version` | `version` (L17) | F-ADMIN-HEALTH |

## HealthController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/system/HealthController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `GET /api/health` | `health` (L10) | F-ADMIN-HEALTH |

## AdminTeamController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/team/AdminTeamController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `GET /api/admin/teams` | `list` (L28) | F-ADMIN-TEAMS |
| `POST /api/admin/teams` | `create` (L34) | F-ADMIN-TEAMS |
| `PATCH /api/admin/teams/{teamId}` | `update` (L46) | F-ADMIN-TEAMS |

## TeamController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/team/TeamController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `GET /api/teams` | `list` (L27) | F-ADMIN-TEAMS |

## WebhookController

[Код контроллера](https://gitverse.ru/sber/hgsdlc/content/5cd4e4b71352e9130b787f0d4223e5751fa189e1/backend/src/main/java/ru/hgd/sdlc/adapters/rest/webhook/WebhookController.java)

| Метод и путь | Обработчик | Связь с карточкой |
| --- | --- | --- |
| `GET /api/projects/{projectId}/webhooks/settings` | `getSettings` (L41) |  |
| `PUT /api/projects/{projectId}/webhooks/settings` | `updateSettings` (L47) |  |
| `GET /api/projects/{projectId}/webhooks/outbound` | `listOutbound` (L61) | F-INTEGRATION-NOTIFY, F-INTEGRATION-WEBHOOK |
| `POST /api/projects/{projectId}/webhooks/outbound` | `createOutbound` (L67) | F-INTEGRATION-WEBHOOK |
| `GET /api/projects/{projectId}/webhooks/outbound/{id}` | `getOutbound` (L84) |  |
| `PUT /api/projects/{projectId}/webhooks/outbound/{id}` | `updateOutbound` (L91) |  |
| `DELETE /api/projects/{projectId}/webhooks/outbound/{id}` | `deleteOutbound` (L108) |  |
| `GET /api/runs/{runId}/outbound-records` | `listRunOutboundRecords` (L118) | F-INTEGRATION-WEBHOOK |
