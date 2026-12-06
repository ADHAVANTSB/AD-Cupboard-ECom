export const MATERIAL_IDS = ['natural-oak', 'walnut', 'matte-white', 'graphite'] as const
export type MaterialId = (typeof MATERIAL_IDS)[number]

export const LEG_TYPES = ['none', 'metal', 'wood'] as const
export type LegType = (typeof LEG_TYPES)[number]

export type Thickness = 18 | 25

export type PartType = 'side' | 'divider' | 'shelf' | 'back' | 'leg'

export interface Configuration {
  width: number
  height: number
  depth: number
  sections: number
  shelves: number
  materialThickness: Thickness
  material: MaterialId
  backPanel: boolean
  legs: LegType
}

export interface Part {
  id: string
  type: PartType
  /** Centre coordinates in millimetres. */
  x: number
  y: number
  z: number
  width: number
  height: number
  depth: number
  material: MaterialId
}

export interface BomRow {
  key: string
  type: PartType
  label: string
  quantity: number
  width: number
  height: number
  depth: number
  materialLabel: string
}
