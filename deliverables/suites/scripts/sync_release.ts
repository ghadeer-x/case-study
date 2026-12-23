/** Write release metadata only after the complete source and updated manifest pass validation. @module */
import { randomUUID } from 'node:crypto'
import { mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { isDeepStrictEqual, parseArgs } from 'node:util'
import { syncManifest } from '@a27/suites/manifest'
import { manifestPath, objectsPath, objectTypes, readBundle } from '#read_bundle'

function replace(path: string, text: string) {
  mkdirSync(dirname(path), { recursive: true })
  const temporary = path + '.' + randomUUID() + '.tmp'
  writeFileSync(temporary, text, { flag: 'wx' })
  try {
    renameSync(temporary, path)
  } finally {
    rmSync(temporary, { force: true })
  }
}

try {
  const { values } = parseArgs({ options: {
    rename: { type: 'string', multiple: true },
    out: { type: 'string' },
  } })
  const rename = values.rename?.map(change => {
    const [from, to, extra] = change.split('=')
    if (!from || !to || extra !== undefined) throw Error('Expected --rename kind:old=kind:new')
    return [from, to] as const
  })
  const release = readBundle()
  const result = syncManifest(release, { rename }, randomUUID)
  if (!result.ok) throw Error(`releases/bundled.json [${result.error.code}] ${result.error.path}`)
  const targetObjectsPath = values.out ?? process.env.a27_SUITE_OBJECTS_OUT ?? objectsPath
  const objects = objectTypes(release, targetObjectsPath)
  if (!objects.current) {
    replace(targetObjectsPath, objects.text)
    console.log(`Updated ${targetObjectsPath}. Compile the app to find code that used an old name or type.`)
  }
  if (isDeepStrictEqual(release.manifest, result.value)) {
    console.log('Release metadata is current.')
  } else {
    replace(manifestPath, JSON.stringify(result.value, null, 2) + '\n')
    console.log('Updated releases/bundled.json. Review the changes with the Suite definitions.')
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
}
