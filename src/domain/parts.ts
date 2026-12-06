import type { BomRow, Configuration, Part, PartType } from './types'
import { materialName } from './config'

export const LEG_HEIGHT = 100
export const BACK_THICKNESS = 6
const MIN_LEG_INSET = 35

export const PART_LABELS: Record<PartType, string> = {
  side: 'Side panel',
  divider: 'Divider',
  shelf: 'Shelf',
  back: 'Back panel',
  leg: 'Leg',
}

export function buildParts(config: Configuration): Part[] {
  const { width, height, depth, sections, shelves, materialThickness: thickness, material, backPanel, legs } =
    config
  const parts: Part[] = []
  const bodyHeight = height - (legs === 'none' ? 0 : LEG_HEIGHT)
  const bodyBottom = height - bodyHeight
  const clearWidth = (width - (sections + 1) * thickness) / sections
  const usableHeight = bodyHeight - 2 * thickness

  const add = (part: Omit<Part, 'material'>) => {
    parts.push({ ...part, material })
  }

  // Uprights: one at each end of the carcass.
  add({
    id: 'side-left',
    type: 'side',
    x: -width / 2 + thickness / 2,
    y: bodyBottom + bodyHeight / 2,
    z: 0,
    width: thickness,
    height: bodyHeight,
    depth,
  })
  add({
    id: 'side-right',
    type: 'side',
    x: width / 2 - thickness / 2,
    y: bodyBottom + bodyHeight / 2,
    z: 0,
    width: thickness,
    height: bodyHeight,
    depth,
  })

  // Internal dividers sit on the same grid as the outer uprights.
  for (let divider = 1; divider < sections; divider += 1) {
    const x = -width / 2 + thickness + divider * clearWidth + (divider - 0.5) * thickness
    add({
      id: `divider-${divider}`,
      type: 'divider',
      x,
      y: bodyBottom + bodyHeight / 2,
      z: 0,
      width: thickness,
      height: bodyHeight,
      depth,
    })
  }

  // Every bay gets a base, a top and the chosen number of adjustable shelves.
  for (let section = 0; section < sections; section += 1) {
    const x = -width / 2 + thickness + section * (clearWidth + thickness) + clearWidth / 2
    add({
      id: `shelf-${section + 1}-bottom`,
      type: 'shelf',
      x,
      y: bodyBottom + thickness / 2,
      z: 0,
      width: clearWidth,
      height: thickness,
      depth,
    })
    add({
      id: `shelf-${section + 1}-top`,
      type: 'shelf',
      x,
      y: bodyBottom + bodyHeight - thickness / 2,
      z: 0,
      width: clearWidth,
      height: thickness,
      depth,
    })
    for (let shelf = 0; shelf < shelves; shelf += 1) {
      add({
        id: `shelf-${section + 1}-${shelf + 1}`,
        type: 'shelf',
        x,
        y: bodyBottom + thickness + (usableHeight * (shelf + 1)) / (shelves + 1),
        z: 0,
        width: clearWidth,
        height: thickness,
        depth,
      })
    }
  }

  if (backPanel) {
    add({
      id: 'back',
      type: 'back',
      x: 0,
      y: bodyBottom + bodyHeight / 2,
      z: -depth / 2 + BACK_THICKNESS / 2,
      width,
      height: bodyHeight,
      depth: BACK_THICKNESS,
    })
  }

  if (legs !== 'none') {
    const legWidth = legs === 'metal' ? 28 : 45
    const inset = Math.max(legWidth / 2, MIN_LEG_INSET)
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        add({
          id: `leg-${sx}-${sz}`,
          type: 'leg',
          x: sx * (width / 2 - inset),
          y: LEG_HEIGHT / 2,
          z: sz * (depth / 2 - inset),
          width: legWidth,
          height: LEG_HEIGHT,
          depth: legWidth,
        })
      }
    }
  }

  return parts
}

export function buildBom(parts: Part[]): BomRow[] {
  const groups = new Map<string, BomRow>()
  for (const part of parts) {
    const key = [part.type, part.material, part.width, part.height, part.depth]
      .map((value) => (typeof value === 'number' ? value.toFixed(2) : value))
      .join('|')
    const existing = groups.get(key)
    if (existing) {
      existing.quantity += 1
      continue
    }
    groups.set(key, {
      key,
      type: part.type,
      label: PART_LABELS[part.type],
      quantity: 1,
      width: part.width,
      height: part.height,
      depth: part.depth,
      materialLabel: materialName(part.material),
    })
  }
  const order: PartType[] = ['side', 'divider', 'shelf', 'back', 'leg']
  return [...groups.values()].sort(
    (a, b) =>
      order.indexOf(a.type) - order.indexOf(b.type) ||
      b.width - a.width ||
      b.height - a.height ||
      b.depth - a.depth,
  )
}
