import {
  LEG_TYPES,
  MATERIAL_IDS,
  type Configuration,
  type LegType,
  type MaterialId,
  type Thickness,
} from './types'

export interface MaterialOption {
  id: MaterialId
  name: string
  swatch: string
  rate: number
}

export const MATERIALS: readonly MaterialOption[] = [
  { id: 'natural-oak', name: 'Natural oak', swatch: '#c79b68', rate: 82 },
  { id: 'walnut', name: 'Walnut', swatch: '#70482f', rate: 108 },
  { id: 'matte-white', name: 'Matte white', swatch: '#e9e8e3', rate: 58 },
  { id: 'graphite', name: 'Graphite', swatch: '#414548', rate: 64 },
]

export const MATERIAL_BY_ID = Object.fromEntries(
  MATERIALS.map((material) => [material.id, material]),
) as Record<MaterialId, MaterialOption>

export const LEG_LABELS: Record<LegType, string> = {
  none: 'None',
  metal: 'Metal',
  wood: 'Wood',
}

export const PRODUCT_CODE = 'AD—01'

export interface RangeSpec {
  min: number
  max: number
  step: number
}

export const DIMENSION_RANGES = {
  width: { min: 600, max: 2400, step: 10 },
  height: { min: 800, max: 2400, step: 10 },
  depth: { min: 250, max: 600, step: 10 },
} satisfies Record<'width' | 'height' | 'depth', RangeSpec>

export const SECTION_RANGE: RangeSpec = { min: 1, max: 5, step: 1 }
export const SHELF_RANGE: RangeSpec = { min: 2, max: 8, step: 1 }

export const DEFAULT_CONFIG: Configuration = {
  width: 1200,
  height: 1800,
  depth: 350,
  sections: 3,
  shelves: 4,
  materialThickness: 18,
  material: 'natural-oak',
  backPanel: true,
  legs: 'metal',
}

export const DEFAULT_PROJECT_NAME = ''

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function roundToStep(value: number, spec: RangeSpec): number {
  if (!Number.isFinite(value)) return spec.min
  const stepped = Math.round((value - spec.min) / spec.step) * spec.step + spec.min
  return clamp(stepped, spec.min, spec.max)
}

export function sectionClearWidth(config: Configuration): number {
  return (config.width - (config.sections + 1) * config.materialThickness) / config.sections
}

/** Returns a human-readable error, or null when the configuration is buildable. */
export function validateConfiguration(config: Configuration): string | null {
  for (const key of ['width', 'height', 'depth'] as const) {
    const range = DIMENSION_RANGES[key]
    const value = config[key]
    if (!Number.isFinite(value) || value < range.min || value > range.max) {
      return `${key[0].toUpperCase()}${key.slice(1)} must be between ${range.min} and ${range.max} mm.`
    }
  }
  if (!Number.isInteger(config.sections) || config.sections < SECTION_RANGE.min || config.sections > SECTION_RANGE.max) {
    return 'Sections must be a whole number from 1 to 5.'
  }
  if (!Number.isInteger(config.shelves) || config.shelves < SHELF_RANGE.min || config.shelves > SHELF_RANGE.max) {
    return 'Shelves per section must be a whole number from 2 to 8.'
  }
  if (config.materialThickness !== 18 && config.materialThickness !== 25) {
    return 'Board thickness must be 18 mm or 25 mm.'
  }
  if (!MATERIAL_IDS.includes(config.material)) return 'Choose a valid material.'
  if (!LEG_TYPES.includes(config.legs)) return 'Choose a valid leg style.'
  if (sectionClearWidth(config) < 120) {
    return 'Each section needs at least 120 mm of clear width. Reduce the section count or increase the width.'
  }
  return null
}

export function isValidConfiguration(config: Configuration): boolean {
  return validateConfiguration(config) === null
}

/** Strict runtime check for values arriving through a share link. */
export function parseConfiguration(value: unknown): Configuration | null {
  if (!value || typeof value !== 'object') return null
  const candidate = value as Record<string, unknown>
  const numbers = ['width', 'height', 'depth', 'sections', 'shelves'] as const
  for (const key of numbers) {
    if (typeof candidate[key] !== 'number' || !Number.isFinite(candidate[key])) return null
  }
  if (candidate.materialThickness !== 18 && candidate.materialThickness !== 25) return null
  if (typeof candidate.material !== 'string' || !MATERIAL_IDS.includes(candidate.material as MaterialId)) return null
  if (typeof candidate.legs !== 'string' || !LEG_TYPES.includes(candidate.legs as LegType)) return null
  if (typeof candidate.backPanel !== 'boolean') return null
  const config: Configuration = {
    width: candidate.width as number,
    height: candidate.height as number,
    depth: candidate.depth as number,
    sections: candidate.sections as number,
    shelves: candidate.shelves as number,
    materialThickness: candidate.materialThickness as Thickness,
    material: candidate.material as MaterialId,
    legs: candidate.legs as LegType,
    backPanel: candidate.backPanel,
  }
  return isValidConfiguration(config) ? config : null
}

export function materialName(id: MaterialId): string {
  return MATERIAL_BY_ID[id].name
}

export function formatEUR(value: number): string {
  return `€${Math.round(value).toLocaleString('en-GB')}`
}

export function formatDimension(value: number): string {
  return value.toFixed(2)
}
