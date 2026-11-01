# Agent notes

The Makefile is the interface. A laptop and CI run the same targets. Podman is the only container engine. Pipeline rules: [docs/pipeline-rules.md](docs/pipeline-rules.md).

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

`NAME` in the Makefile is the npm package name and the GitHub repository name. Do not commit `data/`.

## Commands

- `npm start` is the Vite dev server.
- `make run` and `make stop` are the Podman HTTPS server. `make run` builds the image.
- `make build` is the CI build: the Linux binary, the image, and both smokes.
- `make ci` is a branch push through `report` and `docs`: `setup`, `build`, `test`, `npm-package`, `report`, and `docs`. It does not publish.
- `make setup` checks a `v*` tag, runs `npm ci`, and runs `npm audit`. Audit prints advisories and does not fail the target.
- `make test` runs the tests with a coverage report and test output.
- `make npm-package` packs the built app from `dist` plus the runtime scripts. It does not run `npm run build` again.
- `make docs` renders `docs/` to HTML in `build/docs`. That output is not part of the package or the image.
- `make publish-npm` publishes that tarball and refuses unless `NPM_PUBLISH=true`. It does not pack again.
- `make publish-container` pushes the image `ghcr.io/rbe/ernaehrung`.
- `make publish-github` writes `build/SHA256SUMS` and `build/notes.md`.
- `make help` lists every target. A description that starts with "Match CI" is a step the GitHub workflow runs.

## Node and containers

Node 24. The workflow sets `NODE_VERSION` and `IMAGE_NAME` once. Host jobs run inside the Node 24 image, so the host does not need Node. `make publish-npm` is the exception: npm provenance needs the host. Do not add Docker or a second image build.

## Workflows

One workflow, `.github/workflows/ci.yml`. YAML calls `make`. It does not call `npm ci`, `npm test`, or `npm pack`. Each job calls the Makefile target with the same name. The workflow does not call `host-checks`.

The jobs, in order, are `setup`, `build`, `test`, `npm-package`, `report`, `docs`, `publish-npm`, `publish-container`, and `publish-github`. Delivery of the app is the container image.

`build` and `test` both need `setup`, so they run beside each other. `docs` has no needs and renders `docs/` beside them. `npm-package` needs `build` and `test`, downloads the artifact `build`, and packs only the built app. `report` needs `test`. The three publish jobs need `report` and the job that produced their file. They do not need each other, and they do not download the rendered docs. `publish-github` needs `npm-package` and downloads that artifact. A manual `publish-github` still runs `build`, `test`, and `npm-package`. `.npmignore` and `.containerignore` keep `.claude/`, `AGENTS.md`, `docs/`, and other private files out of the tarball and the image.

A branch push runs through `report` and does not publish. A `v*.*.*` tag runs the same jobs and then publishes. `workflow_dispatch` starts one selected job on the chosen ref, and that manual publish is allowed to push. `publish-npm` still publishes on a tag only when the repository variable `NPM_PUBLISH` is `true`. A manual run of `publish-npm` is the exception. The image is `ghcr.io/rbe/ernaehrung`.

There is no `pull_request` trigger. A same-repo pull request is not tested twice. Fork pull requests do not run CI.

`test` writes coverage and test output. `report` collects those artifacts and skips when none exist. Jobs pass artifacts forward. `npm audit` is a warning, not a failure. GHCR login and `gh release` stay in the workflow file.

`scripts/workflows.test.mjs` locks this contract. Do not weaken those assertions to make a one-off change pass.
