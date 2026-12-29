---
id: H-2026-12-29-assistant-tools
title: Tools of the diary and the planner for the assistant
adrs: [ADR-2026-12-29-fvt, ADR-0002, ADR-0010]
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

Not invoked yet.
