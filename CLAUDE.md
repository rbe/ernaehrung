# ernaehrung

A local food and symptom diary (Verträglichkeitstagebuch): meals, symptoms, and an analysis that compares meals with and without a feature. A food planner stands beside it: presence, meals, recipes, and a shopping list.

`CLAUDE.md` is the only entry file. The skills are under `.claude/skills/`.

Stages, in order: `r-plan`, `r-develop`, `r-review`, `r-release`. A new or vague request starts at `r-plan`. A request that names a source file, a failing test, or a roadmap defect starts at `r-develop`. Other skills: `r-record`, `r-project-report`, `r-project-setup`, `r-github-pipeline`, `r-skills-review`, `r-component-upgrade`, `r-onboard`, `r-system-state-report` (say `state report`), `r-board-merge-report`, `r-board-merge`. Language skills: `r-node`, `r-shell`. Subskills `r-plan` asks and `r-review` checks: `r-security`, `r-privacy`, `r-ux-ui-design`, `r-api-design`, `r-observability`, `r-performance`. A project skill is an extra name listed here. If `CLAUDE.md` lists a project skill `<project>-<stage>`, the stage reads it after its own steps. The addendum holds only what is true for that project. There is no project skill.

This project ships as a container image, with a manual publish from the default branch `master`. The client package `@rbe/ernaehrung-client` ships from `.github/workflows/publish-client.yml` on a tag `client-v*`.

| Product             | Value                                                     |
| ------------------- | --------------------------------------------------------- |
| Image               | `ghcr.io/rbe/ernaehrung`                                  |
| Vite dev server     | http://127.0.0.1:5174 (`npm start`)                       |
| Podman HTTPS server | https://127.0.0.1:8446 (`make run`)                       |
| Diary file          | `data/tagebuch.json`, changed by `ERNAEHRUNG_FILE`        |
| Planner folder      | `planer/` beside the diary file                           |
| API                 | `/api/tagebuch` and `/api/planer/`, `shared/openapi.json` |
| Smoke needle        | `eintraege`                                               |

`NAME` in the Makefile is the npm package name and the GitHub repository name. The UI text and the user docs are German.

The general rules, the Agents section, and the communication contract stand once, in `rules.md` of `r-project-setup`. The next line imports that file. Do not copy it here.

@.claude/skills/r-project-setup/rules.md
