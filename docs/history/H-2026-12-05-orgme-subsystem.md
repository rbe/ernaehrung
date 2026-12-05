---
id: H-2026-12-05-orgme-subsystem
title: The diary as a subsystem of OrgMe
status: started
adrs: [ADR-0010, ADR-0001, ADR-0003]
skills: [r-plan, r-develop, r-review, r-record, r-node, r-security, r-privacy, r-ux-ui-design, r-api-design, r-observability, r-performance]
roadmap: [W-1]
proposals: []
---

# The diary as a subsystem of OrgMe

## Plan

The slice is slice 6 of P-4 of rbe/finanzdesk (W-33 there). It copies the pattern of the dashboard, which was slice 5. The owner chose on 2026-12-05 that the food planner of OrgMe moves into this repository (W-40 of rbe/finanzdesk). This slice connects only the diary. The move of the food planner is a later slice of rbe/finanzdesk.

Slice: the diary follows contract version 2 of rbe/orgme-contract, and exports its page and its sidebar group as `ernaehrung/ui` in the look of `@rbe/orgme-ui`. Out of scope: the OrgMe side (W-33 of rbe/finanzdesk) and the food planner.

Boundary and pattern: the diary server owns the diary file and the token file. OrgMe calls only the HTTP API, and the page calls only `apiBase`. The UI package imports `@rbe/orgme-ui` and defines no colour, font, or breakpoint.

ADR: [ADR-0010](../adr/ADR-0010.md). [ADR-0001](../adr/ADR-0001.md) and [ADR-0003](../adr/ADR-0003.md) each get one sentence that points to it.

## Develop

- `server/subsystem.mjs` is new: the subsystem folder, the token file, the bearer check, and the body of `GET /health`.
- `server/server.mjs` answers `GET /health`, refuses each route without the token, and can listen with plain HTTP. Every error answer is now JSON, also `403`, `404`, and `500` of the page.
- `server/cli.mjs` applies `ORGME_SUBSYSTEM_DIR` after the flags and loads the token file before it listens. Without the variables the server runs as before.
- `shared/openapi.json` adds `GET /health`, the `401` answers, and the security scheme `bearer`. `shared/types.ts` is regenerated with `shared/generate.mjs`. `make contract-check` runs `orgme-contract-check` of `@rbe/orgme-contract` v0.2.0 on the file.
- `src/App.tsx` is now `src/DiaryPage.tsx` with the prop `apiBase`. `src/api.ts` builds each URL from `apiBase`. `src/ui/index.ts` exports `navGroup`, `routes`, `ernaehrungUi`, and `DiaryPage`. `src/main.tsx` shows the diary inside `Shell` and `Sidebar` of `@rbe/orgme-ui` v0.1.0 and no longer imports the font packages.
- `src/styles.css` applies only inside `.ernaehrung-ui` and uses the variables of `@rbe/orgme-ui`. The symptom scale keeps its five severity colours, because the design package has no heat scale.
- `package.json` is version 1.1.0, exports `./ui`, lists `src` in `files`, and has no `prepack` script any more, so that a Git install of the package builds nothing. `scripts/pack-list.test.mjs` now expects `server/subsystem.mjs` and `src/` in the package, and no test file.
- The Makefile and the Containerfile give npm the token `DEPS_TOKEN` for the two private packages.
- Tests: `server/subsystem.test.mjs` and `src/ui/ui.test.ts` prove [ADR-0010](../adr/ADR-0010.md). `shared/contract.test.mjs` now expects the health route and the bearer scheme.
- Language skill: r-node.

## Review

- security: the token is compared with `timingSafeEqual`, written with mode `0600` and flag `wx`, and is in no log line and no answer. A test proves that a `401` body does not hold the token. Plain HTTP binds `127.0.0.1` only.
- privacy: no new personal data. The diary file stays under the folder of the subsystem, and the tests use no real diary data.
- ux-ui-design: the styles apply only inside `.ernaehrung-ui` and take the variables of `@rbe/orgme-ui`. The German texts, the load error, and the reload control stay. Not looked at in a browser.
- api-design: `GET /health` and the `401` answers are in `shared/openapi.json`, and `make contract-check` passed.
- observability: one line names a new token file. A refused token file stops the start with a message that names the file and the mode.
- performance: `GET /health` reads no file. The check of the token is one comparison for each request.
- Gates: `make gates` passed with `TOOLS=host` and Node 24: editorconfig, format, lint (no warning), test (47 tests), integration (no entry), coverage (68 % of the changed lines; `DiaryPage.tsx` has no component test, as `App.tsx` had none).
- Not run: `make build` and the image smoke check, because the cloud session has no Podman.

## Release

Not invoked yet.
