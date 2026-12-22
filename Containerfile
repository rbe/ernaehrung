# Image für das lokale Verträglichkeitstagebuch. Diese Datei baut nichts.
# make build schreibt das getestete Ergebnis nach build/dist: die gebaute
# Oberfläche, die Server-Dateien, shared/, package.json und die
# Laufzeit-Abhängigkeiten (ajv, reines JavaScript). IMAGE_PREPARE kopiert es
# als dist/ in den Image-Kontext.
# NODE_VERSION ist die Node-Hauptversion. Der Workflow übergibt denselben Wert.

ARG NODE_VERSION=24

FROM docker.io/library/node:${NODE_VERSION}-bookworm-slim

WORKDIR /app

COPY dist/ ./

# Root im Container ist unter rootless Podman der aufrufende Benutzer,
# deshalb bleibt die eingebundene Tagebuchdatei im Besitz dieses Benutzers.
USER root

ENV PORT=8443
EXPOSE 8443

# Der Server bindet standardmäßig an 127.0.0.1, das veröffentlichte Ports nicht erreichen.
ENTRYPOINT ["node", "bin/ernaehrung.mjs"]
CMD ["--host", "0.0.0.0"]
