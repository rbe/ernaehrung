---
id: H-2026-11-27-ralfskills-v080
title: Move to RalfSkills 4c028a8 (v0.8.0)
status: closed
adrs: [ADR-0008]
skills: [r-plan, r-develop, r-review, r-release, r-record, r-node, r-project-setup, r-github-pipeline]
roadmap: []
proposals: []
---

# Move to RalfSkills 4c028a8 (v0.8.0)

## Plan

The owner chose to use the shared docs renderer, drop the workflow test, and publish a multi-arch image.

## Develop

`apm.yml` pins the commit 4c028a8 and no longer lists `r-upgrade-node-components`. The Node upgrade facts are in `r-node/references/upgrade.md`. The Makefile sets `DOCS_OPTIONS` and no `DOCS_CMD`. The files `scripts/render-docs.mjs`, `scripts/render-docs.test.mjs`, and `scripts/workflows.test.mjs` are deleted. [ADR-0008](../adr/ADR-0008.md) and the image statements in `README.md`, `docs/anleitung.md`, and `docs/pipeline.md` now describe the shared renderer and `linux/amd64` plus `linux/arm64`.

## Review

The gates `editorconfig`, `format`, `lint`, `test` (10 files, 37 tests), `integration`, `coverage`, `docs`, and `check-docs` passed. The image was not built here, so multi-arch publish is not run. The `ci.yml` shape is left to the contract report of `r-github-pipeline`.

## Release

Not invoked: the owner merges the pull request.
