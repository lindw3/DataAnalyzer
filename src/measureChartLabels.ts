import { dodgeLabels, preferOuterLineLabels, type LabelCandidate, type LineLabelCandidate, type Point, type Rectangle } from './chartLabels'

export type PlacedLabel = { key: string; name: string; text: string; x: number; y: number; background?: string }

type PlotlyElement = Element & {
  __data__?: Array<{ trace?: { name?: string; x?: ArrayLike<unknown>; y?: ArrayLike<unknown> } }> & { i?: number; p?: unknown; label?: unknown }
}

const describeLabel = (text: SVGTextElement) => {
  const trace = (text.closest('.trace') as PlotlyElement | null)?.__data__?.[0]?.trace
  const point = (text.closest('.point, .textpoint, .slice') as PlotlyElement | null)?.__data__
  const series = trace?.name ?? ''
  const index = point?.i
  const position = typeof index === 'number' && trace?.x && trace.y
    ? [trace.x[index], trace.y[index]]
    : [point?.label ?? point?.p ?? text.textContent]
  return { name: series, key: [series, ...position].map(String).join('|') }
}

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
  const labels: Array<LabelCandidate & ReturnType<typeof describeLabel>> = []
  const addLabel = (text: SVGTextElement) => {
    const value = text.textContent ?? ''
    if (!value) return null
    const rect = localRect(text.getBoundingClientRect())
    if (rect.x + rect.width < -16 || rect.x > bounds.width + 16 || rect.y + rect.height < -16 || rect.y > bounds.height + 16) return null
    const width = context.measureText(value).width + 4
    return { ...describeLabel(text), text: value, x: rect.x + rect.width / 2 - width / 2, y: rect.y + rect.height / 2 - 7, width, height: 14 }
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
  const lineLabels: Array<LineLabelCandidate & ReturnType<typeof describeLabel>> = []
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
  const toPaper = (label: LabelCandidate & { key?: string; series?: string | number }) => ({
    x: (label.x + label.width / 2) / bounds.width,
    y: 1 - (label.y + label.height / 2) / bounds.height,
  })
  // Cirkeldiagrammets andelar behåller Plotlys placering och får sektorns färg som bakgrund.
  const sliceLabels = Array.from(graph.querySelectorAll<SVGTextElement>('.pielayer .slicetext text'), (text) => {
    const label = addLabel(text)
    if (!label) return null
    const surface = text.closest('.slice')?.querySelector('path.surface')
    const background = surface ? getComputedStyle(surface).fill : '#ffffff'
    return { ...describeLabel(text), text: label.text, background, ...toPaper(label) }
  }).filter((label) => label !== null)
  if (!labels.length) return sliceLabels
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
  return [...dodgeLabels(labels, obstacles, { x: 0, y: 0, width: bounds.width, height: bounds.height })
    .map((label) => ({ key: label.key, name: label.name, text: label.text, ...toPaper(label) })), ...sliceLabels]
}
