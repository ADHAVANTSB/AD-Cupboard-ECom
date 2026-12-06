import { formatDimension, formatEUR, materialName, LEG_LABELS } from './config'
import { buildDrawingGeometry, type DrawingGeometry, type DrawingRect, type DrawingView } from './drawing'
import type { BomRow, Configuration, Part } from './types'
import type { PriceBreakdown } from './pricing'

export interface PdfInput {
  projectName: string
  projectId: string | null
  config: Configuration
  parts: Part[]
  bom: BomRow[]
  price: PriceBreakdown
  snapshot: string | null
}

const INK: [number, number, number] = [41, 42, 40]
const MUTED: [number, number, number] = [125, 122, 114]
const ACCENT: [number, number, number] = [180, 117, 68]
const LINE: [number, number, number] = [226, 223, 216]
const PAPER: [number, number, number] = [247, 246, 243]

function displayName(name: string): string {
  return name.trim() || 'Untitled shelving'
}

function drawPageHeader(
  doc: InstanceType<typeof import('jspdf').jsPDF>,
  section: string,
  projectName: string,
  projectId: string | null,
): void {
  const width = doc.internal.pageSize.getWidth()
  doc.setFillColor(...INK)
  doc.rect(16, 13, 3, 12, 'F')
  doc.setTextColor(...INK)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.text('ADHAVAN', 23, 21)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(6.5)
  doc.setTextColor(...MUTED)
  doc.text('PARAMETRIC SHELVING', 23, 25.5)
  doc.text(section.toUpperCase(), width - 16, 20, { align: 'right' })
  doc.setDrawColor(...LINE)
  doc.setLineWidth(0.3)
  doc.line(16, 30, width - 16, 30)
  doc.setFontSize(7)
  doc.setTextColor(...MUTED)
  doc.text(displayName(projectName), 16, 36)
  if (projectId) doc.text(projectId, width - 16, 36, { align: 'right' })
}

function drawCover(
  doc: InstanceType<typeof import('jspdf').jsPDF>,
  input: PdfInput,
): void {
  const page = doc.internal.pageSize
  const width = page.getWidth()
  const { config, price } = input

  doc.setFillColor(...INK)
  doc.rect(16, 44, width - 32, 26, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.text('YOUR CONFIGURATION', 24, 54)
  doc.setTextColor(...ACCENT)
  doc.text('AD—01', width - 24, 54, { align: 'right' })
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(17)
  const title = doc.splitTextToSize(displayName(input.projectName), width - 60) as string[]
  doc.text(title[0], 24, 64)

  // Snapshot plate on the right.
  const imageX = width - 16 - 78
  const imageY = 80
  const imageW = 78
  const imageH = 97.5
  doc.setFillColor(...PAPER)
  doc.setDrawColor(...LINE)
  doc.roundedRect(imageX, imageY, imageW, imageH, 1.5, 1.5, 'FD')
  if (input.snapshot) {
    try {
      doc.addImage(input.snapshot, 'PNG', imageX + 2, imageY + 2, imageW - 4, imageH - 4)
    } catch {
      // A failed snapshot should never block a technical document.
    }
  } else {
    doc.setFontSize(7)
    doc.setTextColor(...MUTED)
    doc.text('3D PREVIEW', imageX + imageW / 2, imageY + imageH / 2, { align: 'center' })
  }
  doc.setFontSize(5.5)
  doc.setTextColor(...MUTED)
  doc.text('LIVE 3D PREVIEW', imageX + 4, imageY + imageH + 6)
  doc.text(`${config.width} × ${config.height} × ${config.depth} mm`, imageX + imageW, imageY + imageH + 6, {
    align: 'right',
  })

  // Specification rows.
  const rows: Array<[string, string]> = [
    ['Overall size', `${config.width} × ${config.height} × ${config.depth} mm`],
    ['Layout', `${config.sections} sections · ${config.shelves} shelves per section`],
    ['Material', materialName(config.material)],
    ['Board', `${config.materialThickness} mm · ${config.backPanel ? 'back panel' : 'open back'}`],
    ['Legs', LEG_LABELS[config.legs]],
    ['Project', input.projectId ?? 'Draft — not saved'],
  ]
  let y = 88
  for (const [label, value] of rows) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(6.2)
    doc.setTextColor(...MUTED)
    doc.text(label.toUpperCase(), 16, y)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8.5)
    doc.setTextColor(...INK)
    doc.text(value, 56, y)
    doc.setDrawColor(...LINE)
    doc.setLineWidth(0.2)
    doc.line(16, y + 3.2, 108, y + 3.2)
    y += 11
  }

  // Price plate.
  doc.setFillColor(245, 241, 235)
  doc.rect(16, 166, 108, 35, 'F')
  doc.setFillColor(...ACCENT)
  doc.rect(16, 166, 2, 35, 'F')
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(6.2)
  doc.setTextColor(...MUTED)
  doc.text('ESTIMATED TOTAL', 24, 176)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(22)
  doc.setTextColor(...INK)
  doc.text(formatEUR(price.total), 24, 191)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(6.2)
  doc.setTextColor(...MUTED)
  doc.text('PRELIMINARY ESTIMATE · MATERIALS & HARDWARE', 24, 197)

  // Notes.
  doc.setFontSize(7)
  doc.setTextColor(...INK)
  doc.setFont('helvetica', 'bold')
  doc.text('WHAT THIS PROJECT INCLUDES', 16, 218)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(...MUTED)
  doc.setFontSize(7.5)
  const notes = doc.splitTextToSize(
    'A complete cut list, front and side elevations, and a materials estimate generated directly from your configuration. Every board is dimensioned in millimetres for a workshop build.',
    width - 32,
  ) as string[]
  doc.text(notes, 16, 225)

  doc.setDrawColor(...LINE)
  doc.line(16, 258, width - 16, 258)
  doc.setFontSize(6.5)
  doc.setTextColor(...MUTED)
  doc.text('MADE TO ORDER · SHIPS IN 3–4 WEEKS', 16, 265)
  doc.text('ADHAVAN · SERIES 01', width - 16, 265, { align: 'right' })

  drawPageFooter(doc)
}

function drawRect(
  doc: InstanceType<typeof import('jspdf').jsPDF>,
  rect: DrawingRect,
  map: (x: number, y: number) => [number, number],
): void {
  const [x1, y1] = map(rect.x, rect.y)
  const [x2, y2] = map(rect.x + rect.width, rect.y + rect.height)
  const left = Math.min(x1, x2)
  const top = Math.min(y1, y2)
  const w = Math.abs(x2 - x1)
  const h = Math.abs(y2 - y1)
  if (rect.type === 'shelf') doc.setFillColor(241, 238, 232)
  else if (rect.type === 'leg') doc.setFillColor(224, 221, 214)
  else if (rect.type === 'back') doc.setFillColor(230, 226, 218)
  else doc.setFillColor(247, 245, 240)
  doc.setDrawColor(80, 79, 74)
  doc.setLineWidth(0.25)
  doc.rect(left, top, w, h, 'FD')
}

function drawDimension(
  doc: InstanceType<typeof import('jspdf').jsPDF>,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  label: string,
  labelX: number,
  labelY: number,
  rotate: boolean,
): void {
  doc.setDrawColor(130, 126, 117)
  doc.setLineWidth(0.15)
  doc.line(x1, y1, x2, y2)
  const angle = Math.atan2(y2 - y1, x2 - x1)
  const arrow = 2
  for (const [x, y, direction] of [
    [x1, y1, 1],
    [x2, y2, -1],
  ] as const) {
    const a = angle + (direction > 0 ? Math.PI : 0)
    doc.line(x, y, x - Math.cos(a - 0.45) * arrow, y - Math.sin(a - 0.45) * arrow)
    doc.line(x, y, x - Math.cos(a + 0.45) * arrow, y - Math.sin(a + 0.45) * arrow)
  }
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(6)
  doc.setTextColor(...MUTED)
  if (rotate) {
    doc.text(label, labelX, labelY, { align: 'center', angle: 90 })
  } else {
    doc.text(label, labelX, labelY, { align: 'center' })
  }
}

function drawDrawingPage(
  doc: InstanceType<typeof import('jspdf').jsPDF>,
  input: PdfInput,
  view: DrawingView,
): void {
  const page = doc.internal.pageSize
  const pageW = page.getWidth()
  const pageH = page.getHeight()
  const geometry = buildDrawingGeometry(view, input.config, input.parts)
  const title = view === 'front' ? 'FRONT ELEVATION' : 'SIDE ELEVATION'
  drawPageHeader(doc, title, input.projectName, input.projectId)

  const area = { x: 20, y: 52, width: pageW - 40, height: pageH - 82 }
  const bounds = geometry.bounds
  const geometryW = bounds.maxX - bounds.minX
  const geometryH = bounds.maxY - bounds.minY
  const scale = Math.min(area.width / geometryW, area.height / geometryH)
  const offsetX = area.x + (area.width - geometryW * scale) / 2
  const offsetY = area.y + (area.height - geometryH * scale) / 2
  const map = (x: number, y: number): [number, number] => [
    offsetX + (x - bounds.minX) * scale,
    offsetY + (y - bounds.minY) * scale,
  ]

  doc.setFillColor(253, 252, 249)
  doc.setDrawColor(214, 210, 202)
  doc.setLineWidth(0.25)
  doc.rect(area.x - 4, area.y - 4, area.width + 8, area.height + 8, 'FD')

  const ordered = [...geometry.rects].sort((a, b) => Number(b.type === 'back') - Number(a.type === 'back'))
  for (const rect of ordered) drawRect(doc, rect, map)

  for (const dimension of geometry.dimensions) {
    const [x1, y1] = map(dimension.x1, dimension.y1)
    const [x2, y2] = map(dimension.x2, dimension.y2)
    const [labelX, labelY] = map(dimension.labelX, dimension.labelY)
    drawDimension(doc, x1, y1, x2, y2, dimension.label, labelX, labelY, Boolean(dimension.rotate))
  }

  // Drawing stamp.
  doc.setDrawColor(150, 145, 135)
  doc.setLineWidth(0.3)
  doc.rect(22, pageH - 26, 58, 13)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(6.5)
  doc.setTextColor(...INK)
  doc.text('ADHAVAN', 25, pageH - 20.5)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(5.5)
  doc.setTextColor(...MUTED)
  doc.text(title, 25, pageH - 16.5)
  doc.text('ALL DIMENSIONS IN MM · SCALE TO FIT', pageW - 22, pageH - 16.5, { align: 'right' })
  doc.text(
    `${formatDimension(input.config.width)} × ${formatDimension(input.config.height)} × ${formatDimension(input.config.depth)} MM`,
    pageW - 22,
    pageH - 21.5,
    { align: 'right' },
  )

  drawPageFooter(doc)
}

function drawBomPage(
  doc: InstanceType<typeof import('jspdf').jsPDF>,
  input: PdfInput,
): void {
  const pageW = doc.internal.pageSize.getWidth()
  drawPageHeader(doc, 'BILL OF MATERIALS', input.projectName, input.projectId)

  const titleY = 52
  doc.setTextColor(...INK)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text('Production preview', 16, titleY)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  doc.setTextColor(...MUTED)
  doc.text(`${input.bom.reduce((total, row) => total + row.quantity, 0)} PARTS · CUT LIST IN MILLIMETRES`, 16, titleY + 7)

  const columns = [
    { label: 'PART', x: 16, align: 'left' as const },
    { label: 'QTY', x: 74, align: 'right' as const },
    { label: 'WIDTH', x: 104, align: 'right' as const },
    { label: 'HEIGHT', x: 130, align: 'right' as const },
    { label: 'DEPTH', x: 156, align: 'right' as const },
    { label: 'MATERIAL', x: pageW - 16, align: 'right' as const },
  ]
  let y = titleY + 18
  doc.setFillColor(...INK)
  doc.rect(16, y - 6, pageW - 32, 9, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(6.2)
  for (const column of columns) doc.text(column.label, column.x, y, { align: column.align })
  y += 9

  doc.setFont('helvetica', 'normal')
  for (const [index, row] of input.bom.entries()) {
    if (index % 2 === 1) {
      doc.setFillColor(248, 246, 242)
      doc.rect(16, y - 5, pageW - 32, 8, 'F')
    }
    doc.setTextColor(...INK)
    doc.setFontSize(7.5)
    doc.text(row.label, 16, y)
    doc.text(String(row.quantity), 74, y, { align: 'right' })
    doc.text(formatDimension(row.width), 104, y, { align: 'right' })
    doc.text(formatDimension(row.height), 130, y, { align: 'right' })
    doc.text(formatDimension(row.depth), 156, y, { align: 'right' })
    doc.setTextColor(...MUTED)
    doc.setFontSize(7)
    doc.text(row.materialLabel, pageW - 16, y, { align: 'right' })
    doc.setDrawColor(...LINE)
    doc.setLineWidth(0.2)
    doc.line(16, y + 3, pageW - 16, y + 3)
    y += 8
  }

  y += 10
  doc.setFillColor(...PAPER)
  doc.rect(16, y, pageW - 32, 42, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7)
  doc.setTextColor(...MUTED)
  doc.text('ESTIMATED TOTAL', 24, y + 10)
  doc.setFontSize(20)
  doc.setTextColor(...INK)
  doc.text(formatEUR(input.price.total), 24, y + 25)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(6.5)
  doc.setTextColor(...MUTED)
  doc.text(
    `MATERIALS ${formatEUR(input.price.materials)} · HARDWARE ${formatEUR(input.price.hardware)}`,
    pageW - 24,
    y + 10,
    { align: 'right' },
  )
  doc.text(
    `${input.price.materialArea.toFixed(2)} M² OF ${materialName(input.config.material).toUpperCase()}`,
    pageW - 24,
    y + 16,
    { align: 'right' },
  )
  doc.text('PRELIMINARY ESTIMATE BASED ON MATERIALS AND HARDWARE', pageW - 24, y + 25, { align: 'right' })

  doc.setFontSize(7)
  doc.setTextColor(...INK)
  doc.setFont('helvetica', 'bold')
  doc.text('FINISH & HARDWARE', 16, y + 58)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(...MUTED)
  doc.text(
    `${materialName(input.config.material)} · ${input.config.materialThickness} mm board · ${
      input.config.backPanel ? 'back panel included' : 'open back'
    } · ${LEG_LABELS[input.config.legs]} legs`,
    16,
    y + 64,
  )
  doc.text('Made to order · Ships in 3–4 weeks', 16, y + 74)

  drawPageFooter(doc)
}

function drawPageFooter(doc: InstanceType<typeof import('jspdf').jsPDF>): void {
  const width = doc.internal.pageSize.getWidth()
  const height = doc.internal.pageSize.getHeight()
  doc.setDrawColor(...LINE)
  doc.setLineWidth(0.3)
  doc.line(16, height - 14, width - 16, height - 14)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(5.8)
  doc.setTextColor(...MUTED)
  doc.text('ADHAVAN · PARAMETRIC SHELVING · SERIES 01', 16, height - 9)
  doc.text('ALL DIMENSIONS IN MM', width - 16, height - 9, { align: 'right' })
}

export async function buildPdf(input: PdfInput): Promise<Blob> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true })

  drawCover(doc, input)

  doc.addPage('a3', 'landscape')
  drawDrawingPage(doc, input, 'front')

  doc.addPage('a3', 'landscape')
  drawDrawingPage(doc, input, 'side')

  doc.addPage('a4', 'portrait')
  drawBomPage(doc, input)

  // Page numbers are added after all pages exist.
  const total = doc.getNumberOfPages()
  for (let page = 1; page <= total; page += 1) {
    doc.setPage(page)
    const footerY = doc.internal.pageSize.getHeight() - 9
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(5.8)
    doc.setTextColor(...MUTED)
    doc.text(`PAGE ${page} / ${total}`, doc.internal.pageSize.getWidth() / 2, footerY, { align: 'center' })
  }

  return doc.output('blob')
}

export function pdfFileName(projectName: string, config: Configuration): string {
  const slug = displayName(projectName)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return `adhavan-${slug || 'shelving'}-${config.width}x${config.height}.pdf`
}
