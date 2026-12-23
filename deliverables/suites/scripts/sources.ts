/**
 * Load Suite declarations and message catalogs for the build, the CLI and scenarios.
 *
 * Rules:
 * - Every Suite is one folder in `definitions/`, and the folder's name is the Suite's name. No list has to be kept, and
 *   the package compiles without reading an application's folder.
 * @module
 */
import { globSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, sep } from 'node:path'
import type { SuiteSource } from '#domain/model'

/** A source with the file it was read from, so a build can watch it. */
export type SourceFile = SuiteSource & { file: string }

const cwd = fileURLToPath(new URL('../definitions/', import.meta.url))

export function sources(): SourceFile[] {
  return globSync(['*/shared.yaml', '*/{blueprints,modules,applications}/*.{yaml,yml}', '*/messages/*.json'], { cwd })
    .map(path => ({
      path: path.split(sep).join('/'),
      text: readFileSync(join(cwd, path), 'utf8'),
      file: join(cwd, path),
    })).sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0)
}
