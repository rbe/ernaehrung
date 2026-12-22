---
id: H-2026-12-22-image-from-build-dist
title: The image holds the tested build output
status: closed
adrs: [ADR-0001]
skills: [r-develop, r-review, r-node, r-record]
roadmap: []
proposals: []
---

# The image holds the tested build output

## Plan

`r-plan` was not invoked. The owner approved this work on 2026-12-22. The RalfSkills rule R-202 says that the Containerfile compiles nothing.

## Develop

`make build` writes the page, the server files, `shared/`, and the production dependencies (`ajv` and 4 packages) to `build/dist`. It fails if one of them holds a native module. The `Containerfile` has one stage and one `COPY`. CI hands `build/dist` to `publish-container`. `make run` needs `make build` first.

## Review

`make gates` passed. `make build` passed its smoke check. An independent review found that no test checked the files of `build/dist`. `scripts/pack-list.test.mjs` now checks that no private file is staged. The amd64 and arm64 images were built. The arm64 image was not started. The publish was not run.

## Release

The merge of the branch `claude/project-thread-4ocdh8` into `master` ships this slice.
