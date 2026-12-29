import test from 'node:test'
import assert from 'node:assert/strict'
import { placePopup } from '../src/layoutHelpers.ts'

const size = { width: 230, height: 400 }
const viewport = { width: 1200, height: 700 }
const click = (x, y) => placePopup({ x, top: y, bottom: y }, size, viewport)

test('popupen ryms i fönstret även vid klick nära kanterna', () => {
  assert.deepEqual(click(100, 100), { left: 112, top: 112 })
  assert.deepEqual(click(1150, 650), { left: 908, top: 238 })
  assert.deepEqual(click(600, 350), { left: 612, top: 292 })
  assert.deepEqual(placePopup({ x: 5, top: 5, bottom: 5 }, { width: 230, height: 684 }, viewport), { left: 17, top: 8 })
})
