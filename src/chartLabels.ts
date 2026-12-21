export type Rectangle = { x: number; y: number; width: number; height: number }
export type LabelCandidate = Rectangle & { text: string }
export type Point = { x: number; y: number }
export type LineLabelCandidate = LabelCandidate & { point: Point; series: number }

export function preferOuterLineLabels(labels: LineLabelCandidate[], lines: Point[][]): LineLabelCandidate[] {
  if (lines.length !== 2) return labels
  const buckets = lines.map((points) => {
    const result = new Map<number, Point[]>()
    for (const point of points) {
      const key = Math.floor(point.x / 2)
      const entries = result.get(key) ?? []
      entries.push(point)
      result.set(key, entries)
    }
    return result
  })
  return labels.map((label) => {
    const other = buckets[1 - label.series]
    if (!other) return label
    const key = Math.floor(label.point.x / 2)
    const matching = [key - 1, key, key + 1]
      .flatMap((bucket) => other.get(bucket) ?? [])
      .filter((point) => Math.abs(point.x - label.point.x) <= 2)
      .sort((a, b) => Math.abs(a.y - label.point.y) - Math.abs(b.y - label.point.y))[0]
    if (!matching) return label
    const distance = label.point.y - matching.y
    if (distance < 2 || distance > label.height * 5) return label
    return { ...label, y: label.point.y + 8 }
  })
}

const intersectionArea = (a: Rectangle, b: Rectangle): number =>
  Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x))
  * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y))

export function dodgeLabels(labels: LabelCandidate[], obstacles: Rectangle[], bounds: Rectangle): LabelCandidate[] {
  const cellSize = 48
  const grid = new Map<string, Rectangle[]>()
  const cells = (rect: Rectangle) => {
    const keys: string[] = []
    for (let x = Math.floor(rect.x / cellSize); x <= Math.floor((rect.x + rect.width) / cellSize); x++) {
      for (let y = Math.floor(rect.y / cellSize); y <= Math.floor((rect.y + rect.height) / cellSize); y++) keys.push(`${x},${y}`)
    }
    return keys
  }
  const add = (rect: Rectangle) => {
    for (const key of cells(rect)) {
      const entries = grid.get(key) ?? []
      entries.push(rect)
      grid.set(key, entries)
    }
  }
  obstacles.forEach(add)
  return labels.map((label) => {
    let best = label
    let bestScore = Infinity
    const { width, height } = label
    let clearFound = false
    const consider = (x: number, y: number) => {
      const candidate = { ...label, x, y, width, height }
      const nearby = new Set(cells(candidate).flatMap((key) => grid.get(key) ?? []))
      let overlap = 0
      for (const obstacle of nearby) overlap += intersectionArea(candidate, obstacle)
      const score = overlap * 1000 + Math.hypot(x - label.x, y - label.y)
      if (score < bestScore || overlap === 0) {
        best = candidate
        bestScore = score
      }
      return overlap === 0
    }
    for (let radius = 0; radius <= 160; radius += 8) {
      const count = radius === 0 ? 1 : Math.max(8, Math.ceil(radius / 8) * 4)
      for (let index = 0; index < count; index++) {
        const angle = -Math.PI / 2 + index * 2 * Math.PI / count
        const x = Math.max(bounds.x, Math.min(bounds.x + bounds.width - width, label.x + Math.cos(angle) * radius))
        const y = Math.max(bounds.y, Math.min(bounds.y + bounds.height - height, label.y + Math.sin(angle) * radius))
        if (consider(x, y)) { clearFound = true; break }
      }
      if (clearFound) break
    }
    if (!clearFound) {
      const step = Math.max(8, Math.sqrt(bounds.width * bounds.height / 2500))
      const maxX = Math.max(bounds.x, bounds.x + bounds.width - width)
      const maxY = Math.max(bounds.y, bounds.y + bounds.height - height)
      for (let y = bounds.y; y <= maxY && !clearFound; y += step) {
        for (let x = bounds.x; x <= maxX; x += step) {
          if (consider(x, y)) { clearFound = true; break }
        }
      }
    }
    add({ x: best.x - 2, y: best.y - 2, width: best.width + 4, height: best.height + 4 })
    return best
  })
}
