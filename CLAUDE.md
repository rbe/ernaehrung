# ernaehrung

A local food and symptom diary (Verträglichkeitstagebuch): meals, symptoms, and an analysis that compares meals with and without a feature. A food planner stands beside it: presence, meals, recipes, and a shopping list.

This project ships as a container image, with a manual publish from the default branch `master`. The client package `@rbe/ernaehrung-client` ships from `.github/workflows/publish-client.yml` on a tag `client-v*`.

| Product             | Value                                                     |
| ------------------- | --------------------------------------------------------- |
| Image               | `ghcr.io/rbe/ernaehrung`                                  |
| Vite dev server     | http://127.0.0.1:5174 (`make dev`)                        |
| Podman HTTPS server | https://127.0.0.1:8446 (`make run`)                       |
| Diary file          | `data/tagebuch.json`, changed by `ERNAEHRUNG_FILE`        |
| Planner folder      | `planer/` beside the diary file                           |
| API                 | `/api/tagebuch` and `/api/planer/`, `shared/openapi.json` |
| Smoke needle        | `eintraege`                                               |

`NAME` in the Makefile is the npm package name and the GitHub repository name. The UI text is German and English, and the user docs are German.

@.claude/skills/r-project-setup/rules.md
