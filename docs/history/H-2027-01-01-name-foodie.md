---
id: H-2027-01-01-name-foodie
title: The project has the name foodie
adrs: [ADR-0001, ADR-0002, ADR-0003, ADR-0007, ADR-0010, ADR-2026-12-25-qth, ADR-2026-12-29-fvt]
skills: [r-plan, r-develop, r-review, r-record, r-node, r-shell, r-api-design, r-security, r-privacy, r-ux-ui-design, r-observability, r-performance]
roadmap: []
proposals: []
---

# The project has the name foodie

## Plan

The project, its command, its image, its packages, its variables, its demo folders, and its name in `GET /health` are `foodie`. Before, they were `ernaehrung`. The links to the board name `rbe/bookmarks`. The GitHub repositories already have the new names. The version is 2.0.0 for the program and for the client. Out of scope: the stored data of the owner, which `make move-names` of `rbe/orgme` moves, also the launcher folder `~/.local/share/ernaehrung`, and `rbe/ralfskills` in `apm.yml`.

- size: large, because more than 20 files change.
- boundary: `server/subsystem.mjs` owns the name in the contract, the Makefile owns the name of the image, and `src/transfer.ts` alone writes the JSON export, whose form does not change.
- plan review: read by the orchestrator. The marker `ernaehrung-tagebuch` of the JSON export must stay, because it is in saved files, and the German words such as "Ernährungsprofile" are no name of the project.
- security: the listener, the token check, and the certificate stay as they are. Only the names of the variables change.
- privacy: no new personal data, and the demo data stays invented.
- ux-ui-design: the title of the group in OrgMe is "Foodie" in both languages. The names of the pages stay.
- api-design: each route stays. The name in `GET /health` and the variables change, `ERNAEHRUNG_*` becomes `FOODIE_*`. This breaks a caller that reads the name, so the version is 2.0.0. The client was never published.
- observability: the messages of the command name `foodie`.
- performance: no data path changes.

## Develop

The pin of `@rbe/orgme-contract` moves to v0.19.0, the version that lists `foodie`. The names changed in the code, the tests, the contract file, the client, the Makefile, and the documents. The language skills are `r-node` and `r-shell`.

- Decided: `/api/tagebuch` and `tagebuch.json` stay, because they name the diary and not the project. If wrong: one more rename of a route.
- Decided: the key of the language in the browser storage gets a new name, so the language starts at its default once. If wrong: the owner chooses it again.
- Decided: an old variable such as `ERNAEHRUNG_FILE` has no effect and no message. If wrong: a start with the old variable shows an empty diary in `data/`.

## Review

All six gates passed on this machine with `TOOLS=host` after the last edit, and no test was skipped. `make integration` runs nothing here. The image was not built here, because there is no Podman; the CI job `build` builds it and runs the smoke check.

- security: no secret in the diff; the listener, the token check, and the limits of the input are unchanged.
- privacy: no personal data in the diff, and the demo data is the same.
- ux-ui-design: only the title of the group and three texts have another word.
- api-design: the contract file, the types, the handler, and the client have the same new name, and `shared/contract.test.mjs` compares them.
- observability: no message has new content, only another name.
- performance: no data path changes.
- r-reviewer: four findings. Fixed here: the test of the export marker, the README section about the change of the name, and the glossary row. The missing line `rule change:` stays open, because the owner has not written words about these rules. So the merge waits for the owner.
- regression: none, this change fixes no fault.
- plan: proven: the command, the name in `GET /health`, and the variables, `server/cli.test.mjs` and `server/subsystem.test.mjs`.
- plan: proven: the files of the package, `scripts/pack-list.test.mjs`.
- plan: proven: the demo folders, `scripts/demo/demo-data.test.mjs`.
- plan: proven: the title "Foodie" in both languages, `src/ui/ui.test.ts`.
- plan: proven: the marker of the JSON export stays, `src/transfer.test.ts`.
- plan: proven: no old name is left outside the export marker and the texts about the rename, `git grep` over the repository.

Left alone: `rbe/ralfskills` in `apm.yml`, and the image `ghcr.io/rbe/ernaehrung`, which GitHub does not rename.
