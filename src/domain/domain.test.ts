import { describe, expect, it } from 'vitest'
import {
  DEFAULT_CONFIG,
  formatEUR,
  parseConfiguration,
  sectionClearWidth,
  validateConfiguration,
} from './config'
import { buildBom, buildParts } from './parts'
import { calculatePrice } from './pricing'
import { buildDrawingGeometry } from './drawing'
import { buildDxf } from './dxf'
import { decodeShare, encodeShare, parseShareRoute } from './share'

describe('configuration validation', () => {
  it('accepts the default 1200 mm / 3 section configuration', () => {
    expect(validateConfiguration(DEFAULT_CONFIG)).toBeNull()
    expect(sectionClearWidth(DEFAULT_CONFIG)).toBe(376)
  })

  it('rejects a bay narrower than 120 mm', () => {
    const config = { ...DEFAULT_CONFIG, width: 600, sections: 5, materialThickness: 25 as const }
    expect(validateConfiguration(config)).toMatch(/120 mm of clear width/)
  })

  it('rejects out-of-range dimensions and fractional counts', () => {
    expect(validateConfiguration({ ...DEFAULT_CONFIG, width: 500 })).toMatch(/Width must be/)
    expect(validateConfiguration({ ...DEFAULT_CONFIG, sections: 2.5 })).toMatch(/whole number/)
  })

  it('strictly parses shared values', () => {
    expect(parseConfiguration(DEFAULT_CONFIG)).toEqual(DEFAULT_CONFIG)
    expect(parseConfiguration({ ...DEFAULT_CONFIG, material: 'plastic' })).toBeNull()
    expect(parseConfiguration({ ...DEFAULT_CONFIG, width: '1200' })).toBeNull()
    expect(parseConfiguration(null)).toBeNull()
  })
})

describe('parts and production data', () => {
  it('builds two sides, two dividers, eighteen shelves, a back and four legs', () => {
    const parts = buildParts(DEFAULT_CONFIG)
    const count = (type: string) => parts.filter((part) => part.type === type).length
    expect(count('side')).toBe(2)
    expect(count('divider')).toBe(2)
    expect(count('shelf')).toBe(18)
    expect(count('back')).toBe(1)
    expect(count('leg')).toBe(4)
    expect(parts.filter((part) => part.type === 'leg')).toHaveLength(4)
    expect(buildBom(parts).reduce((total, row) => total + row.quantity, 0)).toBe(27)
  })

  it('places the first divider exactly between the first two bays', () => {
    const parts = buildParts(DEFAULT_CONFIG)
    const divider = parts.find((part) => part.id === 'divider-1')
    const clear = sectionClearWidth(DEFAULT_CONFIG)
    const bayOneEnd = -DEFAULT_CONFIG.width / 2 + DEFAULT_CONFIG.materialThickness + clear
    expect(divider?.x).toBeCloseTo(bayOneEnd + DEFAULT_CONFIG.materialThickness / 2, 5)
  })

  it('drops the back panel and legs when switched off', () => {
    const parts = buildParts({ ...DEFAULT_CONFIG, backPanel: false, legs: 'none' })
    expect(parts.some((part) => part.type === 'back')).toBe(false)
    expect(parts.some((part) => part.type === 'leg')).toBe(false)
  })
})

describe('pricing', () => {
  it('matches the reference default estimate of €2,013', () => {
    const price = calculatePrice(DEFAULT_CONFIG, buildParts(DEFAULT_CONFIG))
    expect(formatEUR(price.total)).toBe('€2,013')
    expect(price.hardware).toBe(68)
    expect(price.materials + price.hardware).toBe(price.total)
  })

  it('uses the lower hardware rate without legs', () => {
    const config = { ...DEFAULT_CONFIG, legs: 'none' as const }
    expect(calculatePrice(config, buildParts(config)).hardware).toBe(24)
  })
})

describe('drawings', () => {
  it('keeps the side elevation in proportion to its depth', () => {
    const parts = buildParts(DEFAULT_CONFIG)
    const front = buildDrawingGeometry('front', DEFAULT_CONFIG, parts)
    const side = buildDrawingGeometry('side', DEFAULT_CONFIG, parts)
    expect(front.bounds.maxX - front.bounds.minX).toBeGreaterThan(DEFAULT_CONFIG.width)
    expect(side.bounds.maxX - side.bounds.minX).toBeLessThan(DEFAULT_CONFIG.width)
  })

  it('writes a millimetre DXF with both elevations and named layers', () => {
    const dxf = buildDxf(DEFAULT_CONFIG, buildParts(DEFAULT_CONFIG))
    expect(dxf).toContain('$INSUNITS')
    expect(dxf).toContain('FRONT ELEVATION')
    expect(dxf).toContain('SIDE ELEVATION')
    for (const layer of ['OUTLINE', 'PANELS', 'SHELVES', 'DIMENSIONS', 'TEXT']) {
      expect(dxf).toContain(layer)
    }
    expect(dxf.trimEnd().endsWith('EOF')).toBe(true)
  })
})

describe('share links', () => {
  it('round-trips a project and rejects tampered data', () => {
    const payload = { name: '  Living   Room  ', config: DEFAULT_CONFIG }
    const encoded = encodeShare(payload)
    expect(decodeShare(encoded)).toEqual({ name: 'Living Room', config: DEFAULT_CONFIG })
    expect(decodeShare('not-a-project')).toBeNull()
  })

  it('reads the project route below the GitHub Pages base path', () => {
    const encoded = encodeShare({ name: 'Study', config: DEFAULT_CONFIG })
    const route = parseShareRoute(
      '/AD-Cupboard-ECom/project/AD-ABC123',
      `?c=${encoded}`,
      '/AD-Cupboard-ECom/',
    )
    expect(route?.id).toBe('AD-ABC123')
    expect(route?.payload?.name).toBe('Study')
    expect(parseShareRoute('/AD-Cupboard-ECom/', '', '/AD-Cupboard-ECom/')).toBeNull()
  })
})
