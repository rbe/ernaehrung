# Pipeline rules

The shared part is the same in every repository. Change it everywhere or nowhere. This repository's facts go under "This repository" and "Divergences".

## Shared rules

The Makefile is the interface. A laptop and CI run the same targets, and a target does the same thing in both places. The workflow calls `make` and moves artifacts. It holds no other logic. Podman is the only container engine. The toolchain runs in a pinned image, so the host needs make, Podman, git, and gh.

`sdlc.mk` at the repository root is the shared makefile. It is byte-identical to the canonical copy. The project Makefile sets `IMAGE`, `PACKAGE`, and `KEEP_VERSIONS`, includes `sdlc.mk`, and defines the project targets.

There is one workflow, `.github/workflows/ci.yml`. Jobs, in order: `setup`, then `build`, `test`, and `docs` beside each other, then `publish-container` (needs `build` and `test`), then `report`. A repository that ships a release asset adds `publish-github`, which also needs `build` and `test`. Each job runs the make target with its name.

`publish-*` runs on a push to the default branch and when `workflow_dispatch` selects it. A tag push does not start a run. Any other branch runs through `report` and does not publish. A manual publish runs `build` and `test` first. In-progress runs are cancelled only off the default branch.

The published version is the nearest `vMAJOR.MINOR.PATCH` tag, without the `v`, plus `-` and the GitHub run number. A default-branch publish also tags `latest`, then keeps that run and the next-lower run number on the same `MAJOR.MINOR.PATCH` line. A manual publish from any other ref tags the version only: it does not move `latest` and cleanup deletes nothing. There is no `edge`, `sha-*`, or bare version tag. No such tag, or a nearer pre-release tag, fails the publish. Cleanup does not delete a GHCR version that still carries `latest` or any tag other than `MAJOR.MINOR.PATCH-<run>`. A missing GHCR package (HTTP 404) is an empty list, so the first publish's cleanup does not fail the job. A skipped or failed publish deletes nothing.

Every upload sets `retention-days`: 1 for intermediates, 14 for `report` and rendered docs. `setup` starts with `cleanup-actions-artifacts`, which deletes this repository's other artifacts once they are an hour old. The current run's artifacts stay, and so do `report` and `docs`.

`report` is last. It still runs when an earlier job fails or is skipped. It writes `build/report/index.md`.

Packages and images contain the tested build only. `.containerignore` keeps out `.claude/`, `.cursor/`, `AGENTS.md`, `CLAUDE.md`, and `docs/`.

## This repository

| | |
| --- | --- |
| Image | `ghcr.io/rbe/ernaehrung` |
| Default branch | `master` |
| Toolchain | Node 24 in the image |
| Smoke | `/api/tagebuch` contains `eintraege` |
| Delivery | container image only |

`cleanup-container-versions` keeps this run and the next-lower run number on that line for `ghcr.io/rbe/ernaehrung`. It leaves a version that still has `latest` or any tag other than `MAJOR.MINOR.PATCH-<run>`. A missing package is an empty list. The pipeline does not publish a GitHub release.

## Divergences

Each entry names the shared rule, what differs, and why.

- Rule: `build` produces the app and saves the image tar on every run. Here: `build` also builds and smokes the Linux binary `build/ernaehrung`. Why: `npm run package:binary` is part of this repository's build. The image still runs the Node server.
- Rule: `setup` installs dependencies, audits them, and packs `node_modules`. Here: when `GITHUB_REF` is a `v*` tag, `setup` also checks that the tag matches `package.json`. Why: a checkout of a version tag should agree with the package version. The workflow does not run on a tag push.
- Rule: the image smoke checks one URL. Here: the smoke also requires `id="root"` on `/`. Why: the API needle does not prove the app shell was the document that was served.
- Rule: there is one workflow, `.github/workflows/ci.yml`. Here: `.github/workflows/publish-client.yml` also publishes `@rbe/ernaehrung-client` on `workflow_dispatch` and tags `client-v*`. Why: a depending app needs that TypeScript client, and that release is separate from the container image.
