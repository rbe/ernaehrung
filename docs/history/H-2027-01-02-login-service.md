---
id: H-2027-01-02-login-service
title: Foodie signs in at the login service
adrs: [ADR-0003, ADR-0010]
skills: [r-plan, r-record, r-develop, r-node, r-shell, r-review, r-security, r-privacy, r-ux-ui-design, r-api-design, r-observability, r-performance]
roadmap: []
proposals: []
---

# Foodie signs in at the login service

## Plan

Foodie on its own lets the login service `rbe/orgme-login` sign the browser in, when its image is on the machine. Out of scope: Foodie under OrgMe, the launcher, and `make dev`.

- rule change: [ADR-0003](../adr/ADR-0003.md): "Own login service", 2027-01-01.
- size: large, because it changes who may call the API and adds a protocol.
- boundary: `server/login-gate.mjs` decides who may pass, and only it asks `server/login-service.mjs`. The routes know nothing of the sign-in.
- pattern: the gate is the same file as in `rbe/bookmarks`, because the contract package holds no server code ([ADR-0001](../adr/ADR-0001.md) of `rbe/orgme-contract`, alternatives). It uses only Node, because the image has no npm package.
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

Not invoked yet.
