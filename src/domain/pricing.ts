import { MATERIAL_BY_ID } from './config'
import type { Configuration, Part } from './types'

export interface PriceBreakdown {
  materialArea: number
  materials: number
  hardware: number
  total: number
  currency: 'EUR'
}

export function calculatePrice(config: Configuration, parts: Part[]): PriceBreakdown {
  const rate = MATERIAL_BY_ID[config.material].rate
  const materialArea = parts
    .filter((part) => part.type !== 'leg')
    .reduce(
      (area, part) =>
        area + (2 * (part.width * part.height + part.width * part.depth + part.height * part.depth)) / 1_000_000,
      0,
    )
  const materials = Math.round(materialArea * rate * 1.65)
  const hardware = config.legs === 'none' ? 24 : 68
  return {
    materialArea,
    materials,
    hardware,
    total: materials + hardware,
    currency: 'EUR',
  }
}
