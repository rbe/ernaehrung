# Agent notes

The Makefile is the interface. A laptop and CI run the same targets. Podman is the only container engine.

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
| Linux binary | `build/ernaehrung` |
| macOS binary | `build/ernaehrung-macos` |

`NAME` in the Makefile is the npm package name and the GitHub repository name. Do not commit `data/`.

## Commands

- `npm start` is the Vite dev server.
- `make run` and `make stop` are the Podman HTTPS server. `make run` builds the image.
- `make build` is the CI build: the Linux binary, the image, and both smokes.
- `make ci` is a branch push through `report`: `setup`, `build`, `test`, `npm-package`, and `report`. It does not publish.
- `make setup` checks a `v*` tag, runs `npm ci`, and runs `npm audit`. Audit prints advisories and does not fail the target.
- `make test` runs the tests with a coverage report and test output.
- `make npm-package` packs the npm tarball into `build/` and smokes the packed CLI.
- `make macos-package` builds the Apple silicon binary. It runs on macOS only and uses Node 24 already on PATH.
- `make publish-npm` publishes to npm and refuses unless `NPM_PUBLISH=true`.
- `make publish-container` pushes the image `ghcr.io/rbe/ernaehrung`.
- `make publish-github` writes `build/SHA256SUMS` and `build/notes.md`.
- `make help` lists every target. A description that starts with "Match CI" is a step the GitHub workflow runs.

## Node and containers

Node 24. The workflow sets `NODE_VERSION` and `IMAGE_NAME` once. Host jobs run inside the Node 24 image, so the host does not need Node. `make macos-package` and `make publish-npm` are the exceptions: codesign and npm provenance need the host. Do not add Docker or a second image build.

## Workflows

One workflow, `.github/workflows/ci.yml`. YAML calls `make`. It does not call `npm ci`, `npm test`, or `npm pack`. Each job calls the Makefile target with the same name. The workflow does not call `host-checks`.

The jobs, in order, are `setup`, `build`, `test`, `npm-package`, `macos-package`, `report`, `publish-npm`, `publish-container`, and `publish-github`.

A branch push runs through `report` and does not publish. A `v*.*.*` tag runs the same jobs and then publishes. `workflow_dispatch` starts one selected job on the chosen ref, and that manual publish is allowed to push. `publish-npm` still publishes on a tag only when the repository variable `NPM_PUBLISH` is `true`. A manual run of `publish-npm` is the exception. The image is `ghcr.io/rbe/ernaehrung`.

There is no `pull_request` trigger. A same-repo pull request is not tested twice. Fork pull requests do not run CI.

`test` writes coverage and test output. `report` collects those artifacts and skips when none exist. Jobs pass artifacts forward. `npm audit` is a warning, not a failure. GHCR login and `gh release` stay in the workflow file.

`scripts/workflows.test.mjs` locks this contract. Do not weaken those assertions to make a one-off change pass.
