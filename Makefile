# Node app delivered as a container image.
# Make contract: project-setup. help is the default goal. The target
# names are setup, build, test, editorconfig, format, format-fix, lint,
# integration, coverage, test-changed, docs, and login. This makefile
# sets the command variables of the contract and defines none of those
# targets again. npm, Podman, python, and tar run inside the commands.
# GitHub makefile: the product values and the command variables come
# first, then the include of sdlc.mk from the installed github-pipeline
# skill. sdlc.mk adds the contract targets, the image targets, version,
# publish tags, cleanup, and report.

NAME ?= ernaehrung
OWNER ?= rbe
PACKAGE ?= $(OWNER)/$(NAME)
KEEP_VERSIONS ?= 2

NODE_VERSION ?= 24
NODE_IMAGE ?= docker.io/library/node:$(NODE_VERSION)-bookworm-slim
# PORT is the https port inside the container. HOST_PORT is the port of the
# host that make run and the launcher bind. This project sets it here, and no
# two projects share it (references/ports.md of r-github-pipeline).
PORT ?= 8443
HOST_PORT ?= 8446
SMOKE_PATH ?= /api/tagebuch
SMOKE_NEEDLE ?= eintraege
SMOKE_PAGE_NEEDLE ?= id="root"
DATA_FILE ?= data/tagebuch.json
DATA_ENV ?= ERNAEHRUNG_FILE

# The hooks of node.mk: the container runs as root, as the image default,
# and passes DEPS_TOKEN to setup.
NODE_USER =
NODE_RUN_ARGS = $(DEPS_TOKEN_ENV)
# The private git dependencies of package-lock.json, @rbe/orgme-contract and
# @rbe/orgme-ui (docs/adr/ADR-0010.md). deps-token.mk of r-project-setup
# reads them with DEPS_TOKEN. npm fetches them with git, so the Node image
# gets git and ca-certificates, and DEPS_GIT_AUTH sends the token.
DEPS_REPOS = rbe/orgme-contract rbe/orgme-ui
NODE_GIT = apt-get update -qq && DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --no-install-recommends git ca-certificates >/dev/null && git config --global --add safe.directory /work
NPM_CI = $(NODE) sh -c '$(NODE_GIT) && $(DEPS_GIT_AUTH); npm ci'
# Host mode (TOOLS=host of r-project-setup): npm runs from PATH, for a
# machine without Podman, such as a cloud session. The host has git.
ifeq ($(value TOOLS),host)
NPM_CI = $(NODE) npm ci
endif
# The jobs after setup unpack the dependencies that setup packed. A
# laptop with no packed dependencies installs them.
NODE_DEPS = if [ ! -d node_modules ]; then \
	  if [ -f build/deps/node_modules.tar ]; then tar -xf build/deps/node_modules.tar; else $(NPM_CI); fi; \
	fi

# The command variables of the contract. A # inside one is written \#.
SETUP_CMD = set -eu; \
	mkdir -p build/deps build/summaries; \
	if [ ! -d node_modules ]; then $(NPM_CI); fi; \
	$(NODE) sh -c 'npm audit --audit-level=high || echo "npm audit reported advisories; continuing"'; \
	chmod -R a+rX node_modules; \
	tar -cf build/deps/node_modules.tar node_modules; \
	printf '\# setup\n\nNode %s. Dependencies packed.\n' "$(NODE_VERSION)" > build/summaries/setup.md
# build builds, smokes, and saves the image.
BUILD_CMD = set -eu; \
	$(NODE_DEPS); \
	$(THIS_MAKE) --no-print-directory image-ci
TEST_CMD = set -eu; \
	$(NODE_DEPS); \
	mkdir -p build/summaries; \
	$(NODE) npm test; \
	printf '\# test\n\nnpm test.\n' > build/summaries/test.md
FORMAT_CMD = $(NODE_DEPS); $(NODE) npm exec -- prettier --check .
FORMAT_FIX_CMD = $(NODE_DEPS); $(NODE) npm exec -- prettier --write .
# make lint also runs tsc --noEmit for both tsconfig files (NODE_TYPECHECK of r-node).
TYPECHECK_PROJECTS = tsconfig.json client/tsconfig.json
LINT_CMD = $(NODE_DEPS); $(NODE) npm exec -- eslint . && $(NODE_TYPECHECK)
# The project has no integration test.
INTEGRATION_CMD = true
# Vitest runs the tests. Its workers write no V8 coverage, so there is
# no coverage map. test-changed uses the r-node default, which asks Vitest
# for the tests that import the changed files.
COVERAGE_CMD = set -eu; \
	$(NODE_DEPS); \
	$(NODE) npm test -- --coverage --coverage.reporter=lcov --coverage.reporter=text-summary; \
	REPORT=build/coverage/lcov.info $(DIFF_COVER)

# docs renders docs/ to HTML under build/docs with the renderer of
# r-project-setup. The pages are German.
RENDER_DOCS = 1
DOCS_OPTIONS = --lang de --index-title Dokumentation
PUBLISH_IMAGE = 1
SDLC_JOBS ?= setup build test docs publish-container

# The image targets come from container.mk. The HTTP smoke check needs the
# API needle on SMOKE_PATH and the app shell (id="root") on /.
IMAGE_BUILD_ARGS = --build-arg NODE_VERSION=$(NODE_VERSION)
# run and stop come from container.mk. The diary file stays on the host.
RUN_IMAGE = 1
RUN_PREPARE = mkdir -p data
RUN_ARGS = -e $(DATA_ENV)=/app/$(DATA_FILE) -v "$(CURDIR)/data:/app/data:Z"
# make install writes a launcher that runs the image. The launcher keeps the
# diary in ~/.local/share/ernaehrung, and creates that directory first.
INSTALL_LAUNCHER = 1
LAUNCH_ARGS = -e $(DATA_ENV)=/app/$(DATA_FILE) -v "$$(d="$${XDG_DATA_HOME:-$$HOME/.local/share}/$(NAME)"; mkdir -p "$$d"; printf '%s' "$$d"):/app/data:Z"

include .claude/skills/r-github-pipeline/sdlc.mk
include .claude/skills/r-node/node.mk

# Project targets.

.PHONY: clean contract-check

contract-check: ## Check shared/openapi.json against the OrgMe subsystem contract
	@set -eu; $(NODE_DEPS); $(NODE) npm run --silent contract-check

clean: ## Remove build/, dist/, and node_modules/
	rm -rf build dist node_modules
