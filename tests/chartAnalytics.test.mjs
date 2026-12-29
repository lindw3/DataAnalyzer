import test from 'node:test'
import assert from 'node:assert/strict'
import { categoryCounts, regressionLine, shouldShowAutomaticLabels, validateStack } from '../src/chartAnalytics.ts'

test('cirkeldiagram räknar rader per ifylld kategori', () => {
  assert.deepEqual(categoryCounts([{ land: 'Sverige' }, { land: 'Norge' }, { land: 'Sverige' }, { land: null }], 'land'), {
    labels: ['Sverige', 'Norge'], values: [2, 1],
  })
})

test('stapling kräver fullständiga, icke-negativa och entydiga gruppvärden', () => {
  const rows = [
    { år: '2020', land: 'A', värde: 1 }, { år: '2020', land: 'B', värde: 2 },
    { år: '2021', land: 'A', värde: 3 }, { år: '2021', land: 'B', värde: 4 },
  ]
  const check = (items) => validateStack(items, 'år', 'värde', 'land')
  assert.equal(check(rows), '')
  assert.match(check(rows.slice(0, 3)), /kräver ett värde/)
  assert.match(check([...rows, rows[0]]), /Flera värden/)
  assert.match(check([{ ...rows[0], värde: -1 }, ...rows.slice(1)]), /noll eller större/)
})

test('regressionslinjen beräknas på giltiga par och saknas utan variation', () => {
  assert.deepEqual(regressionLine([{ x: 1, y: 3 }, { x: 2, y: 5 }, { x: null, y: 9 }], 'x', 'y'), { x: [1, 2], y: [3, 5] })
  assert.equal(regressionLine([{ x: 1, y: 3 }, { x: 1, y: 4 }], 'x', 'y'), null)
})

test('automatiska etiketter undviker täta figurer', () => {
  assert.equal(shouldShowAutomaticLabels('line', 2, 10), true)
  assert.equal(shouldShowAutomaticLabels('line', 11, 11), false)
  assert.equal(shouldShowAutomaticLabels('scatter', 1, 500), false)
  assert.equal(shouldShowAutomaticLabels('histogram', 1, 100), false)
})
