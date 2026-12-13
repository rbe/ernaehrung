# Mehrstufiges Image für das lokale Verträglichkeitstagebuch.
# Die Build-Stufe installiert Abhängigkeiten und baut die Oberfläche.
# Die Laufzeit-Stufe liefert diesen Build mit dem Node-Server des Projekts aus.
# NODE_VERSION ist die Node-Hauptversion. Der Workflow übergibt denselben Wert.

ARG NODE_VERSION=24

FROM node:${NODE_VERSION}-bookworm-slim AS build

WORKDIR /src

# npm holt @rbe/orgme-contract und @rbe/orgme-ui mit git aus privaten
# Repositories. make build übergibt DEPS_TOKEN als Secret deps_token, das in
# keiner Schicht bleibt. Ohne das Secret hat git keine Zugangsdaten. Nur die
# Build-Stufe hat git, die Laufzeit-Stufe nicht.
RUN apt-get update -qq > /dev/null \
  && DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --no-install-recommends git ca-certificates > /dev/null

COPY package.json package-lock.json ./
RUN --mount=type=secret,id=deps_token \
  if [ -s /run/secrets/deps_token ]; then \
  url="https://x-access-token:$(cat /run/secrets/deps_token)@github.com/"; \
  export GIT_CONFIG_COUNT=3 \
  GIT_CONFIG_KEY_0="url.$url.insteadOf" GIT_CONFIG_VALUE_0="ssh://git@github.com/" \
  GIT_CONFIG_KEY_1="url.$url.insteadOf" GIT_CONFIG_VALUE_1="git@github.com:" \
  GIT_CONFIG_KEY_2="url.$url.insteadOf" GIT_CONFIG_VALUE_2="https://github.com/"; \
  fi; \
  npm ci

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
COPY server/cli.mjs server/server.mjs server/subsystem.mjs server/tagebuch-api.mjs server/tls-cert.mjs ./server/
COPY shared/validate.mjs shared/openapi.json ./shared/

# Root im Container ist unter rootless Podman der aufrufende Benutzer,
# deshalb bleibt die eingebundene Tagebuchdatei im Besitz dieses Benutzers.
USER root

ENV PORT=8443
EXPOSE 8443

# Der Server bindet standardmäßig an 127.0.0.1, das veröffentlichte Ports nicht erreichen.
ENTRYPOINT ["node", "bin/ernaehrung.mjs"]
CMD ["--host", "0.0.0.0"]
