# Mehrstufiges Image für das lokale Verträglichkeitstagebuch.
# Die Build-Stufe installiert Abhängigkeiten und baut die Oberfläche.
# Die Laufzeit-Stufe liefert diesen Build mit dem Node-Server des Projekts aus.
# NODE_VERSION ist die Node-Hauptversion. Der Workflow übergibt denselben Wert.

ARG NODE_VERSION=24

FROM node:${NODE_VERSION}-bookworm-slim AS build

WORKDIR /src

COPY package.json package-lock.json ./
RUN npm ci

COPY index.html tsconfig.json vite.config.ts ./
COPY src ./src
COPY server ./server
COPY shared ./shared

RUN npm run build

FROM node:${NODE_VERSION}-bookworm-slim AS runtime

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY --from=build /src/dist ./dist
COPY bin/ernaehrung.mjs ./bin/ernaehrung.mjs
COPY server/cli.mjs server/server.mjs server/tagebuch-api.mjs server/tls-cert.mjs ./server/
COPY shared/validate.mjs shared/openapi.json ./shared/

# Root im Container ist unter rootless Podman der aufrufende Benutzer,
# deshalb bleibt die eingebundene Tagebuchdatei im Besitz dieses Benutzers.
USER root

ENV PORT=4174
EXPOSE 4174

# Der Server bindet standardmäßig an 127.0.0.1, das veröffentlichte Ports nicht erreichen.
ENTRYPOINT ["node", "bin/ernaehrung.mjs"]
CMD ["--host", "0.0.0.0"]
