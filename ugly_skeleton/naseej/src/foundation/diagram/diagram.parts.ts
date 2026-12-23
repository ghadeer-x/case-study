/** The primitive's slots as Svelte parts. Only the diagram uses them. @module */
import { diagram } from './diagram.primitive'
import { createParts } from '../../vendor/ui_sdk/index'

export const { Surface: DiagramSurface, World: DiagramWorld, Card: DiagramCardPart } = createParts(diagram, { surface: 'div', world: 'div', card: 'div' })
