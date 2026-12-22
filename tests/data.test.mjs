import test from 'node:test'
import assert from 'node:assert/strict'
import { aggregateRows, countPlottableRows, filterRows, inferColumnTypes, rowsFromMatrix, valueFilterKey } from '../src/data.ts'
import { demoDataset } from '../src/demo.ts'

test('exempeldatan innehåller 100 personer över fem år och går att gruppera', () => {
  assert.equal(demoDataset.rows.length, 500)
  assert.equal(new Set(demoDataset.rows.map((row) => row.Person)).size, 100)
  assert.ok(demoDataset.rows.every((row) => demoDataset.rows.filter((item) => item.Person === row.Person).length === 5))
  assert.equal(new Set(demoDataset.rows.map((row) => row.År)).size, 5)
  assert.equal(inferColumnTypes(demoDataset).Stress, 'number')
  const grouped = aggregateRows(demoDataset.rows, 'År', 'Arbetstrivsel', 'Kön', 'count')
  assert.equal(grouped.length, 10)
  assert.ok(grouped.every((row) => row.Arbetstrivsel === 50))
})

test('stressvärden ligger mellan 0 och 100 och har en måttlig negativ korrelation med arbetstrivsel', () => {
  const stress = demoDataset.rows.map((row) => row.Stress)
  const satisfaction = demoDataset.rows.map((row) => row.Arbetstrivsel)
  assert.equal(Math.min(...stress), 0)
  assert.equal(Math.max(...stress), 100)

  const mean = (values) => values.reduce((total, value) => total + value, 0) / values.length
  const stressMean = mean(stress)
  const satisfactionMean = mean(satisfaction)
  const covariance = mean(stress.map((value, index) => (value - stressMean) * (satisfaction[index] - satisfactionMean)))
  const stressDeviation = Math.sqrt(mean(stress.map((value) => (value - stressMean) ** 2)))
  const satisfactionDeviation = Math.sqrt(mean(satisfaction.map((value) => (value - satisfactionMean) ** 2)))
  const correlation = covariance / (stressDeviation * satisfactionDeviation)

  assert.ok(correlation < -0.3 && correlation > -0.8, `unexpected correlation: ${correlation}`)
})

test('saknade värden räknas inte som noll i sammanställningar', () => {
  const data = rowsFromMatrix([['År', 'Värde'], ['2024', '10'], ['2024', null], ['2024', '20']])
  assert.equal(aggregateRows(data.rows, 'År', 'Värde', '', 'mean')[0].Värde, 15)
  assert.equal(aggregateRows(data.rows, 'År', 'Värde', '', 'median')[0].Värde, 15)
  assert.equal(aggregateRows(data.rows, 'År', 'Värde', '', 'count')[0].Värde, 2)
})

test('räknar endast plottbara värden och kräver x-värde när det behövs', () => {
  const data = rowsFromMatrix([
    ['År', 'Värde'],
    ['2024', '10'],
    ['2024', null],
    [null, '20'],
    ['2025', 'ogiltigt'],
  ])
  assert.equal(countPlottableRows(data.rows, 'Värde', 'År'), 1)
  assert.equal(countPlottableRows(data.rows, 'Värde'), 2)
})

test('kolumnfilter kombineras och skiljer saknade värden från text', () => {
  const data = rowsFromMatrix([
    ['Land', 'År'],
    ['Sverige', '2024'],
    ['Norge', '2024'],
    ['Saknas', null],
    [null, '2024'],
  ])
  const filtered = filterRows(data.rows, {
    Land: [valueFilterKey('Sverige'), valueFilterKey(null)],
    År: [valueFilterKey('2024')],
  })

  assert.deepEqual(filtered, [
    { Land: 'Sverige', År: '2024' },
    { Land: null, År: '2024' },
  ])
})

test('celltabellen bevarar tomma celler och utelämnar tomma rader', () => {
  const data = rowsFromMatrix([['Grupp', 'Värde'], ['A', '5'], ['B', null], [null, null]])
  assert.deepEqual(data.rows, [{ Grupp: 'A', Värde: '5' }, { Grupp: 'B', Värde: null }])
})
