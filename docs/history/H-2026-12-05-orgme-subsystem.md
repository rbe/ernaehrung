---
id: H-2026-12-05-orgme-subsystem
title: The diary as a subsystem of OrgMe
status: closed
adrs: [ADR-0010, ADR-0001, ADR-0003]
skills: [r-plan, r-develop, r-review, r-record, r-node, r-security, r-privacy, r-ux-ui-design, r-api-design, r-observability, r-performance]
roadmap: [W-1]
proposals: []
---

# The diary as a subsystem of OrgMe

## Plan

Slice 6 of P-4 of rbe/finanzdesk (W-33 there), with the pattern of the dashboard. The owner chose on 2026-12-05 that the food planner moves here later (W-40 and W-45 of rbe/finanzdesk). This slice connects only the diary. Rule: [ADR-0010](../adr/ADR-0010.md).

## Develop

`server/subsystem.mjs` adds `GET /health`, the token file, and `ORGME_SUBSYSTEM_DIR` with plain HTTP on `127.0.0.1:4174`. `shared/openapi.json` has the bearer scheme, and `make contract-check` runs. `src/ui/index.ts` exports `ernaehrung/ui` with `DiaryPage` and `apiBase`. Styles apply only inside `.ernaehrung-ui`. Version 1.1.0.

## Review

`make gates` passed with `TOOLS=host` (47 tests), also after the merge of RalfSkills v0.19.0. Not run: `make build`, the image smoke check, and the page in a browser (no Podman). CI `setup` failed while the secret `DEPS_TOKEN` was missing.

## Release

PR 41 merged on 2026-12-05 as merge commit bd89392. The owner sets the tag `v1.1.0`.
