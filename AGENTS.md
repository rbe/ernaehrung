# Agent notes

The Makefile is the interface. A laptop and CI run the same targets. Workflow YAML calls `make`.

Podman is the only container engine. Node 24 stays in the image, so the host does not need Node.

Do not commit `data/`.

Do not weaken the workflow contract test to make a one-off pass.

A push to `master` or `main` runs the publish jobs. Any other branch stops before publish. `workflow_dispatch` can start one publish job.

Packages and images leave out `.claude/`, `AGENTS.md`, and `docs/`.

See [docs/pipeline-rules.md](docs/pipeline-rules.md), [BUGS.md](BUGS.md), [WAVES.md](WAVES.md), and [FEATURES.md](FEATURES.md).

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
