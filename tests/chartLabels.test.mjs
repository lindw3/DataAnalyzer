import test from 'node:test'
import assert from 'node:assert/strict'
import { dodgeLabels, preferOuterLineLabels } from '../src/chartLabels.ts'

const overlap = (a, b) => a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y

test('värdeetiketter flyttas inom diagrammet så att de undviker varandra och staplar', () => {
  const bar = { x: 30, y: 30, width: 30, height: 60 }
  const labels = [
    { text: '12', x: 35, y: 35, width: 20, height: 12 },
    { text: '13', x: 35, y: 35, width: 20, height: 12 },
  ]
  const placed = dodgeLabels(labels, [bar], { x: 0, y: 0, width: 120, height: 100 })
  assert.equal(placed.length, 2)
  assert.ok(!overlap(placed[0], placed[1]))
  for (const label of placed) {
    assert.ok(!overlap(label, bar))
    assert.ok(label.x >= 0 && label.y >= 0 && label.x + label.width <= 120 && label.y + label.height <= 100)
  }
})

test('alla värdeetiketter behålls även när det saknas utrymme', () => {
  const label = { text: '1', x: 0, y: 0, width: 30, height: 20 }
  const placed = dodgeLabels([label, label], [{ x: 0, y: 0, width: 30, height: 20 }], { x: 0, y: 0, width: 30, height: 20 })
  assert.equal(placed.length, 2)
  assert.ok(overlap(placed[0], placed[1]))
})

test('letar efter ledigt utrymme även längre från värdet', () => {
  const bar = { x: 0, y: 0, width: 250, height: 40 }
  const [placed] = dodgeLabels([{ text: '1', x: 10, y: 10, width: 20, height: 12 }], [bar], { x: 0, y: 0, width: 400, height: 40 })
  assert.ok(!overlap(placed, bar))
})

test('etiketter för närliggande linjer placeras utåt även när linjerna korsas', () => {
  const lines = [
    [{ x: 20, y: 80 }, { x: 80, y: 30 }],
    [{ x: 20, y: 50 }, { x: 80, y: 60 }],
  ]
  const label = (series, point) => ({ series, point, text: '1', x: point.x - 10, y: point.y - 20, width: 20, height: 14 })
  const labels = lines.flatMap((points, series) => points.map((point) => label(series, point)))
  const placed = preferOuterLineLabels(labels, lines)
  assert.equal(placed[0].y, 88)
  assert.equal(placed[1].y, labels[1].y)
  assert.equal(placed[2].y, labels[2].y)
  assert.equal(placed[3].y, 68)
})

test('regeln ändrar inte etiketter för avlägsna, sammanfallande eller fler än två linjer', () => {
  const point = { x: 20, y: 80 }
  const label = { series: 0, point, text: '1', x: 10, y: 60, width: 20, height: 14 }
  for (const lines of [
    [[point], [{ x: 20, y: 0 }]],
    [[point], [{ x: 20, y: 80 }]],
    [[point], [{ x: 30, y: 50 }]],
    [[point], [{ x: 20, y: 50 }], [{ x: 20, y: 40 }]],
  ]) assert.deepEqual(preferOuterLineLabels([label], lines), [label])
})

test('kollisionshanteringen kan flytta en nedåtriktad etikett när utrymmet inte räcker', () => {
  const point = { x: 50, y: 95 }
  const label = { series: 0, point, text: '1', x: 40, y: 75, width: 20, height: 14 }
  const [preferred] = preferOuterLineLabels([label], [[point], [{ x: 50, y: 70 }]])
  const [placed] = dodgeLabels([preferred], [{ x: 46, y: 91, width: 8, height: 8 }], { x: 0, y: 0, width: 100, height: 100 })
  assert.ok(placed.y + placed.height <= 100)
  assert.ok(!overlap(placed, { x: 46, y: 91, width: 8, height: 8 }))
})
