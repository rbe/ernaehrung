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
IMAGE_NAME ?= ghcr.io/$(OWNER)/$(NAME)
IMAGE ?= $(IMAGE_NAME)
PACKAGE ?= $(OWNER)/$(NAME)
KEEP_VERSIONS ?= 2

NODE_VERSION ?= 24
NODE_IMAGE ?= docker.io/library/node:$(NODE_VERSION)-bookworm-slim
CI_IMAGE ?= localhost/$(NAME):ci
PORT ?= 4174
# curl runs in this image for the smoke check of make build. It joins
# the network of the smoke container, so no port of the host is used.
CURL_IMAGE ?= docker.io/curlimages/curl:8.17.0
SMOKE_PATH ?= /api/tagebuch
SMOKE_NEEDLE ?= eintraege
DATA_FILE ?= data/tagebuch.json
DATA_ENV ?= ERNAEHRUNG_FILE

NODE_RUN = podman run --rm $(PODMAN_NET_ARGS) -e HOME=/tmp -e CI -e NODE_V8_COVERAGE -e npm_config_cache=/tmp/npm-cache \
	-e npm_config_update_notifier=false -e GITHUB_REF -e GITHUB_REF_NAME $(DEPS_TOKEN_ENV) \
	-v "$(CURDIR)":/work:Z -w /work $(NODE_IMAGE)
# The private git dependencies of package-lock.json, @rbe/orgme-contract and
# @rbe/orgme-ui (docs/adr/ADR-0010.md). deps-token.mk of r-project-setup
# reads them with DEPS_TOKEN. npm fetches them with git, so the Node image
# gets git and ca-certificates, and DEPS_GIT_AUTH sends the token.
DEPS_REPOS = rbe/orgme-contract rbe/orgme-ui
NODE_GIT = apt-get update -qq && DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --no-install-recommends git ca-certificates >/dev/null && git config --global --add safe.directory /work
NPM_CI = $(NODE_RUN) sh -c '$(NODE_GIT) && $(DEPS_GIT_AUTH); npm ci'
# The jobs after setup unpack the dependencies that setup packed. A
# laptop with no packed dependencies installs them.
NODE_DEPS = if [ ! -d node_modules ]; then \
	  if [ -f build/deps/node_modules.tar ]; then tar -xf build/deps/node_modules.tar; else $(NPM_CI); fi; \
	fi

# Host mode (TOOLS=host of r-project-setup): npm runs from PATH, for a
# machine without Podman, such as a cloud session.
ifeq ($(value TOOLS),host)
NODE_RUN = $(NODE)
NPM_CI = npm ci
endif

# The command variables of the contract. A # inside one is written \#.
# setup checks on a v* tag ref that the tag matches package.json.
SETUP_CMD = set -eu; \
	mkdir -p build/deps build/summaries; \
	case "$${GITHUB_REF:-}" in \
	  refs/tags/v*) \
	    $(NODE_RUN) node -e 'const tag=String(process.env.GITHUB_REF_NAME||"").replace(/^v/,""); const pkg=require("./package.json").version; if(tag!==pkg){console.error("Tag v"+tag+" does not match package.json version "+pkg); process.exit(1)} console.log("Tag v"+tag+" matches package.json")'; \
	    ;; \
	esac; \
	if [ ! -d node_modules ]; then $(NPM_CI); fi; \
	$(NODE_RUN) sh -c 'npm audit --audit-level=high || echo "npm audit reported advisories; continuing"'; \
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
	$(NODE_RUN) npm test; \
	printf '\# test\n\nnpm test.\n' > build/summaries/test.md
FORMAT_CMD = $(NODE_DEPS); $(NODE_RUN) npm exec -- prettier --check .
FORMAT_FIX_CMD = $(NODE_DEPS); $(NODE_RUN) npm exec -- prettier --write .
LINT_CMD = $(NODE_DEPS); $(NODE_RUN) npm exec -- eslint .
# The project has no integration test.
INTEGRATION_CMD = true
# Vitest runs the tests. Its workers write no V8 coverage, so there is
# no coverage map. test-changed asks Vitest for the tests that import
# the changed files (ADR-0009).
COVERAGE_CMD = set -eu; \
	$(NODE_DEPS); \
	$(NODE_RUN) npm test -- --coverage --coverage.reporter=lcov --coverage.reporter=text-summary; \
	REPORT=build/coverage/lcov.info $(DIFF_COVER)
TEST_CHANGED_CMD = set -eu; \
	$(NODE_DEPS); \
	$(NODE_RUN) npm exec -- vitest related --run --passWithNoTests $$(cat build/coverage/changed.txt)

# docs renders docs/ to HTML under build/docs with the renderer of
# r-project-setup. The pages are German.
RENDER_DOCS = 1
DOCS_OPTIONS = --lang de --index-title Dokumentation
PUBLISH_IMAGE = 1
SDLC_JOBS ?= setup build test docs publish-container

# The image targets come from container.mk. The smoke check needs the
# API needle on SMOKE_PATH and the app shell (id="root") on /.
IMAGE_BUILD_ARGS = --build-arg NODE_VERSION=$(NODE_VERSION)
SMOKE_CMD = name=$(NAME)-smoke; \
	podman rm -f "$$name" >/dev/null 2>&1 || true; \
	podman run -d --name "$$name" -e PORT=$(PORT) "$(CI_IMAGE)" >/dev/null; \
	ok=0; \
	i=0; \
	while [ "$$i" -lt 30 ]; do \
	  if podman run --rm --network "container:$$name" $(CURL_IMAGE) -fsSk "https://127.0.0.1:$(PORT)$(SMOKE_PATH)" 2>/dev/null | grep -qF '$(SMOKE_NEEDLE)'; then ok=1; break; fi; \
	  i=$$((i + 1)); sleep 1; \
	done; \
	if [ "$$ok" = 1 ] && ! podman run --rm --network "container:$$name" $(CURL_IMAGE) -fsSk "https://127.0.0.1:$(PORT)/" | grep -q 'id="root"'; then ok=0; fi; \
	if [ "$$ok" != 1 ]; then podman logs "$$name" >&2 || true; fi; \
	podman rm -f "$$name" >/dev/null 2>&1 || true; \
	test "$$ok" = 1

include .claude/skills/r-github-pipeline/sdlc.mk
include .claude/skills/r-node/node.mk

# Project targets.

.PHONY: run stop clean contract-check

contract-check: ## Check shared/openapi.json against the OrgMe subsystem contract
	@set -eu; $(NODE_DEPS); $(NODE_RUN) npm run --silent contract-check

run: image ## Run detached on https://127.0.0.1:4174
	@mkdir -p data
	@podman rm -f $(NAME) >/dev/null 2>&1 || true
	podman run -d --name $(NAME) -p 127.0.0.1:$(PORT):$(PORT) -e PORT=$(PORT) \
		-e $(DATA_ENV)=/app/$(DATA_FILE) -v "$(CURDIR)/data:/app/data:Z" "$(IMAGE)"

stop: ## Stop the detached container
	@podman rm -f $(NAME) >/dev/null 2>&1 || true

clean: ## Remove build/, dist/, and node_modules/
	rm -rf build dist node_modules
