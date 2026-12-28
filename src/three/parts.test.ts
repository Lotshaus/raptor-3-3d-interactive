import { expect, test } from 'vitest'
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
