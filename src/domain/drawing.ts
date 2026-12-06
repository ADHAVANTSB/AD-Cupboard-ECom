import { formatDimension } from './config'
import type { Configuration, Part, PartType } from './types'

export type DrawingView = 'front' | 'side'

export interface DrawingRect {
  x: number
  y: number
  width: number
  height: number
  type: PartType
}

export interface DrawingDimension {
  x1: number
  y1: number
  x2: number
  y2: number
  label: string
  labelX: number
  labelY: number
  rotate?: boolean
}

export interface DrawingGeometry {
  view: DrawingView
  rects: DrawingRect[]
  dimensions: DrawingDimension[]
  bounds: { minX: number; minY: number; maxX: number; maxY: number }
  width: number
  height: number
  depth: number
}

function frontRects(parts: Part[], config: Configuration): DrawingRect[] {
  const rects: DrawingRect[] = []
  for (const part of parts) {
    if (!['back', 'side', 'divider', 'shelf', 'leg'].includes(part.type)) continue
    rects.push({
      x: part.x - part.width / 2,
      y: config.height - (part.y + part.height / 2),
      width: part.width,
      height: part.height,
      type: part.type,
    })
  }
  return rects
}

function sideRects(parts: Part[], config: Configuration): DrawingRect[] {
  const rects: DrawingRect[] = []
  const seen = new Set<string>()
  const leftSide = parts.filter((part) => part.type === 'side').sort((a, b) => a.x - b.x)[0]
  for (const part of parts) {
    if (!['back', 'side', 'shelf', 'leg'].includes(part.type)) continue
    if (part.type === 'side' && part !== leftSide) continue
    const x = config.depth / 2 - (part.z + part.depth / 2)
    const y = config.height - (part.y + part.height / 2)
    const key = `${x.toFixed(2)}|${y.toFixed(2)}|${part.depth.toFixed(2)}|${part.height.toFixed(2)}`
    if (seen.has(key)) continue
    seen.add(key)
    rects.push({ x, y, width: part.depth, height: part.height, type: part.type })
  }
  return rects
}

function frontDimensions(config: Configuration): DrawingDimension[] {
  const { width, height, sections, materialThickness: thickness } = config
  const clearWidth = (width - (sections + 1) * thickness) / sections
  const dimensions: DrawingDimension[] = []
  const sectionTop = -32
  const overallTop = -92

  for (let section = 0; section < sections; section += 1) {
    const x1 = -width / 2 + thickness + section * (clearWidth + thickness)
    const x2 = x1 + clearWidth
    dimensions.push({
      x1,
      y1: sectionTop,
      x2,
      y2: sectionTop,
      label: formatDimension(clearWidth),
      labelX: (x1 + x2) / 2,
      labelY: sectionTop - 12,
    })
  }

  dimensions.push({
    x1: -width / 2,
    y1: overallTop,
    x2: width / 2,
    y2: overallTop,
    label: formatDimension(width),
    labelX: 0,
    labelY: overallTop - 12,
  })

  const heightX = width / 2 + 118
  dimensions.push({
    x1: heightX,
    y1: 0,
    x2: heightX,
    y2: height,
    label: formatDimension(height),
    labelX: heightX + 28,
    labelY: height / 2,
    rotate: true,
  })

  const bodyHeight = height - (config.legs === 'none' ? 0 : 100)
  const bodyBottom = height - bodyHeight
  const usableHeight = bodyHeight - 2 * thickness
  const spacing = usableHeight / (config.shelves + 1)
  const shelfX = width / 2 + 48
  const gapTop = height - (bodyBottom + thickness)
  dimensions.push({
    x1: shelfX,
    y1: gapTop,
    x2: shelfX,
    y2: gapTop + spacing,
    label: formatDimension(spacing),
    labelX: shelfX + 22,
    labelY: gapTop + spacing / 2,
    rotate: true,
  })

  return dimensions
}

function sideDimensions(config: Configuration): DrawingDimension[] {
  const { depth, height } = config
  const dimensions: DrawingDimension[] = []
  const baseY = height + 68

  dimensions.push({
    x1: -depth / 2,
    y1: baseY,
    x2: depth / 2,
    y2: baseY,
    label: formatDimension(depth),
    labelX: 0,
    labelY: baseY + 18,
  })

  const heightX = depth / 2 + 112
  dimensions.push({
    x1: heightX,
    y1: 0,
    x2: heightX,
    y2: height,
    label: formatDimension(height),
    labelX: heightX + 28,
    labelY: height / 2,
    rotate: true,
  })

  return dimensions
}

export function buildDrawingGeometry(view: DrawingView, config: Configuration, parts: Part[]): DrawingGeometry {
  const rects = view === 'front' ? frontRects(parts, config) : sideRects(parts, config)
  const dimensions = view === 'front' ? frontDimensions(config) : sideDimensions(config)
  const horizontalExtent = view === 'front' ? config.width / 2 : config.depth / 2
  const rectMinX = Math.min(...rects.map((rect) => rect.x), -horizontalExtent)
  const rectMaxX = Math.max(...rects.map((rect) => rect.x + rect.width), horizontalExtent)
  const minY = Math.min(0, ...dimensions.map((dim) => Math.min(dim.y1, dim.y2, dim.labelY - 30)))
  const maxY = Math.max(config.height, ...dimensions.map((dim) => Math.max(dim.y1, dim.y2, dim.labelY + 30)))
  const dimensionMaxX = Math.max(...dimensions.map((dim) => Math.max(dim.x1, dim.x2, dim.labelX) + 70))

  return {
    view,
    rects,
    dimensions,
    width: config.width,
    height: config.height,
    depth: config.depth,
    bounds: {
      minX: rectMinX - 48,
      maxX: Math.max(rectMaxX, dimensionMaxX),
      minY: minY - 22,
      maxY: maxY + 22,
    },
  }
}

export const VIEW_LABELS: Record<DrawingView, string> = {
  front: 'Front elevation',
  side: 'Side elevation',
}
