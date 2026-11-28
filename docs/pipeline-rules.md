# Pipeline rules

The rules of the pipeline stand once, in the skills `r-project-setup` (the Make contract) and `r-github-pipeline` (the GitHub contract, the publish rules with `AUTO_PUBLISH`, versions, cleanup, and retention). This file does not repeat them. It holds only the facts of this repository and its divergences.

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

- Rule: `setup` installs dependencies, audits them, and packs `node_modules`. Here: when `GITHUB_REF` is a `v*` tag, `setup` also checks that the tag matches `package.json`. Why: a checkout of a version tag should agree with the package version. The workflow does not run on a tag push.
- Rule: the image smoke checks one URL. Here: the smoke also requires `id="root"` on `/`. Why: the API needle does not prove the app shell was the document that was served.
- Rule: there is one workflow, `.github/workflows/ci.yml`. Here: `.github/workflows/publish-client.yml` also publishes `@rbe/ernaehrung-client` on `workflow_dispatch` and tags `client-v*`. Why: a depending app needs that TypeScript client, and that release is separate from the container image.
- Rule: `.github/workflows/publish-client.yml` is a copy of `templates/publish-client.yml` of `r-github-pipeline`. Here: the steps install, pack, and publish from the repository root in Podman, and only the version check is the same as the template. Why: `client/` has no lock file, and its test and build use the dependencies of the root `package.json`.
