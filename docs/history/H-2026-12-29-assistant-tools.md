---
id: H-2026-12-29-assistant-tools
title: Tools of the diary and the planner for the assistant
adrs: [ADR-2026-12-29-fvt, ADR-0002, ADR-0004, ADR-0010]
skills: [r-develop, r-review, r-node, r-security, r-privacy, r-api-design]
roadmap: []
proposals: []
---

# Tools of the diary and the planner for the assistant

## Plan

`r-plan` was not invoked: the owner reported on 2026-12-29 that the assistant of OrgMe does not use the diary, and chose tools that read and change diary, analysis, and planner. The rules of the tools were already in the contract (rule 17). This is a part of W-39 of rbe/finanzdesk.

## Develop

- `GET /tools` lists 24 tools: 12 read, 9 write, 3 delete.
- New routes for one meal, one day review, the lists of both, and the analysis. The planner has a recipe search and a route for one recipe.
- The words and the analysis moved from `src/model.ts` to `shared/diary.mjs`, so that the server uses the same code as the page. The checks of a JSON route moved from `server/planer/planner-api.mjs` to `server/json-routes.mjs` for both parts.
- Version 1.5.0.

## Review

- security: each new route and `/tools` check the token first, bodies are limited and checked against the contract, no new command and no secret.
- privacy: the log holds no value of the diary. Finding fixed: the page said that all data stays on this machine, which is not true with the tools and a cloud AI.
- ux-ui-design: finding fixed: after the reload that a `409` asks for, an open form wrote its old fields over the change of the assistant. The form now keeps only what the user typed.
- api-design: findings fixed: a full diary answers `413` and a write conflict `409`, not `500`. A stored record with an unknown field no longer gives `500` after the write.
- observability: no log line for each request, and an unknown error logs its kind and place.
- performance: a request reads the diary once, and a write reads it once more for the revision. `list_flats` and the other lists of the planner have no limit, and OrgMe cuts them at 20,000 characters.
- Findings fixed in the documents: [ADR-0001](../adr/ADR-0001.md), [ADR-0004](../adr/ADR-0004.md), the glossary row `contract`, and rule 5 of the new ADR.
- Tried in the pod of OrgMe with the real images and a stand-in for Ollama: add, list, change, and delete a meal, change a day, analysis. Not tried: a real model, a Mac.
- All six gates passed.
- regression: `src/DiaryPage.test.tsx` failed on the old page.
- Left alone: persons, profiles, trips, and votes have no tool that changes them.
