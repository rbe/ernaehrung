# Pipeline rules

The rules of the pipeline stand once, in the skills `r-project-setup` (the Make contract) and `r-github-pipeline` (the GitHub contract, the publish rules with `AUTO_PUBLISH`, versions, cleanup, and retention). This file does not repeat them. It holds only the facts of this repository and its divergences.

## This repository

| | |
| --- | --- |
| Image | `ghcr.io/rbe/ernaehrung` |
| Default branch | `master` |
| Toolchain | Node 24 in the image |
| Smoke | `/api/tagebuch` contains `eintraege`, and `/` contains `id="root"` |
| Delivery | container image only |

`TAG_VERSION_FILE` names `package.json`. After a merge to the default branch that raises the version there, the CI job `release-tag` creates the tag `vX.Y.Z`. The tag starts no workflow.

`cleanup-container-versions` keeps this run and the next-lower run number on that line for `ghcr.io/rbe/ernaehrung`. It leaves a version that still has `latest` or any tag other than `MAJOR.MINOR.PATCH-<run>`. A missing package is an empty list. The pipeline does not publish a GitHub release. `.github/workflows/publish-client.yml` comes from the template of `r-github-pipeline`. It publishes `@rbe/ernaehrung-client`.

## Divergences

Each entry names the shared rule, what differs, and why.

None.

