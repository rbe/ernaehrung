# Pipeline rules

Locked 30 Oct 2026. This file is the workflow contract for `ernaehrung`.

## One workflow

One GitHub workflow file. Jobs, in order, using these names:

- `setup`
- `build` and `test` beside each other, both after `setup`
- `docs` beside `build` and `test`, needing only `setup`
- `publish-container` after `build` and `test`
- `report` last, after `publish-container`, including when `publish-container` is skipped or fails

Delivery is the container image `ghcr.io/rbe/ernaehrung`. The workflow does not publish a GitHub release.

A job calls the Makefile target with the same name. Do not call `host-checks` from the workflow. Split that into the separate targets the jobs run.

## Artifacts

Pass artifacts between jobs. Do not repeat a job’s work in a later job. A job that can run once its own inputs exist runs beside the others. Web apps do not build an OS-specific package.

`publish-container` needs `build` and `test`, and runs only after both succeed. It downloads the image archive from `build`. It does not build the image again. A manual run of `publish-container` still runs `setup`, `build`, and `test`.

The image contains the tested build only. `.gitignore`, `.npmignore`, `.dockerignore`, or `.containerignore` keep out `.claude/`, `AGENTS.md`, `docs/`, and any other instruction or private files. `docs` renders `docs/` as HTML. That output is not part of the image.

## Runs

A push to `master` or `main` runs `publish-container` after the jobs it needs. A `v*` tag publishes the image too. Any other branch stops before publish and still runs `report`. `workflow_dispatch` can start `publish-container`, and that manual publish is allowed to push. Choosing it still runs the jobs that produce its artifact. Latest major versions of GitHub Actions.

## Report and test

`test` writes a coverage report and test output when the tool can generate them. `report` is the last job. It runs after `publish-container` and still runs when that job is skipped or fails. It collects make output, script output, test results, coverage, and the publish result into one artifact: image tags, what was pushed, skipped, or failed, and why. It records that this repo does not publish a GitHub release. When coverage and test output are both missing, the report says so and still collects the rest of the run. When `test` wrote those files and `report` cannot download them, `report` fails after writing what it has.

## Names

Workflow-level variables hold the container image name and the Node version, so a rename happens in one place. The image is `ghcr.io/rbe/ernaehrung`. `npm audit` stays a warning, not a failure.
