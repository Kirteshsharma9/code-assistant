#!/usr/bin/env node
import { spawn } from 'node:child_process'
import process from 'node:process'

function run(command, args, extraEnv = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: 'inherit',
      shell: process.platform === 'win32',
      env: { ...process.env, ...extraEnv }
    })
    child.on('exit', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`${command} ${args.join(' ')} failed with exit code ${code ?? 'unknown'}`))
    })
    child.on('error', reject)
  })
}

function parseTarget() {
  const arg = process.argv[2]?.toLowerCase()
  if (!arg || arg === 'both') return 'both'
  if (arg === 'mac' || arg === 'win') return arg
  throw new Error('Usage: node scripts/build-release.mjs [mac|win|both]')
}

async function main() {
  const target = parseTarget()
  await run('npm', ['run', 'build'])

  if (target === 'mac') {
    await run('npx', ['electron-builder', '--mac'], { CSC_IDENTITY_AUTO_DISCOVERY: 'false' })
    return
  }

  if (target === 'win') {
    await run('npx', ['electron-builder', '--win'])
    return
  }

  await run('npx', ['electron-builder', '--mac', '--win'], { CSC_IDENTITY_AUTO_DISCOVERY: 'false' })
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
