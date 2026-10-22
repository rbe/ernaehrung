# Mehrstufiges Image für das lokale Verträglichkeitstagebuch.
# Die Build-Stufe installiert Abhängigkeiten und baut die Oberfläche.
# Die Laufzeit-Stufe liefert diesen Build mit dem Node-Server des Projekts aus.
# NODE_VERSION ist die Node-Hauptversion. Der Container-Workflow übergibt denselben Wert.

ARG NODE_VERSION=24

FROM node:${NODE_VERSION}-bookworm-slim AS build

WORKDIR /src

COPY package.json package-lock.json ./
RUN npm ci

COPY index.html tsconfig.json vite.config.ts ./
COPY src ./src
COPY scripts ./scripts

RUN npm run build

FROM node:${NODE_VERSION}-bookworm-slim AS runtime

WORKDIR /app

COPY --from=build /src/dist ./dist
COPY bin/ernaehrung.mjs ./bin/ernaehrung.mjs
COPY scripts/cli.mjs scripts/server.mjs scripts/tagebuch-api.mjs scripts/tls-cert.mjs ./scripts/

# Root im Container ist unter rootless Podman der aufrufende Benutzer,
# deshalb bleibt die eingebundene Tagebuchdatei im Besitz dieses Benutzers.
USER root

ENV PORT=4174
EXPOSE 4174

# Der Server bindet standardmäßig an 127.0.0.1, das veröffentlichte Ports nicht erreichen.
ENTRYPOINT ["node", "bin/ernaehrung.mjs"]
CMD ["--host", "0.0.0.0"]
