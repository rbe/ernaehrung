#!/usr/bin/env node
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { runErnaehrung } from '../server/cli.mjs'
import { filesystemAssets } from '../server/server.mjs'

const dist = path.resolve(fileURLToPath(new URL('../dist', import.meta.url)))
await runErnaehrung({ readAsset: filesystemAssets(dist) })
