import test from 'node:test'
import assert from 'node:assert/strict'
import { createLayoutTemplate, parseLayoutTemplate } from '../src/layoutTemplate.ts'

const layout = () => ({
  swapAxes: true,
  titleColor: '#112233', titleSize: 20, titleBold: true, titleItalic: false, titlePosition: { x: 0.5, y: 0.1 }, titleCentered: true,
  subtitleColor: '#445566', subtitleSize: 12, subtitleBold: false, subtitleItalic: true, subtitlePosition: null, subtitleCentered: false,
  valueLabelColor: '#778899', axisTitleColor: '#123456', axisTickColor: '#654321',
  labelOptions: { showLabels: true, labelFormat: 'percent', decimals: 2 },
  paletteName: 'ocean', uniformSeriesColor: '#176b68', showLegend: false,
  legendPosition: { x: 0.6, y: 0.05 }, xTitlePosition: null, yTitlePosition: { x: 0.02, y: 0.4 },
  exportFormat: 'custom', customExportWidth: 1600, customExportHeight: 900,
  fontFamily: 'Arial', lineDash: 'dash', lineMarkerMode: 'automatic', showRegression: true, lineWidth: 2.5, barThickness: 7,
  backgroundColor: '#ffffff',
  images: [{ id: '1', name: 'logo.png', source: 'data:image/png;base64,YQ==', original: 'data:image/png;base64,YQ==', width: 10, height: 20, crop: { left: 0, right: 0, top: 0, bottom: 0 }, x: 20, y: 80, size: 15 }],
  textBoxes: [{ id: '2', text: 'Källa', color: '#123456', x: 30, y: 40, size: 16 }],
  textGroups: [['title', 'image:1', 'box:2']],
  snapEnabled: true,
})

test('äldre mallar utan centreringsinställningar behåller sina positioner', () => {
  const template = createLayoutTemplate(layout())
  template.layout.titlePosition.x = 0.2
  delete template.layout.titleCentered
  delete template.layout.subtitleCentered
  delete template.layout.uniformSeriesColor
  delete template.layout.showLegend
  delete template.layout.legendPosition
  delete template.layout.xTitlePosition
  delete template.layout.yTitlePosition
  delete template.layout.exportFormat
  delete template.layout.customExportWidth
  delete template.layout.customExportHeight
  delete template.layout.lineMarkerMode
  delete template.layout.showRegression
  const restored = parseLayoutTemplate(JSON.stringify(template))
  assert.equal(restored.titleCentered, false)
  assert.equal(restored.subtitleCentered, false)
  assert.equal(restored.uniformSeriesColor, null)
  assert.equal(restored.showLegend, true)
  assert.equal(restored.legendPosition, null)
  assert.equal(restored.exportFormat, 'powerpoint')
  assert.equal(restored.customExportWidth, 1600)
  assert.equal(restored.customExportHeight, 900)
  assert.equal(restored.lineMarkerMode, 'automatic')
  assert.equal(restored.showRegression, false)
  assert.equal(restored.titlePosition.x, 0.2)
})

test('layoutmall bevarar layout och objekt men inte data eller figurens texter', () => {
  const source = { ...layout(), dataset: { rows: ['hemligt'] }, title: 'Datarubrik', xColumn: 'Känslig kolumn' }
  source.images[0].extra = 'ska inte sparas'
  const template = createLayoutTemplate(source)
  const json = JSON.stringify(template)
  assert.deepEqual(parseLayoutTemplate(json), layout())
  assert.doesNotMatch(json, /hemligt|Datarubrik|Känslig kolumn|ska inte sparas/)
})

test('felaktiga mallar och okända versioner avvisas innan layouten tillämpas', () => {
  assert.throws(() => parseLayoutTemplate('{'), /giltig layoutmall/)
  assert.throws(() => parseLayoutTemplate(JSON.stringify({ format: 'dataanalyzer-layout', version: 2 })), /version stöds inte/)
  const invalidImage = createLayoutTemplate(layout())
  invalidImage.layout.images[0].source = 'https://example.com/image.png'
  assert.throws(() => parseLayoutTemplate(JSON.stringify(invalidImage)), /ogiltiga inställningar/)
  const invalidGroup = createLayoutTemplate(layout())
  invalidGroup.layout.textGroups = [['title', 'box:saknas']]
  assert.throws(() => parseLayoutTemplate(JSON.stringify(invalidGroup)), /ogiltiga inställningar/)
  const invalidLabel = createLayoutTemplate(layout())
  invalidLabel.layout.labelOptions.decimals = 20
  assert.throws(() => parseLayoutTemplate(JSON.stringify(invalidLabel)), /ogiltiga inställningar/)
  const invalidCenter = createLayoutTemplate(layout())
  invalidCenter.layout.titlePosition.x = 0.2
  assert.throws(() => parseLayoutTemplate(JSON.stringify(invalidCenter)), /ogiltiga inställningar/)
})
