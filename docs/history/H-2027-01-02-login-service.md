---
id: H-2027-01-02-login-service
title: Foodie signs in at the login service
adrs: [ADR-0002, ADR-0003, ADR-0010]
skills: [r-plan, r-record, r-develop, r-node, r-shell, r-review, r-security, r-privacy, r-ux-ui-design, r-api-design, r-observability, r-performance]
roadmap: []
proposals: []
---

# Foodie signs in at the login service

## Plan

Foodie on its own lets the login service `rbe/orgme-login` sign the browser in, when its image is on the machine. Out of scope: Foodie under OrgMe, the launcher, and `make dev`.

- rule change: [ADR-0003](../adr/ADR-0003.md): "Own login service", 2027-01-01.
- rule change: [ADR-0010](../adr/ADR-0010.md): "Own login service", 2027-01-01. Decision 2 names the cookie and the open `GET /health`.
- rule change: [ADR-0002](../adr/ADR-0002.md): "Own login service", 2027-01-01. Its description of the API no longer says that there is no authentication.
- size: large, because it changes who may call the API and adds a protocol.
- boundary: `server/login-gate.mjs` decides who may pass, and only it asks `server/login-service.mjs`. The routes know nothing of the sign-in.
- pattern: the gate is the same file as in `rbe/bookmarks`, because the contract package holds no server code ([ADR-0001 of rbe/orgme-contract](https://github.com/rbe/orgme-contract/blob/main/docs/adr/ADR-0001.md), alternatives).
- security: two new open routes, one secret read from a folder, one new outbound address on this machine.
- privacy: no personal data. No token and no code in the log.
- ux-ui-design: a link "Abmelden", and a notice when the sign-in ends. German and English.
- api-design: no body changes. Each route except `/health` can now answer `403` and `503`, and `shared/openapi.json` says so.
- observability: one line for each failure of the service.
- performance: at most one question a minute for each token.
- plan review: `r-reviewer` reads the plan together with the code, see Review.

## Develop

- node: the language skill for the server and the page.
- shell: `scripts/login-service.sh`, the same script as in `rbe/bookmarks`.
- Decided: the server writes the address of the service into `index.html`, because the page then needs no new route. If wrong: a route can replace it.

## Review

- security: `r-reviewer` tried every kind of route, encoded addresses, `HEAD`, large bodies, and aborted requests against the gate. It found no way past the gate.
- privacy: no personal data. No token and no code in the log.
- ux-ui-design: an open dialog covered the notice of the page, and a click beside it lost the input. Fixed: the problem text in the dialog holds the link too.
- api-design: each route except `/health` names `403` and `503` in `shared/openapi.json`.
- observability: each failure of the service writes one line.
- performance: one question a minute for each token, proven by a test.

Other findings, all fixed: the diary told the owner to start the app when the sign-in had ended. The plan did not name the change of [ADR-0010](../adr/ADR-0010.md). The tests did not ask the planner, and no test covered a save after a new sign-in. The README and [ADR-0002](../adr/ADR-0002.md) still said that the API has no authentication.

Tested with the two images in a real browser: sign-in, sign-out, and the notice a minute later. The link in a dialog is tested only in `happy-dom`. Not tested on a Mac.

Gates: `make gates` passed after the last edit.

- plan: proven: the owner signs in, and a request without a sign-in is refused on the diary, the planner, and the persons, `server/login-gate.test.mjs`.
- plan: proven: nothing changes under OrgMe and without the variable, `server/login-gate.test.mjs`.
- plan: proven: `make run` starts the service only with its image and on port 8446, `scripts/login-service.test.mjs`.
- plan: proven: the page shows the sign-out and the notice, `src/Login.test.tsx` and `src/App.test.tsx`.
- plan: proven: a dialog keeps the input and saves it after a new sign-in, `src/planer/FlatsPage.test.tsx`.
- regression: none, this change fixes no fault.
