#!/usr/bin/env node

import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(scriptDir, '../..')
const manifestPath = path.join(scriptDir, 'manifest.json')
const args = process.argv.slice(2)
const writeMode = args.includes('--write')
const unknown = args.filter((arg) => !['--check', '--write'].includes(arg))
const errors = []

if (unknown.length || (args.includes('--check') && writeMode)) {
  if (unknown.length) console.error(`Argumentos desconocidos: ${unknown.join(', ')}`)
  if (args.includes('--check') && writeMode) console.error('Usa --check o --write, no ambos.')
  process.exit(2)
}

function relative(filePath) {
  return path.relative(repoRoot, filePath) || '.'
}

function absolute(repoPath) {
  return path.resolve(repoRoot, repoPath)
}

function fail(message) {
  errors.push(message)
}

function readManifest() {
  try {
    return JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  } catch (error) {
    fail(`herramientas/agentic/manifest.json: ${error.message}`)
    return null
  }
}

function parseFrontmatter(filePath) {
  const content = fs.readFileSync(filePath, 'utf8')
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)
  if (!match) throw new Error(`${relative(filePath)} no tiene frontmatter YAML válido`)
  const values = {}
  for (const raw of match[1].split(/\r?\n/)) {
    if (!raw.trim() || /^\s/.test(raw)) continue
    const separator = raw.indexOf(':')
    if (separator < 0) continue
    const key = raw.slice(0, separator).trim()
    let value = raw.slice(separator + 1).trim()
    if (value.startsWith('"') && value.endsWith('"')) value = JSON.parse(value)
    values[key] = value
  }
  return values
}

function ensureInsideRepo(filePath) {
  const rel = path.relative(repoRoot, filePath)
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error(`ruta fuera del repositorio: ${filePath}`)
  }
}

function assertNoSymlink(filePath) {
  ensureInsideRepo(filePath)
  const rel = path.relative(repoRoot, filePath)
  let current = repoRoot
  for (const segment of rel.split(path.sep).filter(Boolean)) {
    current = path.join(current, segment)
    try {
      if (fs.lstatSync(current).isSymbolicLink()) {
        throw new Error(`ruta de adaptador contiene symlink: ${relative(current)}`)
      }
    } catch (error) {
      if (error.code === 'ENOENT') break
      throw error
    }
  }
}

function listCanonicalSkills(baseDir) {
  if (!fs.existsSync(baseDir)) return []
  return fs.readdirSync(baseDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(baseDir, entry.name, 'SKILL.md')))
    .map((entry) => entry.name)
    .sort()
}

function expectedAdapter(manifest, name, description) {
  const canonical = `../../../${manifest.canonical.skills_dir}/${name}/SKILL.md`
  const marker = manifest.policy.adapter_marker
  return `---\nname: ${JSON.stringify(name)}\ndescription: ${JSON.stringify(description)}\n---\n\n<!-- ${marker} -->\n\n# Adaptador Codex\n\nAntes de actuar, lee completamente \`${canonical}\` y sigue esa fuente canónica.\n\n- Resuelve la ruta desde este directorio de skill.\n- Si la fuente canónica no existe o no puede leerse, detente y reporta el bloqueo.\n- Para mejorar el skill, edita \`${manifest.canonical.skills_dir}/${name}/SKILL.md\` y ejecuta \`node herramientas/agentic/sync-agentic-os.mjs --write\`.\n- No dupliques ni reemplaces las instrucciones canónicas dentro de este adaptador.\n`
}

function atomicWrite(filePath, content) {
  assertNoSymlink(filePath)
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  const tempPath = `${filePath}.${randomUUID()}.tmp`
  fs.writeFileSync(tempPath, content)
  fs.renameSync(tempPath, filePath)
}

function validateManifest(manifest) {
  if (!manifest) return false
  if (manifest.schema_version !== 1) fail('manifest.json debe usar schema_version=1')
  if (manifest.project !== 'ArtTracker') fail('manifest.json debe declarar project=ArtTracker')
  if (manifest.canonical?.skills_dir !== '.claude/skills') fail('canonical.skills_dir debe ser .claude/skills')
  if (manifest.adapters?.codex_skills_dir !== '.agents/skills') fail('adapters.codex_skills_dir debe ser .agents/skills')
  if (!manifest.canonical?.protected_paths?.includes('.claude')) fail('canonical.protected_paths debe proteger .claude')
  if (!Array.isArray(manifest.skills) || !manifest.skills.length) fail('skills debe ser un array no vacío')
  if (Array.isArray(manifest.skills) && new Set(manifest.skills).size !== manifest.skills.length) fail('skills contiene duplicados')
  if (manifest.policy?.generated_adapters_are_editable !== false) fail('los adaptadores generados no pueden declararse editables')
  if (!manifest.policy?.adapter_marker) fail('policy.adapter_marker es obligatorio')
  return errors.length === 0
}

function collectExistingAdapters(adapterRoot) {
  if (!fs.existsSync(adapterRoot)) return []
  return fs.readdirSync(adapterRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(adapterRoot, entry.name, 'SKILL.md')))
    .map((entry) => entry.name)
    .sort()
}

function removeStaleGenerated(adapterRoot, expectedNames, marker) {
  for (const name of collectExistingAdapters(adapterRoot)) {
    if (expectedNames.includes(name)) continue
    const dir = path.join(adapterRoot, name)
    const skillFile = path.join(dir, 'SKILL.md')
    const content = fs.readFileSync(skillFile, 'utf8')
    if (!content.includes(`<!-- ${marker} -->`)) {
      fail(`${relative(skillFile)} es manual u obsoleto; no se eliminará automáticamente`)
      continue
    }
    if (writeMode) fs.rmSync(dir, { recursive: true })
    else fail(`${relative(skillFile)} es un adaptador generado obsoleto`)
  }
}

const manifest = readManifest()
if (validateManifest(manifest)) {
  const canonicalRoot = absolute(manifest.canonical.skills_dir)
  const adapterRoot = absolute(manifest.adapters.codex_skills_dir)
  try {
    assertNoSymlink(adapterRoot)
  } catch (error) {
    fail(error.message)
  }

  const canonicalNames = listCanonicalSkills(canonicalRoot)
  const declaredNames = [...manifest.skills].sort()
  const missing = declaredNames.filter((name) => !canonicalNames.includes(name))
  const extra = canonicalNames.filter((name) => !declaredNames.includes(name))
  if (missing.length) fail(`faltan skills canónicos: ${missing.join(', ')}`)
  if (extra.length) fail(`faltan skills en manifest.json: ${extra.join(', ')}`)

  if (!errors.length) {
    removeStaleGenerated(adapterRoot, declaredNames, manifest.policy.adapter_marker)
    for (const name of declaredNames) {
      const source = path.join(canonicalRoot, name, 'SKILL.md')
      try {
        const metadata = parseFrontmatter(source)
        if (metadata.name !== name) fail(`${relative(source)} declara name=${metadata.name}; se esperaba ${name}`)
        if (!metadata.description) fail(`${relative(source)} no declara description`)
        if (errors.length) continue
        const target = path.join(adapterRoot, name, 'SKILL.md')
        const expected = expectedAdapter(manifest, name, metadata.description)
        if (!fs.existsSync(target)) {
          if (writeMode) atomicWrite(target, expected)
          else fail(`falta adaptador: ${relative(target)}`)
          continue
        }
        const current = fs.readFileSync(target, 'utf8')
        if (current === expected) continue
        if (!current.includes(`<!-- ${manifest.policy.adapter_marker} -->`)) {
          fail(`${relative(target)} es manual; no se sobrescribirá`)
        } else if (writeMode) {
          atomicWrite(target, expected)
        } else {
          fail(`adaptador fuera de sincronía: ${relative(target)}`)
        }
      } catch (error) {
        fail(error.message)
      }
    }
  }
}

if (errors.length) {
  for (const error of errors) console.error(`ERROR: ${error}`)
  process.exit(1)
}

console.log(writeMode
  ? `Agentic OS sincronizado: ${manifest.skills.length} skills de Claude → Codex.`
  : `Agentic OS en sincronía: ${manifest.skills.length} skills verificados.`)
