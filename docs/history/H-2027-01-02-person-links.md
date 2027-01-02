---
id: H-2027-01-02-person-links
title: OrgMe lists and changes the person links of the planner
adrs: [ADR-2026-12-25-qth, ADR-0010, ADR-0002]
skills: [r-plan, r-develop, r-review, r-release, r-record, r-node, r-security, r-privacy, r-ux-ui-design, r-api-design, r-observability, r-performance]
roadmap: []
proposals: []
---

# OrgMe lists and changes the person links of the planner

## Plan

The planner answers every link of its persons to a person of OrgMe, and moves or removes one link when OrgMe asks. This is [rule 21 of ADR-0001 of rbe/orgme-contract](https://github.com/rbe/orgme-contract/blob/main/docs/adr/ADR-0001.md). Out of scope: the pages of this program, and the pages of OrgMe, which have their own pull request.

- Question: what when two windows change one link? Answer: the change names the id that the owner saw, and the answer is `409` when the link is another one now (rule 21).
- size: normal, because rule 21 of the contract already decides the protocol, and the stored format stays.
- boundary: `linked-persons.mjs` owns what OrgMe sees of a person, `planner-api.mjs` maps the routes, and `records.mjs` stores a person. The pattern is the optional route with a flag in the health body, as for `GET /persons`.
- rules: [ADR-2026-12-25-qth](../adr/ADR-2026-12-25-qth.md), [ADR-0010](../adr/ADR-0010.md), [ADR-0002](../adr/ADR-0002.md).
- rule change: [ADR-2026-12-25-qth](../adr/ADR-2026-12-25-qth.md), [ADR-0010](../adr/ADR-0010.md), [ADR-0002](../adr/ADR-0002.md): "Build it", 2027-01-02.
- api change: shared/openapi.json: "Build it", 2027-01-02.
- The quoted answer is the choice of the owner on a card that said: "You remove or move a link on the page of a person and see broken links. Changes OrgMe, the contract, Argos, foodie, and erechnung."
- security: two routes behind the token of each route. The three texts have limits, and a wrong body answers `400`.
- privacy: a link holds the name of a person, which `GET /persons` already answers to OrgMe. Nothing leaves the machine.
- ux-ui-design: no screen changes here.
- api-design: GET answers the list, and POST is an action with `204`, `400`, `404`, and `409`, as rule 21 says.
- observability: the routes use the log lines and the error bodies of the other routes.
- performance: the list reads the persons file once and a change twice, which has at most 50 persons.

## Develop

`GET` and `POST /person-links` are in `server/planer/planner-api.mjs`, and `linked-persons.mjs` holds their rules. The `key` is the id of the person in the planner. The version is 2.3.0. r-node is the language skill.

- Decided: the planner never answers `unused`, because each of its persons is a record of its own. If wrong: a person without a use stays, as it does today.

