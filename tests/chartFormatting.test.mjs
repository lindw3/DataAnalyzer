import test from 'node:test'
import assert from 'node:assert/strict'
import { canvasToPaper, formatValueLabel, histogramLabelTemplate, moveTitlePosition, paperToCanvas, parseAxisLimits, parseAxisTicks, resolveLabelOptions, resolveLineMarkers, resolveSeriesColor } from '../src/chartFormatting.ts'

test('rubrikpositioner bevaras vid flytt och olika diagramstorlekar', () => {
  const preview = { width: 761, height: 410, plotLeft: 58, plotTop: 66, plotWidth: 675, plotHeight: 248 }
  const exported = { width: 1400, height: 900, plotLeft: 58, plotTop: 66, plotWidth: 1314, plotHeight: 738 }
  const position = { x: 0.3, y: 0.2 }
  for (const bounds of [preview, exported]) {
    const restored = paperToCanvas(canvasToPaper(position, bounds), bounds)
    assert.ok(Math.abs(restored.x - position.x) < 1e-10)
    assert.ok(Math.abs(restored.y - position.y) < 1e-10)
  }
})

test('centrerad rubrik förblir centrerad vid lodrät flytt men inte vid vågrät flytt', () => {
  const position = { x: 0.5, y: 0.1 }
  const bounds = { width: 500, height: 400 }
  assert.deepEqual(moveTitlePosition(position, true, 100, 0, 40, bounds), {
    centered: true, position: { x: 0.5, y: 0.2 },
  })
  assert.deepEqual(moveTitlePosition(position, true, 100, 50, 0, bounds), {
    centered: false, position: { x: 0.5, y: 0.1 },
  })
  assert.deepEqual(moveTitlePosition(position, false, 100, 50, 0, bounds), {
    centered: false, position: { x: 0.6, y: 0.1 },
  })
})

test('värdeetiketter visar tal och båda typerna av procent med valda decimaler', () => {
  assert.equal(formatValueLabel(12.345, 'number', 2), '12,35')
  assert.equal(formatValueLabel(25, 'percent', 1), '25,0 %')
  assert.equal(formatValueLabel(0.25, 'fraction', 0), '25 %')
  assert.equal(histogramLabelTemplate('percent', 1), '%{y:.1f} %')
  assert.equal(histogramLabelTemplate('fraction', 2), '%{y:.2%}')
  assert.equal(histogramLabelTemplate('number', 1, 'x'), '%{x:.1f}')
  assert.equal(histogramLabelTemplate('fraction', 2, 'x'), '%{x:.2%}')
})

test('axelgränser tillåter automatiska och decimala värden men avvisar ogiltiga intervall', () => {
  assert.deepEqual(parseAxisLimits('', ''), { limits: [null, null] })
  assert.deepEqual(parseAxisLimits('0', '100'), { limits: [0, 100] })
  assert.deepEqual(parseAxisLimits('60,5', ''), { limits: [60.5, null] })
  assert.ok(parseAxisLimits('100', '60').error)
  assert.ok(parseAxisLimits('fel', '100').error)
})

test('axelvärden och valfria etiketter tillåter decimalcomma och validerar ordning och antal', () => {
  assert.deepEqual(parseAxisTicks('', ''), { ticks: null })
  assert.deepEqual(parseAxisTicks('0; 0,2; 0,4; 1', ''), {
    ticks: { values: [0, 0.2, 0.4, 1], labels: null },
  })
  assert.deepEqual(parseAxisTicks('0; 0,5; 1', 'Låg; Mitten; Hög'), {
    ticks: { values: [0, 0.5, 1], labels: ['Låg', 'Mitten', 'Hög'] },
  })
  assert.ok(parseAxisTicks('0; 1; 0,5', '').error)
  assert.ok(parseAxisTicks('0; fel', '').error)
  assert.ok(parseAxisTicks('0; 1', 'Noll').error)
})

test('automatisk markörvisning döljer punkter vid fler än tio linjer och manuella val styr alltid', () => {
  assert.equal(resolveLineMarkers('automatic', 10), true)
  assert.equal(resolveLineMarkers('automatic', 11), false)
  assert.equal(resolveLineMarkers('show', 20), true)
  assert.equal(resolveLineMarkers('hide', 1), false)
})

test('gruppfärg åsidosätter gemensam färg men arv fungerar när gruppfärg saknas', () => {
  assert.equal(resolveSeriesColor('#ffff00', '#888888', '#176b68'), '#ffff00')
  assert.equal(resolveSeriesColor(undefined, '#888888', '#176b68'), '#888888')
  assert.equal(resolveSeriesColor(undefined, null, '#176b68'), '#176b68')
})

test('gruppens etikettinställningar åsidosätter globala standardvärden', () => {
  const group = { showLabels: false, labelFormat: 'number', decimals: 0, color: '#123456' }
  const shared = { showLabels: true, labelFormat: 'percent', decimals: 3 }
  assert.deepEqual(resolveLabelOptions(group, false, shared), { showLabels: false, labelFormat: 'number', decimals: 0 })
  assert.deepEqual(resolveLabelOptions({ showLabels: true }, false, shared), { showLabels: true, labelFormat: 'percent', decimals: 3 })
  assert.deepEqual(resolveLabelOptions(group, false), { showLabels: false, labelFormat: 'number', decimals: 0 })
  assert.deepEqual(resolveLabelOptions(undefined, true), { showLabels: true, labelFormat: 'number', decimals: 1 })
  assert.equal(group.color, '#123456')
})
