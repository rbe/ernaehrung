# Agent notes

The Makefile is the interface. A laptop and CI run the same targets. Workflow YAML calls `make`.

Podman is the only container engine. Node 24 stays in the image, so the host does not need Node.

Do not commit `data/`.

Do not weaken the workflow contract test to make a one-off pass.

A push to `master` or `main` runs `publish-container`. Any other branch stops before publish. `workflow_dispatch` can start `publish-container`, and that run publishes. A `v*` tag publishes the image too, with the same tag as any other publish.

A published image is tagged `<version>-<run>` from the nearest reachable `v*` tag on the commit, plus `latest`. The run number is the GitHub run number. `latest` moves to that image and is not another package version. There is no `edge` tag, no `sha` tag, and no bare version tag. If the commit has no reachable `v*` tag, publish fails instead of inventing a version. A `v*` tag push does not publish the bare version as a second tag.

After a successful push, `publish-container` runs `prune-container-versions`. That keeps the published package version and exactly one former, and deletes every older package version of `ghcr.io/rbe/ernaehrung`. If only one version exists, it deletes nothing. If publish is skipped or fails, it deletes nothing.

The jobs are `setup`, `build`, `test`, `docs`, `publish-container`, and `report`. `build`, `test`, and `docs` run beside each other after `setup`. `docs` needs only `setup`. `publish-container` needs `build` and `test`.

The pipeline does not publish a GitHub release. Delivery is the container image.

`server/` is the HTTP server. `shared/openapi.json` is the API contract, and `shared/types.ts` is generated from it. `client/` is the package `@rbe/ernaehrung-client`. `.github/workflows/publish-client.yml` packs that package, creates a GitHub Release, and publishes it to GitHub Packages on `workflow_dispatch` and tags `client-v*`. The app workflow does not do that.

`report` is the last job. It still runs when `publish-container` is skipped or fails.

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
