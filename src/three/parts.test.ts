import { expect, test } from 'vitest'
import { bladeRow } from './geometry'
import { EXIT_Y, innerR, outerR } from './layout'
import { buildPart } from './parts'

test('built parts carry finite shader data and stay inside the engine envelope', () => {
  for (const id of ['nozzle', 'cooling', 'fuelPump'] as const)
    for (const { geometry } of buildPart(id)) {
      expect(geometry.index!.count).toBeGreaterThan(0)
      for (const name of ['position', 'normal', 'aData'])
        expect((geometry.getAttribute(name).array as Float32Array).every(Number.isFinite)).toBe(true)
      geometry.computeBoundingBox()
      expect(geometry.boundingBox!.min.y).toBeGreaterThan(EXIT_Y - 0.01)
      expect(geometry.boundingBox!.max.y).toBeLessThan(1.6)
    }
}, 30_000)

test('the wall never gets thinner than its cooling channels', () => {
  for (let y = EXIT_Y + 0.3; y < 0.44; y += 0.01) expect(outerR(y) - innerR(y)).toBeGreaterThan(0.028)
})

test('a blade is a closed solid with the requested thickness', () => {
  // Flat plate 1 x 1 at radius 1..2, half thickness 0.1: the volume shows both winding and thickness
  const g = bladeRow(1, (s) => 1 + s, () => 0, () => 1, () => 0, () => 0.1, 0.01)
  const p = g.getAttribute('position')
  const v = (i: number) => [p.getX(i), p.getY(i), p.getZ(i)]
  let volume = 0
  for (let i = 0; i < g.index!.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => v(g.index!.getX(i + k)))
    volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6
  }
  expect(volume).toBeGreaterThan(0.195)
  expect(volume).toBeLessThan(0.2)
})
