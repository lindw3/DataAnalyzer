import test from 'node:test'
import assert from 'node:assert/strict'
import { aggregateRows, assessDataQuality, countPlottableRows, filterRows, hasRepeatedBarPositions, inferColumnTypes, rowsFromMatrix, valueFilterKey } from '../src/data.ts'
import { demoDataset } from '../src/demo.ts'

test('årtal identifieras som kategorier endast när både namn och värden passar', () => {
  const data = rowsFromMatrix([
    ['År', 'YEAR', 'Calendar_year', 'Belopp', 'Årlig kostnad', 'Årtal'],
    [2024, '2023', '2022', 2024, 2024, 'okänt'],
    [2025, '2024', '2023', 2025, 2025, '2024'],
  ])
  assert.deepEqual(inferColumnTypes(data), {
    År: 'text', YEAR: 'text', Calendar_year: 'text', Belopp: 'number', 'Årlig kostnad': 'number', Årtal: 'text',
  })
  assert.equal(inferColumnTypes(rowsFromMatrix([['Year'], [123], [124]])).Year, 'number')
})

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

test('exempeldatan har olika stora avdelningar och summerbara timmar för cirkel- och ytdiagram', () => {
  assert.equal(inferColumnTypes(demoDataset).Utbildningstimmar, 'number')
  assert.ok(demoDataset.rows.every((row) => row.Utbildningstimmar >= 0))
  const sizes = aggregateRows(demoDataset.rows, 'Avdelning', 'Utbildningstimmar', '', 'count').map((row) => row.Utbildningstimmar)
  assert.equal(sizes.length, 5)
  assert.equal(new Set(sizes).size, 5)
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

test('sammanfattar per axelvärde utan extra uppdelningsvariabel', () => {
  const rows = [
    { Kön: 'Kvinnor', Värde: 60 },
    { Kön: 'Kvinnor', Värde: 80 },
    { Kön: 'Män', Värde: 50 },
    { Kön: 'Män', Värde: null },
  ]
  assert.deepEqual(aggregateRows(rows, 'Kön', 'Värde', '', 'mean'), [
    { Kön: 'Kvinnor', Värde: 70 },
    { Kön: 'Män', Värde: 50 },
  ])
  assert.deepEqual(aggregateRows(rows, 'Kön', 'Värde', '', 'median'), [
    { Kön: 'Kvinnor', Värde: 70 },
    { Kön: 'Män', Värde: 50 },
  ])
  assert.deepEqual(aggregateRows(rows, 'Kön', 'Värde', '', 'sum'), [
    { Kön: 'Kvinnor', Värde: 140 },
    { Kön: 'Män', Värde: 50 },
  ])
  assert.deepEqual(aggregateRows(rows, 'Kön', 'Värde', '', 'count'), [
    { Kön: 'Kvinnor', Värde: 2 },
    { Kön: 'Män', Värde: 1 },
  ])
})

test('upptäcker bara upprepade plottbara stapelpositioner inom samma grupp', () => {
  const rows = [
    { År: '2024', Kön: 'Kvinnor', Värde: 60 },
    { År: 2024, Kön: 'Män', Värde: 50 },
    { År: '2024', Kön: 'Kvinnor', Värde: null },
    { År: null, Kön: 'Kvinnor', Värde: 30 },
  ]
  assert.equal(hasRepeatedBarPositions(rows, 'År', 'Värde', 'Kön', 'number'), false)
  assert.equal(hasRepeatedBarPositions(rows, 'År', 'Värde', '', 'number'), true)
  const repeated = [...rows, { År: 2024, Kön: 'Kvinnor', Värde: 80 }]
  assert.equal(hasRepeatedBarPositions(repeated, 'År', 'Värde', 'Kön', 'number'), true)
  assert.equal(hasRepeatedBarPositions(filterRows(repeated, { Kön: [valueFilterKey('Män')] }), 'År', 'Värde', 'Kön', 'number'), false)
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

test('datakvalitet räknar saknade värden och extremvärden med interpolerade kvartiler', () => {
  const rows = [1, 2, 3, 4, 5, 6, 7, 30, null, null].map((value) => ({ Mått: value }))
  const [quality] = assessDataQuality(rows, ['Mått'], { Mått: 'number' })
  assert.equal(quality.missingCount, 2)
  assert.equal(quality.totalCount, 10)
  assert.deepEqual(quality.outliers, { count: 1, totalCount: 8, keys: [valueFilterKey(30)] })

  const filtered = filterRows(rows, { Mått: [valueFilterKey(1), valueFilterKey(2), valueFilterKey(3)] })
  const [filteredQuality] = assessDataQuality(filtered, ['Mått'], { Mått: 'number' })
  assert.equal(filteredQuality.totalCount, 3)
  assert.equal(filteredQuality.outliers, null)
})

test('extremvärden räknas per rad, kan finnas på båda sidor och bevarar ursprunglig värdetyp', () => {
  const rows = [-10, '1', 1, 1, 1, 1, 1, 1, 1, '20', '20', null].map((value) => ({ Mått: value }))
  const [quality] = assessDataQuality(rows, ['Mått'], { Mått: 'number' })
  assert.deepEqual(quality.outliers, {
    count: 3,
    totalCount: 11,
    keys: [valueFilterKey(-10), valueFilterKey('20')],
  })
  const excluded = new Set(quality.outliers.keys)
  const kept = [...new Set(rows.map((row) => valueFilterKey(row.Mått)))].filter((key) => !excluded.has(key))
  assert.equal(filterRows(rows, { Mått: kept }).length, 9)
  assert.equal(filterRows(rows, {}).length, 12)
})

test('datakvalitet ignorerar ogiltiga numeriska värden och hittar inga extremvärden i tomma eller lika värden', () => {
  const rows = [{ Mått: 1 }, { Mått: '1' }, { Mått: 1 }, { Mått: 1 }, { Mått: 'fel' }, { Mått: null }, { Mått: ' ' }]
  const [quality] = assessDataQuality(rows, ['Mått'], { Mått: 'number' })
  assert.equal(quality.missingCount, 2)
  assert.equal(quality.outliers, null)
  assert.deepEqual(assessDataQuality([], ['Mått'], { Mått: 'number' })[0], {
    column: 'Mått', missingCount: 0, totalCount: 0, outliers: null,
  })
})

test('värden exakt på IQR-gränsen räknas inte som extremvärden', () => {
  const rows = [0, 0, 0, 0, 2, 2, 2, 5].map((value) => ({ Mått: value }))
  assert.equal(assessDataQuality(rows, ['Mått'], { Mått: 'number' })[0].outliers, null)
  rows[7].Mått = 5.1
  assert.equal(assessDataQuality(rows, ['Mått'], { Mått: 'number' })[0].outliers.count, 1)
})

test('celltabellen bevarar tomma celler och utelämnar tomma rader', () => {
  const data = rowsFromMatrix([['Grupp', 'Värde'], ['A', '5'], ['B', null], [null, null]])
  assert.deepEqual(data.rows, [{ Grupp: 'A', Värde: '5' }, { Grupp: 'B', Värde: null }])
})
