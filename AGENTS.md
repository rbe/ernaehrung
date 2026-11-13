# Agent notes

The Makefile is the interface. A laptop and CI run the same targets. Workflow YAML calls `make`.

Podman is the only container engine. Node 24 stays in the image, so the host does not need Node.

Do not commit `data/`.

Do not weaken the workflow contract test to make a one-off pass.

A push to `master` or `main` runs `publish-container`. Any other branch stops before publish. `workflow_dispatch` can start `publish-container`, and that run publishes.

The jobs are `setup`, `build`, `test`, `docs`, `publish-container`, and `report`. `build`, `test`, and `docs` run beside each other after `setup`. `docs` needs only `setup`. `publish-container` needs `build` and `test`.

The pipeline does not publish a GitHub release. Delivery is the container image.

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
