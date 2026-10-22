# Verträglichkeitstagebuch lokal bauen, starten und wie in CI prüfen.
#
# build, run und stop brauchen nur Podman und make.
# Die Host-Targets brauchen Node.js (NODE_VERSION, wie in den Workflows).
# Die Docker-Targets brauchen Docker. CACHE_FROM oder CACHE_TO brauchen zusätzlich buildx
# und werden nur im Container-Workflow gesetzt (GitHub-Actions-Cache, type=gha).

IMAGE ?= localhost/ernaehrung:latest
NAME  ?= ernaehrung
PORT  ?= 4174
# Dieselbe Node-Hauptversion wie NODE_VERSION in den GitHub-Workflows.
NODE_VERSION ?= 24

# Geladenes Image der Workflows. Das ist nicht das Podman-Image oben.
CI_IMAGE ?= ernaehrung:ci
CI_NAME ?= ernaehrung-ci
CI_PORT ?= 4174
DOCKER ?= docker
IMAGE_TAR ?= image/ernaehrung-image.tar
# Leer: docker build. Im Workflow setzt der Actions-Cache diese Werte.
CACHE_FROM ?=
CACHE_TO ?=
IMAGE_SOURCE ?=
IMAGE_REVISION ?=
IMAGE_VERSION ?=

BINARY ?= build/ernaehrung
MACOS_BINARY ?= build/ernaehrung-macos
RELEASE_DIR ?= release
TAG ?=
TAGS ?=

help: ## Diese Hilfe anzeigen
	@echo "Podman-Targets (build, run, stop) brauchen nur Podman und make."
	@echo "Host-Targets brauchen Node.js $(NODE_VERSION), dieselbe Hauptversion wie die Workflows."
	@echo "Docker-Targets brauchen Docker. CACHE_FROM oder CACHE_TO nutzen docker buildx."
	@echo
	@echo "Targets:"
	@awk '/^[a-zA-Z0-9_-]+:/ { if (match($$0, /## /)) { target = $$1; sub(/:.*/, "", target); desc = substr($$0, RSTART + 3); printf "  %-22s %s\n", target, desc } }' Makefile
	@echo
	@echo "make run läuft im Hintergrund unter https://127.0.0.1:$(PORT)."
	@echo "Das Tagebuch ist ./data/tagebuch.json (in den Container eingebunden)."
	@echo "Das self-signed Zertifikat ist ./data/tls/cert.pem."
	@echo "Anderer Port: make run PORT=9000"
	@echo "Host-Prüfungen: make host"
	@echo "Versionsvergleich: make check-version TAG=1.0.0"

build: ## Container-Image mit Podman bauen
	podman build -f Containerfile --build-arg NODE_VERSION=$(NODE_VERSION) -t $(IMAGE) .

run: build ## App im Hintergrund starten (beenden mit make stop)
	podman run -d --replace --name $(NAME) \
		-p 127.0.0.1:$(PORT):$(PORT) \
		-e PORT=$(PORT) \
		-e ERNAEHRUNG_FILE=/app/data/tagebuch.json \
		-v "`pwd`/data:/app/data:Z" \
		$(IMAGE)
	@echo "Tagebuch unter https://127.0.0.1:$(PORT)"

stop: ## Podman-Container stoppen und entfernen
	podman rm --force --ignore $(NAME)

install: ## Abhängigkeiten mit npm ci installieren
	npm ci

test: ## Tests ausführen
	npm test

build-ui: ## Oberfläche bauen (npm run build)
	npm run build

package-binary: ## Binary für diese Plattform bauen
	npm run package:binary

smoke-binary: ## Binary build/ernaehrung prüfen
	node scripts/smoke-binary.mjs $(BINARY)

# npm pack --ignore-scripts: package-binary hat bereits gebaut,
# prepack würde die Oberfläche ein zweites Mal kompilieren.
# dist steht in package.json "files".
smoke-pack: ## Gepacktes CLI installieren und prüfen
	set -eu; \
	stage=`mktemp -d`; \
	trap 'rm -rf "$$stage"' EXIT; \
	npm pack --ignore-scripts --pack-destination "$$stage"; \
	tgz=`echo "$$stage"/ernaehrung-*.tgz`; \
	prefix="$$stage/prefix"; \
	npm install -g "$$tgz" --prefix "$$prefix"; \
	"$$prefix/bin/ernaehrung" --help; \
	node scripts/smoke-binary.mjs "$$prefix/bin/ernaehrung"

check-version: ## TAG mit package.json vergleichen (führendes v wird entfernt)
	set -eu; \
	tag="$(TAG)"; \
	case "$$tag" in \
		v*) tag=`printf '%s\n' "$$tag" | cut -c2-` ;; \
	esac; \
	pkg=`node -p "require('./package.json').version"`; \
	if [ "$$tag" != "$$pkg" ]; then \
		echo "Tag v$$tag does not match package.json version $$pkg"; \
		exit 1; \
	fi

host: ## Installieren, testen, Binary bauen und das Paket prüfen
	$(MAKE) install
	$(MAKE) test
	$(MAKE) package-binary
	$(MAKE) smoke-binary
	$(MAKE) smoke-pack

build-macos: ## Apple-silicon-Binary bauen (nur macOS, nach make build-ui)
	node scripts/build-binary.mjs --macos

check-macos-binary: ## Architektur des Apple-silicon-Binary prüfen
	set -eu; \
	archs=`lipo -archs $(MACOS_BINARY)`; \
	echo "$$archs"; \
	test "$$archs" = "arm64"; \
	file $(MACOS_BINARY)

smoke-macos: ## Binary build/ernaehrung-macos prüfen
	node scripts/smoke-binary.mjs $(MACOS_BINARY)

pack: ## npm-Tarball nach build/ schreiben (prepack baut dist)
	mkdir -p build
	npm pack --pack-destination build

resolve-tags: ## Image-Tags aus package.json schreiben
	@NODE_VERSION="$(NODE_VERSION)" node scripts/container-tags.mjs

docker-build: ## Image mit Docker bauen (Tag CI_IMAGE, kein Push)
	set -eu; \
	labels="--label org.opencontainers.image.title=ernaehrung"; \
	if [ -n "$(IMAGE_SOURCE)" ]; then labels="$$labels --label org.opencontainers.image.source=$(IMAGE_SOURCE)"; fi; \
	if [ -n "$(IMAGE_REVISION)" ]; then labels="$$labels --label org.opencontainers.image.revision=$(IMAGE_REVISION)"; fi; \
	if [ -n "$(IMAGE_VERSION)" ]; then labels="$$labels --label org.opencontainers.image.version=$(IMAGE_VERSION)"; fi; \
	cache=""; \
	if [ -n "$(CACHE_FROM)" ]; then cache="$$cache --cache-from $(CACHE_FROM)"; fi; \
	if [ -n "$(CACHE_TO)" ]; then cache="$$cache --cache-to $(CACHE_TO)"; fi; \
	if [ -n "$$cache" ]; then \
		$(DOCKER) buildx build --load --provenance=false $$cache -f Containerfile --build-arg NODE_VERSION=$(NODE_VERSION) -t $(CI_IMAGE) $$labels .; \
	else \
		$(DOCKER) build -f Containerfile --build-arg NODE_VERSION=$(NODE_VERSION) -t $(CI_IMAGE) $$labels .; \
	fi

smoke-image: ## Geladenes Docker-Image per HTTPS prüfen
	set -eu; \
	cleanup() { \
		status=$$?; \
		if [ "$$status" -ne 0 ]; then $(DOCKER) logs $(CI_NAME) || true; fi; \
		$(DOCKER) rm -f $(CI_NAME) >/dev/null 2>&1 || true; \
		exit "$$status"; \
	}; \
	trap cleanup EXIT; \
	$(DOCKER) rm -f $(CI_NAME) >/dev/null 2>&1 || true; \
	$(DOCKER) run -d --name $(CI_NAME) \
		-p 127.0.0.1:$(CI_PORT):$(CI_PORT) \
		-e PORT=$(CI_PORT) \
		$(CI_IMAGE); \
	ok=0; \
	i=0; \
	while [ "$$i" -lt 30 ]; do \
		if curl -fsS -k "https://127.0.0.1:$(CI_PORT)/api/tagebuch" | grep -q 'eintraege'; then \
			ok=1; \
			break; \
		fi; \
		i=`expr $$i + 1`; \
		sleep 1; \
	done; \
	test "$$ok" = 1; \
	curl -fsS -k "https://127.0.0.1:$(CI_PORT)/" | grep -q 'id="root"'

save-image: ## CI_IMAGE als ernaehrung-image.tar speichern
	$(DOCKER) save $(CI_IMAGE) --output ernaehrung-image.tar

load-image: ## Image aus IMAGE_TAR laden
	$(DOCKER) load --input $(IMAGE_TAR)

push-image: ## CI_IMAGE auf die kommagetrennten TAGS taggen und pushen
	set -eu; \
	$(DOCKER) image inspect $(CI_IMAGE) >/dev/null; \
	rest="$(TAGS)"; \
	test -n "$$rest"; \
	while [ -n "$$rest" ]; do \
		tag=`printf '%s\n' "$$rest" | cut -d, -f1`; \
		next=`printf '%s\n' "$$rest" | cut -d, -f2- -s`; \
		$(DOCKER) tag $(CI_IMAGE) "$$tag"; \
		$(DOCKER) push "$$tag"; \
		rest="$$next"; \
	done

release-files: ## SHA256SUMS und notes.md aus den Release-Artefakten schreiben
	set -eu; \
	binary="$(RELEASE_DIR)/ernaehrung-macos/ernaehrung-macos"; \
	tgz=`echo "$(RELEASE_DIR)"/npm-tarball/ernaehrung-*.tgz`; \
	tgz_name=`basename "$$tgz"`; \
	checksum() { \
		if command -v sha256sum >/dev/null 2>&1; then \
			sha256sum "$$1" | awk '{print $$1}'; \
		else \
			shasum -a 256 "$$1" | awk '{print $$1}'; \
		fi; \
	}; \
	binary_sum=`checksum "$$binary"`; \
	tgz_sum=`checksum "$$tgz"`; \
	printf '%s  %s\n' "$$binary_sum" ernaehrung-macos > SHA256SUMS; \
	printf '%s  %s\n' "$$tgz_sum" "$$tgz_name" >> SHA256SUMS; \
	TGZ_NAME="$$tgz_name" node scripts/release-notes.mjs > notes.md

.PHONY: help build run stop
.PHONY: install test build-ui package-binary smoke-binary smoke-pack check-version host
.PHONY: build-macos check-macos-binary smoke-macos pack
.PHONY: resolve-tags docker-build smoke-image save-image load-image push-image
.PHONY: release-files
