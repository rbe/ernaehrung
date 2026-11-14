# Build and run the app with Podman.
#
# build, run, and stop need Podman and make only.
# They do not install Node or TypeScript on the host.
#
# Targets whose descriptions start with "Match CI" are the steps the
# GitHub workflow runs. Podman is the only container engine.
#
# Host jobs run through Podman, so a laptop and CI run the same Linux
# steps. Node 24 stays in the image.

SHELL := /bin/bash

# Product. These values are the only intended difference between the
# dashboard and ernaehrung Makefiles. NAME is the package name and the
# GitHub repository name.
NAME ?= ernaehrung
PORT ?= 4174
DEV_PORT ?= 5174
DATA_FILE ?= data/tagebuch.json
DATA_ENV ?= ERNAEHRUNG_FILE
API_PATH ?= /api/tagebuch
SMOKE_NEEDLE ?= eintraege

IMAGE ?= localhost/$(NAME):latest
CI_IMAGE ?= localhost/$(NAME):ci
NODE_VERSION ?= 24
NODE_IMAGE ?= node:$(NODE_VERSION)-bookworm-slim
IMAGE_NAME ?= ghcr.io/rbe/$(NAME)
SMOKE_NAME ?= $(NAME)-ci
SMOKE_PORT ?= $(PORT)
IMAGE_TAR ?= build/$(NAME)-image.tar

IMAGE_SOURCE ?= $(if $(GITHUB_SERVER_URL),$(GITHUB_SERVER_URL)/$(GITHUB_REPOSITORY),https://github.com/rbe/$(NAME))
IMAGE_REVISION ?= $(or $(GITHUB_SHA),local)
IMAGE_VERSION ?= $(shell sed -n 's/^  "version": "\([^"]*\)".*/\1/p' package.json)

# Single line so the expanded command stays in one shell invocation.
NODE_RUN_OPTS = --rm -e HOME=/tmp -e npm_config_cache=/tmp/npm-cache -e npm_config_update_notifier=false -e NODE_VERSION="$(NODE_VERSION)" -e IMAGE_NAME="$(IMAGE_NAME)" -e GITHUB_REF -e GITHUB_REF_NAME -e GITHUB_SHA -e GITHUB_REPOSITORY -e GITHUB_SERVER_URL -e GITHUB_OUTPUT -e CI -e MANUAL_PUBLISH -e DEFAULT_BRANCH -v "$(CURDIR)":/work:Z -w /work
NODE_RUN = podman run $(NODE_RUN_OPTS) $(NODE_IMAGE)

.DEFAULT_GOAL := help
.PHONY: help image run stop ci host-checks setup check-tag npm-ci audit build test linux-binary smoke-linux-binary version-tags resolve-ghcr-tags ci-image smoke-image report docs publish-container prune-container-versions image-save image-load image-push

help: ## Show this help
	@echo "Host requirements for build, run, and stop: Podman and make."
	@echo "Node.js and TypeScript are not installed on the host. Node $(NODE_VERSION) stays in the image."
	@echo "npm start is the Vite dev server on http://127.0.0.1:$(DEV_PORT)."
	@echo
	@echo "Targets:"
	@grep -E '^[a-zA-Z0-9_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  %-24s %s\n", $$1, $$2}'
	@echo
	@echo "Descriptions that start with \"Match CI\" are the steps the GitHub workflow runs."
	@echo "Podman is the only container engine, on a laptop and in CI."
	@echo "make ci is a branch push through report. It does not publish."
	@echo "A push to master or main runs publish-container. Any other branch stops before publish."
	@echo "workflow_dispatch can start publish-container, and that run publishes."
	@echo "report is the last step. It still runs when publish is skipped or fails."
	@echo "The pipeline does not publish a GitHub release."
	@echo "The client package @rbe/ernaehrung-client is published by .github/workflows/publish-client.yml on workflow_dispatch and tags client-v*."
	@echo "A published image is tagged <version>-<run> from the nearest v* tag, and latest moves to that image."
	@echo "The run number is the GitHub run number. There is no edge tag, no sha tag, and no bare version tag."
	@echo "If the commit has no reachable v* tag, publish fails instead of inventing a version."
	@echo "prune-container-versions keeps that published version and one former package version."
	@echo "If publish is skipped or fails, prune-container-versions does not delete package versions."
	@echo "make run is detached and listens on https://127.0.0.1:$(PORT)."
	@echo "The data file is ./$(DATA_FILE) (mounted into the container)."
	@echo "The self-signed certificate is ./data/tls/cert.pem."
	@echo "Override the port with: make run PORT=9000"

image: ## Build the local image and the CI image
	podman build \
		-f Containerfile \
		--build-arg NODE_VERSION=$(NODE_VERSION) \
		--label org.opencontainers.image.source="$(IMAGE_SOURCE)" \
		--label org.opencontainers.image.revision="$(IMAGE_REVISION)" \
		--label org.opencontainers.image.version="$(IMAGE_VERSION)" \
		--label org.opencontainers.image.title=$(NAME) \
		-t "$(CI_IMAGE)" \
		-t "$(IMAGE)" \
		.

run: image ## Run the app detached (stop it with make stop)
	@podman rm -f $(NAME) >/dev/null 2>&1 || true
	podman run -d --name $(NAME) \
		-p 127.0.0.1:$(PORT):$(PORT) \
		-e PORT=$(PORT) \
		-e $(DATA_ENV)=/app/$(DATA_FILE) \
		-v "$(CURDIR)/data:/app/data:Z" \
		"$(IMAGE)"
	@echo "$(NAME) at https://127.0.0.1:$(PORT)"

stop: ## Stop and remove the detached container
	@podman rm -f $(NAME) >/dev/null 2>&1 || true
	@echo "Stopped $(NAME)"

# Branch push. The workflow calls the jobs below and does not call this target.
ci: host-checks ## Branch push through report; does not publish

host-checks: setup build test docs report

setup: ## Match CI: tag check, npm ci, and npm audit
	@mkdir -p build/logs build/status build/trace
	@set -o pipefail; { \
	  set -euo pipefail; \
	  $(MAKE) check-tag; \
	  $(MAKE) npm-ci; \
	  $(MAKE) audit; \
	  printf '%s\n' "node=$(NODE_VERSION)" "audit=warning-not-failure" > build/status/setup.txt; \
	} 2>&1 | tee build/logs/setup.log; \
	status=$$?; \
	cp build/logs/setup.log build/trace/setup.log; \
	if [ -f build/status/setup.txt ]; then cp build/status/setup.txt build/trace/setup.txt; fi; \
	exit $$status

check-tag: ## Match CI: a v* tag matches package.json
	@set -euo pipefail; \
	ref="$${GITHUB_REF:-}"; \
	case "$$ref" in \
	  refs/tags/v*) ;; \
	  *) echo "Not a v* tag; package version check skipped"; exit 0 ;; \
	esac; \
	$(NODE_RUN) node -e 'const tag=String(process.env.GITHUB_REF_NAME||"").replace(/^v/,""); const pkg=require("./package.json").version; if(tag!==pkg){console.error("Tag v"+tag+" does not match package.json version "+pkg); process.exit(1)} console.log("Tag v"+tag+" matches package.json")'

npm-ci: ## Match CI: npm ci inside the Node image
	$(NODE_RUN) npm ci

audit: ## Match CI: npm audit (a warning, not a failure)
	$(NODE_RUN) sh -c 'npm audit --audit-level=high || echo "npm audit reported advisories; continuing"'

build: ## Match CI: Linux binary, image, and smokes
	@mkdir -p build/logs build/status build/trace
	@set -o pipefail; { \
	  set -euo pipefail; \
	  printf '%s\n' \
	    "node=$(NODE_VERSION)" \
	    "image=$(IMAGE_NAME)" \
	    "ci_image=$(CI_IMAGE)" \
	    "version=$(IMAGE_VERSION)" \
	    "revision=$(IMAGE_REVISION)" > build/status/build.txt; \
	  $(MAKE) smoke-linux-binary; \
	  $(MAKE) smoke-image; \
	  ref="$${GITHUB_REF:-}"; \
	  default="$${DEFAULT_BRANCH:-}"; \
	  save=0; \
	  case "$$ref" in \
	    refs/tags/v*) save=1 ;; \
	  esac; \
	  if [ -n "$$default" ] && [ "$$ref" = "refs/heads/$$default" ]; then \
	    save=1; \
	  elif [ -z "$$default" ]; then \
	    case "$$ref" in \
	      refs/heads/master|refs/heads/main) save=1 ;; \
	    esac; \
	  fi; \
	  if [ "$${SAVE_IMAGE:-}" = "true" ]; then save=1; fi; \
	  save_status=0; \
	  if [ "$$save" = 1 ]; then $(MAKE) image-save || save_status=$$?; fi; \
	  if [ -f "$(IMAGE_TAR)" ]; then echo "image_saved=true" >> build/status/build.txt; else echo "image_saved=false" >> build/status/build.txt; fi; \
	  if [ -f "build/$(NAME)" ]; then echo "linux_binary=present" >> build/status/build.txt; else echo "linux_binary=missing" >> build/status/build.txt; fi; \
	  exit $$save_status; \
	} 2>&1 | tee build/logs/build.log; \
	status=$$?; \
	cp build/logs/build.log build/trace/build.log; \
	if [ -f build/status/build.txt ]; then cp build/status/build.txt build/trace/build.txt; fi; \
	exit $$status

test: ## Match CI: npm test with coverage and test output
	@mkdir -p build/logs build/trace
	@set -o pipefail; { \
	  set -euo pipefail; \
	  if [ ! -d node_modules ]; then $(MAKE) npm-ci; fi; \
	  mkdir -p build; \
	  $(NODE_RUN) npm test -- --coverage; \
	} 2>&1 | tee build/logs/test.log; \
	status=$$?; \
	cp build/logs/test.log build/trace/test.log; \
	exit $$status

linux-binary: ## Match CI: build the Linux binary
	@if [ ! -d node_modules ]; then $(MAKE) npm-ci; fi
	$(NODE_RUN) npm run package:binary

smoke-linux-binary: linux-binary ## Match CI: smoke the Linux binary
	$(NODE_RUN) node scripts/smoke-binary.mjs build/$(NAME)

report: ## Match CI: collect logs, tests, coverage, and publish results
	@mkdir -p build/logs build/report/logs build/trace
	@set -o pipefail; $(NODE_RUN) node scripts/collect-report.mjs 2>&1 | tee build/logs/report.log; \
	status=$$?; \
	cp build/logs/report.log build/report/logs/report.log; \
	cp build/logs/report.log build/trace/report.log; \
	exit $$status

docs: ## Match CI: render docs/ to HTML outside the app package
	@mkdir -p build/logs build/trace build/docs
	@set -o pipefail; { \
	  set -euo pipefail; \
	  $(NODE_RUN) node scripts/render-docs.mjs; \
	} 2>&1 | tee build/logs/docs.log; \
	status=$$?; \
	cp build/logs/docs.log build/trace/docs.log; \
	exit $$status

version-tags: ## List reachable v* tags and their distance from HEAD
	@set -euo pipefail; \
	mkdir -p build/publish; \
	git rev-parse --is-inside-work-tree >/dev/null; \
	tmp=build/publish/version-tags.txt; \
	: > "$$tmp"; \
	tags=$$(git tag --merged HEAD --list 'v*'); \
	while IFS= read -r tag; do \
	  [ -n "$$tag" ] || continue; \
	  dist=$$(git rev-list --count "$$tag..HEAD"); \
	  printf '%s %s\n' "$$tag" "$$dist" >> "$$tmp"; \
	done <<< "$$tags"

# container-tags.mjs appends to GITHUB_OUTPUT when Actions sets it.
# NODE_RUN forwards that host path into the image, where the runner file
# is missing, so the script exits before it prints the tags. Mount the
# file the same way resolve-ghcr-tags does.
publish-container: version-tags ## Match CI: push the container image
	@mkdir -p build/logs build/publish build/trace
	@set -o pipefail; { \
	  set -euo pipefail; \
	  extra=""; \
	  if [ -n "$${GITHUB_OUTPUT:-}" ]; then \
	    extra="-v $${GITHUB_OUTPUT}:$${GITHUB_OUTPUT}"; \
	  fi; \
	  out=$$(podman run $(NODE_RUN_OPTS) -e GITHUB_RUN_NUMBER -e VERSION_TAGS_FILE=/work/build/publish/version-tags.txt $$extra $(NODE_IMAGE) node scripts/container-tags.mjs); \
	  printf '%s\n' "$$out" > build/publish/container.txt; \
	  tags=$$(printf '%s\n' "$$out" | sed -n 's/^tags=//p'); \
	  publish=$$(printf '%s\n' "$$out" | sed -n 's/^publish=//p'); \
	  if [ "$$publish" != "true" ]; then \
	    printf '%s\n' "outcome=skipped" "reason=container-tags decided not to publish this ref" >> build/publish/container.txt; \
	    echo "publish-container has nothing to push"; \
	    exit 1; \
	  fi; \
	  if ! podman image inspect "$(CI_IMAGE)" >/dev/null 2>&1; then \
	    if [ -f "$(IMAGE_TAR)" ]; then \
	      $(MAKE) image-load; \
	    else \
	      $(MAKE) ci-image; \
	    fi; \
	  fi; \
	  TAGS="$$tags" $(MAKE) image-push; \
	  printf '%s\n' "outcome=pushed" >> build/publish/container.txt; \
	} 2>&1 | tee build/logs/publish-container.log; \
	status=$$?; \
	cp build/logs/publish-container.log build/trace/publish-container.log; \
	if [ -f build/publish/container.txt ]; then cp build/publish/container.txt build/trace/container.txt; fi; \
	exit $$status

prune-container-versions: ## Match CI: keep the published package version and one former
	@mkdir -p build/logs build/publish build/trace
	@set -o pipefail; { \
	  set -euo pipefail; \
	  if [ -z "$${GHCR_TOKEN:-}" ] && [ -z "$${GITHUB_TOKEN:-}" ]; then \
	    echo "prune-container-versions needs the GitHub token"; \
	    exit 1; \
	  fi; \
	  podman run $(NODE_RUN_OPTS) -e GHCR_TOKEN -e GITHUB_TOKEN -e GITHUB_API_URL $(NODE_IMAGE) node scripts/prune-container-versions.mjs; \
	} 2>&1 | tee build/logs/prune-container-versions.log; \
	status=$$?; \
	cp build/logs/prune-container-versions.log build/trace/prune-container-versions.log; \
	if [ -f build/publish/prune.txt ]; then cp build/publish/prune.txt build/trace/prune.txt; fi; \
	exit $$status

resolve-ghcr-tags: version-tags ## Match CI: resolve GHCR tags from the git ref
	@set -euo pipefail; \
	extra=""; \
	if [ -n "$${GITHUB_OUTPUT:-}" ]; then \
	  extra="-v $${GITHUB_OUTPUT}:$${GITHUB_OUTPUT}"; \
	fi; \
	podman run $(NODE_RUN_OPTS) -e GITHUB_RUN_NUMBER -e VERSION_TAGS_FILE=/work/build/publish/version-tags.txt $$extra $(NODE_IMAGE) node scripts/container-tags.mjs

ci-image: smoke-image ## Match CI: build the image once, then smoke it

smoke-image: image ## Match CI: smoke the image from that build (needs curl)
	@set -euo pipefail; \
	command -v curl >/dev/null || { echo "smoke-image needs curl"; exit 1; }; \
	name='$(SMOKE_NAME)'; \
	port='$(SMOKE_PORT)'; \
	image='$(CI_IMAGE)'; \
	podman rm -f "$$name" >/dev/null 2>&1 || true; \
	podman run -d --name "$$name" -p "127.0.0.1:$$port:$(PORT)" -e PORT=$(PORT) "$$image"; \
	cleanup() { \
	  status=$$?; \
	  if [ "$$status" -ne 0 ]; then podman logs "$$name" || true; fi; \
	  podman rm -f "$$name" >/dev/null 2>&1 || true; \
	  exit "$$status"; \
	}; \
	trap cleanup EXIT; \
	ok=0; \
	for _ in $$(seq 1 30); do \
	  body=$$(curl -fsS -k "https://127.0.0.1:$$port$(API_PATH)" || true); \
	  case "$$body" in \
	    *'$(SMOKE_NEEDLE)'*) ok=1; break ;; \
	  esac; \
	  sleep 1; \
	done; \
	test "$$ok" = 1; \
	page=$$(curl -fsS -k "https://127.0.0.1:$$port/"); \
	case "$$page" in \
	  *'id="root"'*) ;; \
	  *) echo "index missing #root"; exit 1 ;; \
	esac; \
	echo "Image smoke passed for $$image"

image-save: ## Match CI: save the CI image tar
	mkdir -p $(dir $(IMAGE_TAR))
	podman save -o $(IMAGE_TAR) "$(CI_IMAGE)"

image-load: ## Match CI: load the saved image tar
	podman load -i "$(IMAGE_TAR)"

image-push: ## Match CI: push the resolved GHCR tags (refuses when TAGS is empty)
	@set -euo pipefail; \
	tags="$(TAGS)"; \
	if [ -z "$$tags" ]; then \
	  echo "image-push publishes $(CI_IMAGE). CI sets TAGS. Refusing to push."; \
	  exit 1; \
	fi; \
	podman image inspect "$(CI_IMAGE)" >/dev/null; \
	set -f; \
	IFS=','; \
	set -- $$tags; \
	set +f; \
	count=0; \
	for tag in "$$@"; do \
	  [ -n "$$tag" ] || continue; \
	  podman tag "$(CI_IMAGE)" "$$tag"; \
	  podman push "$$tag"; \
	  count=$$((count + 1)); \
	done; \
	test "$$count" -gt 0
