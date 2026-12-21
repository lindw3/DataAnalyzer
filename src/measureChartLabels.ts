import { dodgeLabels, preferOuterLineLabels, type LabelCandidate, type LineLabelCandidate, type Point, type Rectangle } from './chartLabels'

export type PlacedLabel = { text: string; x: number; y: number }

export function measureChartLabels(graph: HTMLElement, fontFamily: string): PlacedLabel[] {
  const plot = graph.querySelector('.nsewdrag')
  if (!plot) return []
  const bounds = plot.getBoundingClientRect()
  if (!bounds.width || !bounds.height) return []
  const localRect = (rect: DOMRect): Rectangle => ({
    x: rect.left - bounds.left, y: rect.top - bounds.top, width: rect.width, height: rect.height,
  })
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Värdeetiketterna kunde inte placeras.')
  context.font = `12px "${fontFamily}"`
  const labels: LabelCandidate[] = []
  const addLabel = (text: SVGTextElement): LabelCandidate | null => {
    const value = text.textContent ?? ''
    if (!value) return null
    const rect = localRect(text.getBoundingClientRect())
    if (rect.x + rect.width < -16 || rect.x > bounds.width + 16 || rect.y + rect.height < -16 || rect.y > bounds.height + 16) return null
    const width = context.measureText(value).width + 4
    return { text: value, x: rect.x + rect.width / 2 - width / 2, y: rect.y + rect.height / 2 - 7, width, height: 14 }
  }
  graph.querySelectorAll<SVGTextElement>('.barlayer .point text').forEach((text) => {
    const label = addLabel(text)
    if (label) labels.push(label)
  })
  const lineTraces = Array.from(graph.querySelectorAll('.scatterlayer .trace')).filter((trace) => trace.querySelector('path.js-line'))
  const linePoints: Point[][] = lineTraces.map((trace) => Array.from(trace.querySelectorAll<SVGGraphicsElement>('.points path.point'), (point) => {
    const rect = localRect(point.getBoundingClientRect())
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
  }))
  const lineLabels: LineLabelCandidate[] = []
  graph.querySelectorAll('.scatterlayer .trace').forEach((trace) => {
    const series = lineTraces.indexOf(trace)
    trace.querySelectorAll<SVGTextElement>('.textpoint text').forEach((text, index) => {
      const label = addLabel(text)
      if (!label) return
      const point = linePoints[series]?.[index]
      if (point && Math.abs(point.x - (label.x + label.width / 2)) <= 2 && Math.abs(point.y - (label.y + label.height / 2) - 13) <= 3) {
        lineLabels.push({ ...label, point, series })
      } else labels.push(label)
    })
  })
  labels.push(...preferOuterLineLabels(lineLabels, linePoints))
  if (!labels.length) return []
  const obstacles: Rectangle[] = []
  graph.querySelectorAll<SVGGraphicsElement>('.barlayer .point path, .scatterlayer .points path.point').forEach((path) => {
    const rect = localRect(path.getBoundingClientRect())
    const x = Math.max(0, rect.x)
    const y = Math.max(0, rect.y)
    const width = Math.min(bounds.width, rect.x + rect.width) - x
    const height = Math.min(bounds.height, rect.y + rect.height) - y
    if (width > 0 && height > 0) obstacles.push({ x, y, width, height })
  })
  graph.querySelectorAll<SVGPathElement>('.scatterlayer path.js-line').forEach((path) => {
    const matrix = path.getScreenCTM()
    if (!matrix) return
    const length = path.getTotalLength()
    const steps = Math.min(3000, Math.max(1, Math.ceil(length / 6)))
    for (let index = 0; index <= steps; index++) {
      const point = path.getPointAtLength(length * index / steps).matrixTransform(matrix)
      const x = point.x - bounds.left
      const y = point.y - bounds.top
      if (x >= -4 && x <= bounds.width + 4 && y >= -4 && y <= bounds.height + 4) {
        obstacles.push({ x: x - 4, y: y - 4, width: 8, height: 8 })
      }
    }
  })
  return dodgeLabels(labels, obstacles, { x: 0, y: 0, width: bounds.width, height: bounds.height })
    .map((label) => ({
      text: label.text,
      x: (label.x + label.width / 2) / bounds.width,
      y: 1 - (label.y + label.height / 2) / bounds.height,
    }))
}
