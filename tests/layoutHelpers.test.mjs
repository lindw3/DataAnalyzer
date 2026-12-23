import test from 'node:test'
import assert from 'node:assert/strict'
import { expandTextSelection, groupTexts, snapMovement, ungroupTexts, unionRects } from '../src/layoutHelpers.ts'

test('stödlinjer snäpper både till figurens mitt och andra objekts kanter', () => {
  const rect = { x: 10, y: 10, width: 20, height: 10 }
  const other = { x: 70, y: 55, width: 20, height: 10 }
  const snapped = snapMovement(rect, 39, 34, [other], 200, 100)
  assert.equal(snapped.dx, 40)
  assert.equal(snapped.dy, 35)
  assert.deepEqual(snapped.guides, [{ axis: 'x', position: 70 }, { axis: 'y', position: 50 }])
  assert.deepEqual(snapMovement(rect, 13, 17, [], 100, 100), { dx: 13, dy: 17, guides: [] })
})

test('grupper kan slås ihop och upplösas utan att påverka andra grupper', () => {
  const groups = [['title', 'subtitle'], ['box:1', 'box:2'], ['box:3', 'box:4']]
  assert.deepEqual(expandTextSelection(['title'], groups), ['title', 'subtitle'])
  const merged = groupTexts(['title', 'box:1'], groups)
  assert.deepEqual(merged, [['box:3', 'box:4'], ['title', 'box:1', 'subtitle', 'box:2']])
  assert.deepEqual(ungroupTexts(['box:1'], merged), [['box:3', 'box:4']])
})

test('gruppering och uppdelning omfattar bilder tillsammans med text', () => {
  const grouped = groupTexts(['title', 'image:1'], [['box:1', 'box:2']])
  assert.deepEqual(expandTextSelection(['image:1'], grouped), ['image:1', 'title'])
  assert.deepEqual(ungroupTexts(['image:1'], grouped), [['box:1', 'box:2']])
})

test('objektens gemensamma ytterkant används vid gruppcentrering', () => {
  assert.deepEqual(unionRects([{ x: 20, y: 10, width: 50, height: 10 }, { x: 30, y: 30, width: 10, height: 20 }]), { x: 20, y: 10, width: 50, height: 40 })
  assert.equal(unionRects([]), null)
})
