import test from 'node:test'
import assert from 'node:assert/strict'
import { aggregateRows, rowsFromMatrix } from '../src/data.ts'
import { demoDataset } from '../src/demo.ts'

test('exempeldatan innehåller 100 individer och går att gruppera', () => {
  assert.equal(demoDataset.rows.length, 100)
  assert.equal(new Set(demoDataset.rows.map((row) => row.Person)).size, 100)
  const grouped = aggregateRows(demoDataset.rows, 'År', 'Nöjdhet', 'Kön', 'count')
  assert.equal(grouped.length, 10)
  assert.ok(grouped.every((row) => row.Nöjdhet === 10))
})

test('saknade värden räknas inte som noll i sammanställningar', () => {
  const data = rowsFromMatrix([['År', 'Värde'], ['2024', '10'], ['2024', null], ['2024', '20']])
  assert.equal(aggregateRows(data.rows, 'År', 'Värde', '', 'mean')[0].Värde, 15)
  assert.equal(aggregateRows(data.rows, 'År', 'Värde', '', 'median')[0].Värde, 15)
  assert.equal(aggregateRows(data.rows, 'År', 'Värde', '', 'count')[0].Värde, 2)
})

test('celltabellen bevarar tomma celler och utelämnar tomma rader', () => {
  const data = rowsFromMatrix([['Grupp', 'Värde'], ['A', '5'], ['B', null], [null, null]])
  assert.deepEqual(data.rows, [{ Grupp: 'A', Värde: '5' }, { Grupp: 'B', Värde: null }])
})
