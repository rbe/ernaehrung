# Agent notes

The Makefile is the interface. A laptop and CI run the same targets. Workflow YAML checks out, moves artifacts, and calls `make`. Registry login is `make login`. `sdlc.mk` is the shared makefile, included unchanged.

Podman is the only container engine. Node 24 stays in the image, so the host does not need Node.

Do not commit `data/`.

Do not weaken the workflow contract test to make a one-off pass.

`publish-container` runs on a push to the default branch (`master`) and when `workflow_dispatch` selects that job. Any other branch stops before publish. A tag push does not start a run. After tagging `vX.Y.Z`, start `publish-container` from the Actions tab.

A published image is tagged `MAJOR.MINOR.PATCH-<run>` from `make version`. On the default branch it is also tagged `latest`. A manual publish from any other ref tags the version only and does not move `latest`. That version is the nearest strict `vMAJOR.MINOR.PATCH` tag, without the `v`, and the GitHub run number. There is no `edge` tag, no `sha` tag, and no bare version tag. If the commit has no reachable strict tag, or a nearer pre-release tag, publish fails instead of inventing a version.

After a successful push on the default branch, the same job runs `cleanup-container-versions`. That keeps this run and the next-lower run number on the same `MAJOR.MINOR.PATCH` line. It does not delete a version that still has `latest` or any tag other than `MAJOR.MINOR.PATCH-<run>`. A missing GHCR package is an empty list, so the first cleanup deletes nothing. Off the default branch, cleanup deletes nothing. If publish is skipped or fails, it deletes nothing.

The jobs are `setup`, `build`, `test`, `docs`, `publish-container`, and `report`. `build`, `test`, and `docs` run beside each other after `setup`. `docs` needs only `setup`. `publish-container` needs `build` and `test`. The first `make` in `setup` is `cleanup-actions-artifacts`.

The pipeline does not publish a GitHub release. Delivery is the container image.

`server/` is the HTTP server. `shared/openapi.json` is the API contract, and `shared/types.ts` is generated from it. `client/` is the package `@rbe/ernaehrung-client`. `.github/workflows/publish-client.yml` packs that package, creates a GitHub Release, and publishes it to GitHub Packages on `workflow_dispatch` and tags `client-v*`. The app workflow does not do that.

`report` is the last job. It still runs when `publish-container` is skipped or fails.

Every upload sets `retention-days`: 1 for intermediates, 14 for `report` and rendered docs.

Packages and images leave out `.claude/`, `AGENTS.md`, and `docs/`.

## Product

| | |
| --- | --- |
| Name | ernaehrung |
| Vite dev server | http://127.0.0.1:5174 (`npm start`) |
| Podman HTTPS server | https://127.0.0.1:4174 (`make run`) |
| Data file | `data/tagebuch.json` |
| Data env | `ERNAEHRUNG_FILE` |
| API | `/api/tagebuch` |
| Smoke needle | `eintraege` |
| Image | `ghcr.io/rbe/ernaehrung` |

`NAME` in the Makefile is the npm package name and the GitHub repository name.

## Notes

- [Waves](docs/WAVES.md)
- [Features](docs/FEATURES.md)
- [Bugs](docs/BUGS.md)
- [Pipeline rules](docs/pipeline-rules.md)
