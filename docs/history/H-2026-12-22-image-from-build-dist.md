---
id: H-2026-12-22-image-from-build-dist
title: The image holds the tested build output
status: started
adrs: [ADR-0001]
skills: [r-develop, r-node, r-record]
roadmap: []
proposals: []
---

# The image holds the tested build output

## Plan

`r-plan` was not invoked. The owner approved this work on 2026-12-22. RalfSkills rule R-202 says that the Containerfile compiles nothing. `make build` writes the tested output to `build/dist`. The image copies only that output. `shared/validate.mjs` imports `ajv`, so `build/dist` holds the production dependencies.

## Develop

`make build` runs `npm run build` and copies the page, the server files, `shared/`, and `package.json` to `build/dist`. It then runs `npm ci --omit=dev --ignore-scripts` in `build/dist`. That installs `ajv` and 4 packages that `ajv` needs. `make build` fails if one of them holds a native module. The working `node_modules` stays as it is. The `Containerfile` has one stage and one `COPY`. `make run` and `make image` now need `build/dist`, so `make build` comes first. The CI workflow hands `build/dist` to `publish-container` in place of the image tar. The test `scripts/pack-list.test.mjs` also checks the `Containerfile`. `r-node` was used for the test.

## Review

Not invoked yet.

## Release

Not invoked yet.
