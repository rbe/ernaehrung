# Build and run the app with Podman.
#
# build, run, and stop need Podman and make only.
# They do not install Node or TypeScript on the host.
#
# Targets whose descriptions start with "Match CI" are the steps the
# GitHub workflow runs. Podman is the only container engine.
#
# Host jobs run through Podman, so macOS and Linux run the same Linux
# steps. Node 24 stays in the image.
# macos-package is the job that codesigns on macOS. It uses Node 24
# already on PATH and does not install Node.
# publish-npm runs on the host because npm provenance uses the runner token.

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
RELEASE_DIR ?= release

IMAGE_SOURCE ?= $(if $(GITHUB_SERVER_URL),$(GITHUB_SERVER_URL)/$(GITHUB_REPOSITORY),https://github.com/rbe/$(NAME))
IMAGE_REVISION ?= $(or $(GITHUB_SHA),local)
IMAGE_VERSION ?= $(shell sed -n 's/^  "version": "\([^"]*\)".*/\1/p' package.json)

ifeq ($(shell command -v sha256sum >/dev/null 2>&1 && echo yes),yes)
SHA256 = sha256sum
else
SHA256 = shasum -a 256
endif

# Single line so the expanded command stays in one shell invocation.
NODE_RUN_OPTS = --rm -e HOME=/tmp -e npm_config_cache=/tmp/npm-cache -e npm_config_update_notifier=false -e NODE_VERSION="$(NODE_VERSION)" -e IMAGE_NAME="$(IMAGE_NAME)" -e GITHUB_REF -e GITHUB_REF_NAME -e GITHUB_SHA -e GITHUB_REPOSITORY -e GITHUB_SERVER_URL -e GITHUB_OUTPUT -e TGZ_NAME -e CI -e MANUAL_PUBLISH -v "$(CURDIR)":/work:Z -w /work
NODE_RUN = podman run $(NODE_RUN_OPTS) $(NODE_IMAGE)

.DEFAULT_GOAL := help
.PHONY: help image run stop ci host-checks setup check-tag npm-ci audit build test linux-binary smoke-linux-binary npm-package resolve-ghcr-tags ci-image smoke-image macos-package macos-binary report publish-npm publish-container publish-github npm-tarball release-assets image-save image-load image-push npm-publish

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

host-checks: setup build test npm-package report

setup: ## Match CI: tag check, npm ci, and npm audit
	$(MAKE) check-tag
	$(MAKE) npm-ci
	$(MAKE) audit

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
	$(MAKE) smoke-linux-binary
	$(MAKE) smoke-image
	@case "$${GITHUB_REF:-}" in refs/tags/v*) $(MAKE) image-save ;; esac

test: ## Match CI: npm test with coverage and test output
	@if [ ! -d node_modules ]; then $(MAKE) npm-ci; fi
	mkdir -p build
	$(NODE_RUN) npm test -- --coverage

linux-binary: ## Match CI: build the Linux binary
	@if [ ! -d node_modules ]; then $(MAKE) npm-ci; fi
	$(NODE_RUN) npm run package:binary

smoke-linux-binary: linux-binary ## Match CI: smoke the Linux binary
	$(NODE_RUN) node scripts/smoke-binary.mjs build/$(NAME)

# "build/ernaehrung-1.0.0.tgz" is a GitHub shorthand to npm, so install and publish use "./".
# A leading ./ keeps the tarball a local file. The Node image then needs no git.
npm-package: ## Match CI: pack the npm tarball and smoke the packed CLI
	@if [ ! -d dist ]; then if [ ! -d node_modules ]; then $(MAKE) npm-ci; fi; $(NODE_RUN) npm run build; fi
	$(NODE_RUN) sh -eu -c 'mkdir -p build && rm -f build/$(NAME)-*.tgz && npm pack --ignore-scripts --pack-destination build'
	$(NODE_RUN) sh -eu -c 'tgz=$$(echo build/$(NAME)-*.tgz); test -f "$$tgz"; prefix=$$(mktemp -d); npm install -g "./$$tgz" --prefix "$$prefix"; "$$prefix/bin/$(NAME)" --help; node scripts/smoke-binary.mjs "$$prefix/bin/$(NAME)"'

npm-tarball: npm-package

macos-package: ## Match CI: build the Apple silicon binary (macOS only; Node 24 on PATH)
	@set -euo pipefail; \
	if [ "$$(uname -s)" != "Darwin" ]; then \
	  echo "macos-package matches the macOS job and runs on macOS."; \
	  exit 1; \
	fi; \
	if ! command -v npm >/dev/null || ! command -v node >/dev/null; then \
	  echo "macos-package uses Node 24 already on PATH. It does not install Node."; \
	  exit 1; \
	fi; \
	major=$$(node -p 'process.versions.node.split(".")[0]'); \
	if [ "$$major" -lt 24 ]; then \
	  echo "macos-package matches CI and needs Node 24 on PATH. It does not install Node."; \
	  exit 1; \
	fi; \
	npm ci; \
	npm run build; \
	node scripts/build-binary.mjs --macos; \
	archs=$$(lipo -archs build/$(NAME)-macos); \
	echo "$$archs"; \
	test "$$archs" = "arm64"; \
	file build/$(NAME)-macos; \
	node scripts/smoke-binary.mjs build/$(NAME)-macos

macos-binary: macos-package

report: ## Match CI: collect coverage and test output; skip when none exist
	@set -euo pipefail; \
	mkdir -p build/report; \
	found=0; \
	if [ -f build/test-results.json ]; then \
	  cp build/test-results.json build/report/test-results.json; \
	  found=1; \
	fi; \
	if [ -d build/coverage ]; then \
	  rm -rf build/report/coverage; \
	  cp -a build/coverage build/report/coverage; \
	  found=1; \
	fi; \
	if [ "$$found" -eq 0 ]; then \
	  echo "report skipped: no coverage or test output"; \
	  exit 0; \
	fi; \
	echo "Collected coverage and test output in build/report"

publish-npm: ## Match CI: npm publish (refuses unless NPM_PUBLISH=true)
	@set -euo pipefail; \
	if [ "$(NPM_PUBLISH)" != "true" ]; then \
	  echo "publish-npm is the CI npm job. It does not run locally."; \
	  exit 1; \
	fi; \
	shopt -s nullglob; \
	tarballs=(build/$(NAME)-*.tgz); \
	if [ "$${#tarballs[@]}" -gt 1 ]; then \
	  echo "publish-npm expected one tarball in build/"; \
	  exit 1; \
	fi; \
	if [ "$${#tarballs[@]}" -eq 1 ]; then \
	  npm publish "./$${tarballs[0]}" --access public --provenance; \
	else \
	  npm ci; \
	  npm publish --access public --provenance; \
	fi

npm-publish: publish-npm

publish-container: ## Match CI: push the container image
	@set -euo pipefail; \
	out=$$($(NODE_RUN) node scripts/container-tags.mjs); \
	tags=$$(printf '%s\n' "$$out" | sed -n 's/^tags=//p'); \
	publish=$$(printf '%s\n' "$$out" | sed -n 's/^publish=//p'); \
	if [ "$$publish" != "true" ]; then \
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
	TAGS="$$tags" $(MAKE) image-push

publish-github: ## Match CI: write build/SHA256SUMS and build/notes.md
	@set -euo pipefail; \
	binary="$(RELEASE_DIR)/macos-package/$(NAME)-macos"; \
	tgz=$$(echo "$(RELEASE_DIR)"/npm-package/$(NAME)-*.tgz); \
	test -f "$$binary"; \
	test -f "$$tgz"; \
	tgz_name=$$(basename "$$tgz"); \
	mkdir -p build; \
	sum() { $(SHA256) "$$1" | awk '{print $$1}'; }; \
	{ \
	  printf '%s  %s\n' "$$(sum "$$binary")" $(NAME)-macos; \
	  printf '%s  %s\n' "$$(sum "$$tgz")" "$$tgz_name"; \
	} > build/SHA256SUMS; \
	TGZ_NAME="$$tgz_name" $(NODE_RUN) node scripts/release-notes.mjs > build/notes.md; \
	test -s build/notes.md; \
	echo "Wrote build/SHA256SUMS and build/notes.md"

release-assets: publish-github

resolve-ghcr-tags: ## Match CI: resolve GHCR tags from the git ref
	@set -euo pipefail; \
	extra=""; \
	if [ -n "$${GITHUB_OUTPUT:-}" ]; then \
	  extra="-v $${GITHUB_OUTPUT}:$${GITHUB_OUTPUT}"; \
	fi; \
	podman run $(NODE_RUN_OPTS) $$extra $(NODE_IMAGE) node scripts/container-tags.mjs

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
