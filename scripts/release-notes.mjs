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

## macOS-Binary

\`ernaehrung-macos\` ist ein einzelnes Binary für Apple silicon. Node.js wird nicht gebraucht.

\`\`\`sh
chmod +x ernaehrung-macos
xattr -d com.apple.quarantine ernaehrung-macos
./ernaehrung-macos
\`\`\`

Danach https://127.0.0.1:4174 öffnen.

Das Zertifikat ist self-signed. Der erste Start schreibt es nach data/tls/cert.pem.

Das Binary ist ad-hoc signiert. Beim ersten Start kann eine Freigabe unter Systemeinstellungen → Datenschutz & Sicherheit nötig sein.

## Container

Das Image ist \`${image}\` (linux/amd64).

\`\`\`sh
podman pull ${image}
\`\`\`

## npm

Der Befehl heißt \`ernaehrung\`. Das Paket liegt nicht im öffentlichen npm-Registry. Installation aus dem Release-Tarball:

\`\`\`sh
npm install -g https://github.com/${repo}/releases/download/${tag}/${tgz}
\`\`\`

Aus einem Checkout:

\`\`\`sh
npm install -g .
\`\`\`
`)
