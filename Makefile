# Verträglichkeitstagebuch mit Podman bauen und starten.
#
# Voraussetzungen auf dem Rechner: nur Podman und make.
# Node.js, npm, pnpm, yarn und tsc werden auf dem Rechner nicht gebraucht.

IMAGE ?= localhost/ernaehrung:latest
NAME  ?= ernaehrung
PORT  ?= 4174
# Dieselbe Node-Hauptversion wie NODE_VERSION in den GitHub-Workflows.
NODE_VERSION ?= 24

.DEFAULT_GOAL := help
.PHONY: help build run stop

help: ## Diese Hilfe anzeigen
	@echo "Voraussetzungen: nur Podman und make. Node.js und TypeScript werden nicht gebraucht."
	@echo
	@echo "Targets:"
	@grep -E '^[a-zA-Z0-9_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  %-8s %s\n", $$1, $$2}'
	@echo
	@echo "make run läuft im Hintergrund unter https://127.0.0.1:$(PORT)."
	@echo "Das Tagebuch ist ./data/tagebuch.json (in den Container eingebunden)."
	@echo "Das self-signed Zertifikat ist ./data/tls/cert.pem."
	@echo "Anderer Port: make run PORT=9000"

build: ## Container-Image bauen
	podman build -f Containerfile --build-arg NODE_VERSION=$(NODE_VERSION) -t $(IMAGE) .

run: build ## App im Hintergrund starten (beenden mit make stop)
	podman run -d --replace --name $(NAME) \
		-p 127.0.0.1:$(PORT):$(PORT) \
		-e PORT=$(PORT) \
		-e ERNAEHRUNG_FILE=/app/data/tagebuch.json \
		-v "$(CURDIR)/data:/app/data:Z" \
		$(IMAGE)
	@echo "Tagebuch unter https://127.0.0.1:$(PORT)"

stop: ## Container stoppen und entfernen
	podman rm --force --ignore $(NAME)
