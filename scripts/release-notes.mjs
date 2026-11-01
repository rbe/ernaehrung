const tgz = process.env.TGZ_NAME
const repo = process.env.GITHUB_REPOSITORY
const tag = process.env.GITHUB_REF_NAME
const version = tag && tag.startsWith('v') ? tag.slice(1) : tag
const image = repo ? `ghcr.io/${repo.toLowerCase()}:${version}` : ''
if (!tgz || !repo || !tag) {
  console.error('TGZ_NAME, GITHUB_REPOSITORY, and GITHUB_REF_NAME are required')
  process.exit(1)
}

process.stdout.write(`# ${tag}

## Container

Das Image ist \`${image}\` (linux/amd64).

\`\`\`sh
podman pull ${image}
mkdir -p data
podman run -d --name ernaehrung \\
  -p 127.0.0.1:4174:4174 \\
  -e PORT=4174 \\
  -e ERNAEHRUNG_FILE=/app/data/tagebuch.json \\
  -v "\$PWD/data:/app/data:Z" \\
  ${image}
\`\`\`

Danach https://127.0.0.1:4174 öffnen.

Das Zertifikat ist self-signed. Der erste Start schreibt es nach data/tls/cert.pem.

## npm

Der Befehl heißt \`ernaehrung\`. Installation aus dem Release-Tarball:

\`\`\`sh
npm install -g https://github.com/${repo}/releases/download/${tag}/${tgz}
\`\`\`

Aus einem Checkout:

\`\`\`sh
npm install -g .
\`\`\`
`)
