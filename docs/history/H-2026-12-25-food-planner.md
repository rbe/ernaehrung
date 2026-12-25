---
id: H-2026-12-25-food-planner
title: The food planner moves from OrgMe into this program
status: open
adrs: [ADR-2026-12-25-qth]
skills: [r-plan, r-develop, r-node, r-record]
roadmap: []
proposals: []
---

# The food planner moves from OrgMe into this program

## Plan

The food planner of OrgMe becomes a part of `rbe/ernaehrung`: server, API, and pages. This is W-45 of rbe/finanzdesk. The owner chose the target on 2026-12-05 and asked on 2026-12-25 to continue the roadmap.

Out of scope: the CalDAV sync ([P-2026-12-25-vua](../proposals/P-2026-12-25-vua.md)), better ingredient matching ([W-2026-12-25-t4n](../roadmap/W-2026-12-25-t4n.md)), pages for fridge and trips ([W-2026-12-25-p45](../roadmap/W-2026-12-25-p45.md)), assistant tools, and a copy of old planner data. OrgMe is not in use yet, so no data moves. The owner put own AI settings of this program on the roadmap ([W-2026-12-25-cd2](../roadmap/W-2026-12-25-cd2.md)). Until then the AI of OrgMe answers through the page prop `askAi`; this is a choice of the coordinator, and the owner can change it.

The owner chose on 2026-12-25 own persons in this program, because it must work alone, with the persons of OrgMe proposed in the setup. The shell gives them with the optional prop `persons` of rbe/orgme-contract.

Boundary: `server/planer/` owns the files in `planer/`, the browser calls only `/api/planer/`, and `shared/openapi.json` checks each body.

- api-design: a `POST` answers `201`, a `PUT` answers `200` with the record, a `DELETE` answers `204`, and an unknown id answers `404`. One handler turns an error into an answer.
- security: no new listener. The token of [ADR-0010](../adr/ADR-0010.md) covers the new routes. A body has a limit of 1 MB.
- privacy: names of persons and what they eat stay in files with mode `0600`. No log line and no error holds them.
- ux-ui-design: each page has an empty state and an error state with a control that loads again. The language is German.
- observability: the start message names the planner folder. An unexpected failure is logged once.
- performance: each request reads each file once.

## Develop

node: the language skill. New: `server/planer/`, `src/planer/`, the routes in `shared/openapi.json`, and [ADR-2026-12-25-qth](../adr/ADR-2026-12-25-qth.md). The month routes of OrgMe became routes for one record. Not moved: the route and the file of the CalDAV settings, which nothing used, and `POST /recipes/from-url`, because `POST /recipes` takes the address. New: the page Personen and the dialog for a new recipe. The names and the excluded words of the starter profiles are German now, one for one, except that the profile Vegetarisch also excludes `Fisch`, as its description already said. An unknown path under `/api/` answers `404` and no longer the page. `make demo-data` writes the planner data that OrgMe wrote before. A recipe that is saved from a suggestion goes through `POST /recipes`.

## Review

- security: the Vite development server answered the API before its check of the `Host` header; a foreign name is now `403`. A body without `application/json` is refused. No secret in the diff.
- privacy: no log line and no prompt holds a name. An error text names the first wrong field, as rule 5 says, also when the field is unknown.
- api-design: the planner names the broken file in a `500`, on purpose (rule 2). The five deletes now name their `400`. `shared/types.ts` is in the package, because the pages import types from it.
- ux-ui-design: a control keeps the focus while its write runs. A flat that is gone counts as no entry.
- observability: the start line names the planner folder, and each failure is logged once.
- performance: each request reads each file once.
- independent review: a second save could overwrite stored meals after a failed reload; a delete of a flat left its records; the buyer of a Monday on the first of a month was wrong. All are fixed with tests.
- Pattern, names, and methods: checked against the diary server and the pages of rbe/reelbox.

Left alone: `toLowerCase` makes a fridge name of more than 100 letters `İ` too long for the answer. A test in OrgMe follows in its own pull request.
