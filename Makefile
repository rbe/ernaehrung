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

NAME ?= foodie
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
# DEV_PORT is the port of the dev server that make dev of r-node starts.
DEV_SERVER = 1
DEV_PORT ?= 5174
SMOKE_PATH ?= /api/tagebuch
SMOKE_NEEDLE ?= eintraege
SMOKE_PAGE_NEEDLE ?= id="root"
DATA_FILE ?= data/tagebuch.json
DATA_ENV ?= FOODIE_FILE

# The command variables of the contract. NODE_SETUP, NODE_DEPS,
# VITEST_TEST, and VITEST_COVERAGE come from r-node/node.mk.
SETUP_CMD = $(NODE_SETUP)
# build writes the built page, the server files, and the production
# dependencies to build/dist. Then image-ci builds the image from build/dist
# and smokes it. The server imports ajv, so build installs the
# dependencies of package-lock.json again in build/dist, without dev
# dependencies and without install scripts. The working node_modules stays
# whole. One build/dist serves linux/amd64 and linux/arm64, so build fails on a
# native module.
BUILD_CMD = set -eu; \
	$(NODE_DEPS); \
	$(NODE) npm run build; \
	rm -rf build/dist; \
	mkdir -p build/dist/bin build/dist/server/planer build/dist/shared; \
	cp -R dist build/dist/dist; \
	cp bin/foodie.mjs build/dist/bin/; \
	cp server/assistant-tools.mjs server/cli.mjs server/diary-records.mjs server/diary-routes.mjs server/json-routes.mjs server/login-gate.mjs server/login-service.mjs server/request-error.mjs server/server.mjs server/subsystem.mjs server/tagebuch-api.mjs server/tls-cert.mjs build/dist/server/; \
	cp server/planer/ai-service.mjs server/planer/amounts.mjs server/planer/dates.mjs server/planer/errors.mjs server/planer/files.mjs server/planer/fridge.mjs server/planer/jobs.mjs server/planer/linked-persons.mjs server/planer/months.mjs server/planer/person-removal.mjs server/planer/place-removal.mjs server/planer/planner-api.mjs server/planer/problems.mjs server/planer/recipe-ai.mjs server/planer/records.mjs server/planer/shopping.mjs server/planer/starter-profiles.mjs server/planer/views.mjs server/planer/words.mjs build/dist/server/planer/; \
	cp shared/diary.mjs shared/foods.mjs shared/ingredients.mjs shared/validate.mjs shared/openapi.json build/dist/shared/; \
	cp package.json package-lock.json build/dist/; \
	$(NODE) sh -c 'cd build/dist && npm ci --omit=dev --ignore-scripts --no-audit --no-fund'; \
	rm build/dist/package-lock.json; \
	native=$$(find build/dist/node_modules -name '*.node'); \
	if [ -n "$$native" ]; then printf 'build: native module in build/dist:\n%s\n' "$$native" >&2; exit 1; fi; \
	$(THIS_MAKE) --no-print-directory image-ci
TEST_CMD = $(VITEST_TEST)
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
COVERAGE_CMD = $(VITEST_COVERAGE)

# docs renders docs/ to HTML under build/docs with the renderer of
# r-project-setup. The pages are German.
RENDER_DOCS = 1
DOCS_OPTIONS = --lang de --index-title Dokumentation
PUBLISH_IMAGE = 1

# The image targets come from container.mk. The HTTP smoke check needs the
# API needle on SMOKE_PATH and the app shell (id="root") on /.
# The image is built from the tested files in build/dist, so the image build
# needs no secret.
IMAGE_FROM_DIST = 1
IMAGE_BUILD_ARGS = --build-arg NODE_VERSION=$(NODE_VERSION)
# run and stop come from container.mk. The diary file stays on the host.
# run starts the pod $(POD) with two containers: this image and the AI service of
# rbe/orgme-ai, which gives the planner its AI (docs/adr/ADR-2026-12-28-qgc.md).
# make build in the checkout of rbe/orgme-ai builds AI_IMAGE. Without that image the
# program starts and has no AI. The service writes its TLS key and one client folder for
# each app to AI_DATA_DIR. This image mounts only its own client folder, read only, so it
# sees neither the key nor the token of another app. The AI settings are in
# AI_SETTINGS_DIR, which every copy of the service on this machine mounts. Two containers
# mount each of these folders, so their label z is shared. On a Mac the service needs
# ORGME_PODMAN_MACHINE=1 to find a model server of the Mac.
RUN_IMAGE = 1
AI_IMAGE ?= localhost/orgme-ai:local
AI_SETTINGS_DIR ?= $${XDG_CONFIG_HOME:-$$HOME/.config}/orgme-ai
AI_DATA_DIR ?= $${XDG_STATE_HOME:-$$HOME/.local/state}/orgme-ai/$(POD)
COMMA := ,
# On a Mac, the service also gets a tmpfs for the key of the Keychain, which opens the
# stored keys of the AI. scripts/settings-key.sh sends it in the background, because no
# step of make follows the start of a member (docs/adr/ADR-2026-12-28-qgc.md).
AI_MAC_ENV = $(if $(filter Darwin,$(shell uname -s)),-e ORGME_PODMAN_MACHINE=1 --tmpfs /run/orgme-key:rw$(COMMA)noexec$(COMMA)nosuid$(COMMA)size=64k$(COMMA)mode=0700 -e ORGME_SETTINGS_KEY_FILE=/run/orgme-key/key)
POD_MEMBER_PREPARE = { sh scripts/settings-key.sh "$(POD)-$$name" >/dev/null & }
# With the image of the login service rbe/orgme-login, make run also starts that
# service, prints its sign-in link, and mounts the client folder of this app
# (docs/adr/ADR-0003.md). LOGIN_PREPARE sets the shell variable login_client,
# which LOGIN_ARGS reads in the same recipe. The launcher has no sign-in.
LOGIN_IMAGE ?= localhost/orgme-login:local
LOGIN_STATE_DIR ?= $${XDG_STATE_HOME:-$$HOME/.local/state}/orgme-login
LOGIN_SERVICE = LOGIN_IMAGE="$(LOGIN_IMAGE)" LOGIN_STATE_DIR="$(LOGIN_STATE_DIR)" sh scripts/login-service.sh
LOGIN_PREPARE = login_client=$$($(LOGIN_SERVICE) $(NAME) "$(HOST_PORT)" 8446) || exit 1
LOGIN_ARGS = $${login_client:+-e ORGME_LOGIN_CLIENT_DIR=/login-client -v "$$login_client:/login-client:ro,z"}
RUN_PREPARE = mkdir -p data "$(AI_SETTINGS_DIR)" "$(AI_DATA_DIR)/clients/$(NAME)" && chmod 700 "$(AI_SETTINGS_DIR)" "$(AI_DATA_DIR)" || exit 1; $(LOGIN_PREPARE)
RUN_ARGS = -e $(DATA_ENV)=/app/$(DATA_FILE) -v "$(CURDIR)/data:/app/data:Z" \
	-e ORGME_AI_CLIENT_DIR=/ai-client -v "$(AI_DATA_DIR)/clients/$(NAME):/ai-client:ro,z" $(LOGIN_ARGS)
POD_MEMBERS_CMD = printf '%s\n' "ai $(AI_IMAGE)"
POD_MEMBER_ARGS = -e ORGME_SUBSYSTEM_DIR=/data -v "$(AI_DATA_DIR):/data:z" -v "$(AI_SETTINGS_DIR):/settings:z" $(AI_MAC_ENV)
# make install writes a launcher that runs the image. The launcher keeps the
# diary in ~/.local/share/foodie, and creates that directory first. It starts no
# AI service: only make run does.
INSTALL_LAUNCHER = 1
LAUNCH_ARGS = -e $(DATA_ENV)=/app/$(DATA_FILE) -v "$$(d="$${XDG_DATA_HOME:-$$HOME/.local/share}/$(NAME)"; mkdir -p "$$d"; printf '%s' "$$d"):/app/data:Z"

# After a push to the default branch passed, the CI job release-tag tags the
# version of this file, if it is higher than the newest v* tag.
TAG_VERSION_FILE = package.json

include .claude/skills/r-github-pipeline/sdlc.mk
include .claude/skills/r-node/node.mk

# Project targets.

.PHONY: clean contract-check demo-data _demo-data sign-in

sign-in: ## Print a new sign-in link of the login service
	@client=$$($(LOGIN_SERVICE) $(NAME) 8446 8446) || exit 1; \
	if [ -z "$$client" ]; then echo "sign-in: the image $(LOGIN_IMAGE) is missing. Without it, foodie needs no sign-in." >&2; exit 1; fi

contract-check: ## Check shared/openapi.json against the OrgMe subsystem contract
	@set -eu; $(NODE_DEPS); $(NODE) npm run --silent contract-check

# make demo-data writes an invented diary into the demo folder DEMO_DIR
# (docs/adr/ADR-0010.md). make demo-data of rbe/orgme calls this target with
# its own DEMO_DIR. The folder is /demo in Podman and has its own path in host mode.
DEMO_DIR ?= build/demo
DEMO_PATH = $(abspath $(DEMO_DIR))
DEMO_TARGET = $(if $(filter host,$(value TOOLS)),$(DEMO_PATH),/demo)
_demo-data: NODE_RUN_ARGS += -v "$(DEMO_PATH)":/demo:Z
_demo-data:
	@mkdir -p "$(DEMO_PATH)"
	@$(NODE) node scripts/demo/demo-data.mjs "$(DEMO_TARGET)"

demo-data: ## Write an invented diary to DEMO_DIR (default build/demo), for a test without your own data
	@$(THIS_MAKE) --no-print-directory _demo-data

clean: ## Remove build/, dist/, and node_modules/
	rm -rf build dist node_modules
