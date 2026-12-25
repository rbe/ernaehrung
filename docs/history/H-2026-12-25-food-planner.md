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

Out of scope: the CalDAV sync ([P-2026-12-25-vua](../proposals/P-2026-12-25-vua.md)), better ingredient matching ([W-2026-12-25-t4n](../roadmap/W-2026-12-25-t4n.md)), pages for fridge and trips ([W-2026-12-25-p45](../roadmap/W-2026-12-25-p45.md)), assistant tools, and a copy of old planner data. OrgMe is not in use yet, so no data moves. AI recipe suggestions wait for an answer of the owner.

The owner chose on 2026-12-25 own persons in this program, because it must work alone, with the persons of OrgMe proposed in the setup. The shell gives them with the optional prop `persons` of rbe/orgme-contract.

Boundary: `server/planer/` owns the files in `planer/`, the browser calls only `/api/planer/`, and `shared/openapi.json` checks each body.

- api-design: a `POST` answers `201`, a `PUT` answers `200` with the record, a `DELETE` answers `204`, and an unknown id answers `404`. One handler turns an error into an answer.
- security: no new listener. The token of [ADR-0010](../adr/ADR-0010.md) covers the new routes. A body has a limit of 1 MB.
- privacy: names of persons and what they eat stay in files with mode `0600`. No log line and no error holds them.
- ux-ui-design: each page has an empty state and an error state with a control that loads again. The language is German.
- observability: the start message names the planner folder. An unexpected failure is logged once.
- performance: each request reads each file once.

## Develop

node: the language skill. New: `server/planer/`, `src/planer/`, the routes in `shared/openapi.json`, and [ADR-2026-12-25-qth](../adr/ADR-2026-12-25-qth.md). The month routes of OrgMe became routes for one record. Not moved: the route and the file of the CalDAV settings, which nothing used, and `POST /recipes/from-url`, because `POST /recipes` takes the address. New: the page Personen and the dialog for a new recipe. The names and the excluded words of the starter profiles are German now, one for one, except that the profile Vegetarisch also excludes `Fisch`, as its description already said. An unknown path under `/api/` answers `404` and no longer the page.

## Review

Not invoked yet.
