import type { Configuration } from './types'
import type { Part } from './types'
import { buildDrawingGeometry, type DrawingGeometry, type DrawingRect } from './drawing'

const ARROW = 12
const TEXT_HEIGHT = 18

function line(x1: number, y1: number, x2: number, y2: number, layer: string): string {
  return [
    '0',
    'LINE',
    '8',
    layer,
    '10',
    x1.toFixed(2),
    '20',
    y1.toFixed(2),
    '30',
    '0',
    '11',
    x2.toFixed(2),
    '21',
    y2.toFixed(2),
    '31',
    '0',
  ].join('\n')
}

function text(x: number, y: number, value: string, layer: string, size = TEXT_HEIGHT, rotation = 0): string {
  return [
    '0',
    'TEXT',
    '8',
    layer,
    '10',
    x.toFixed(2),
    '20',
    y.toFixed(2),
    '30',
    '0',
    '40',
    size.toFixed(2),
    '1',
    value,
    '50',
    rotation.toFixed(2),
    '7',
    'STANDARD',
  ].join('\n')
}

interface Transform {
  x: (drawingX: number) => number
  y: (drawingY: number) => number
}

function transformFor(geometry: DrawingGeometry, offsetX: number): Transform {
  return {
    x: (drawingX) => offsetX + drawingX + geometry.width / 2,
    y: (drawingY) => 160 + (geometry.height - drawingY),
  }
}

function rectLayer(rect: DrawingRect): string {
  if (rect.type === 'shelf') return 'SHELVES'
  if (rect.type === 'side' || rect.type === 'divider' || rect.type === 'back') return 'PANELS'
  return 'OUTLINE'
}

function drawRect(rect: DrawingRect, transform: Transform): string {
  const layer = rectLayer(rect)
  const left = transform.x(rect.x)
  const right = transform.x(rect.x + rect.width)
  const bottom = transform.y(rect.y + rect.height)
  const top = transform.y(rect.y)
  return [
    line(left, top, right, top, layer),
    line(right, top, right, bottom, layer),
    line(right, bottom, left, bottom, layer),
    line(left, bottom, left, top, layer),
  ].join('\n')
}

function dimensionEntity(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  label: string,
  labelX: number,
  labelY: number,
  rotation: number,
): string {
  const dx = x2 - x1
  const dy = y2 - y1
  const length = Math.hypot(dx, dy) || 1
  const ux = dx / length
  const uy = dy / length
  const px = -uy
  const py = ux
  const arrow = (
    atX: number,
    atY: number,
    direction: number,
  ): string => {
    const ax = atX + (ux * direction + px) * ARROW * 0.5
    const ay = atY + (uy * direction + py) * ARROW * 0.5
    const bx = atX + (ux * direction - px) * ARROW * 0.5
    const by = atY + (uy * direction - py) * ARROW * 0.5
    return `${line(atX, atY, ax, ay, 'DIMENSIONS')}\n${line(atX, atY, bx, by, 'DIMENSIONS')}`
  }
  return [
    line(x1, y1, x2, y2, 'DIMENSIONS'),
    arrow(x1, y1, 1),
    arrow(x2, y2, -1),
    text(labelX, labelY, label, 'TEXT', TEXT_HEIGHT, rotation),
  ].join('\n')
}

function drawElevation(geometry: DrawingGeometry, offsetX: number, title: string): string {
  const transform = transformFor(geometry, offsetX)
  const output: string[] = []
  // Back panel first so the board edges read above it.
  const ordered = [...geometry.rects].sort((a, b) => Number(b.type === 'back') - Number(a.type === 'back'))
  for (const rect of ordered) output.push(drawRect(rect, transform))

  for (const dimension of geometry.dimensions) {
    const rotation = dimension.rotate ? 90 : 0
    output.push(
      dimensionEntity(
        transform.x(dimension.x1),
        transform.y(dimension.y1),
        transform.x(dimension.x2),
        transform.y(dimension.y2),
        dimension.label,
        transform.x(dimension.labelX),
        transform.y(dimension.labelY),
        rotation,
      ),
    )
  }

  const titleX = offsetX
  const titleY = 160 + geometry.height + 130
  output.push(text(titleX, titleY, title, 'TEXT', 40))
  output.push(text(titleX, titleY - 60, 'ALL DIMENSIONS IN MM', 'TEXT', 22))
  return output.join('\n')
}

export function buildDxf(config: Configuration, parts: Part[]): string {
  const front = buildDrawingGeometry('front', config, parts)
  const side = buildDrawingGeometry('side', config, parts)
  const sideOffset = config.width + 700
  const entities = [
    drawElevation(front, 200, 'ADHAVAN — FRONT ELEVATION'),
    drawElevation(side, 200 + sideOffset, 'ADHAVAN — SIDE ELEVATION'),
  ].join('\n')

  const layers: Array<[string, number]> = [
    ['OUTLINE', 7],
    ['PANELS', 8],
    ['SHELVES', 4],
    ['DIMENSIONS', 1],
    ['TEXT', 2],
  ]

  return [
    '0',
    'SECTION',
    '2',
    'HEADER',
    '9',
    '$ACADVER',
    '1',
    'AC1015',
    '9',
    '$INSUNITS',
    '70',
    '4',
    '0',
    'ENDSEC',
    '0',
    'SECTION',
    '2',
    'TABLES',
    '0',
    'TABLE',
    '2',
    'LAYER',
    '70',
    String(layers.length),
    ...layers.flatMap(([name, colour]) => [
      '0',
      'LAYER',
      '2',
      name,
      '70',
      '0',
      '62',
      String(colour),
      '6',
      'CONTINUOUS',
    ]),
    '0',
    'ENDTAB',
    '0',
    'ENDSEC',
    '0',
    'SECTION',
    '2',
    'ENTITIES',
    entities,
    '0',
    'ENDSEC',
    '0',
    'EOF',
    '',
  ].join('\n')
}
