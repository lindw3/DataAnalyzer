import type { CellValue, DataRow } from './data'

const numeric = (value: CellValue | undefined): number | null => {
  if (value === null || value === undefined || String(value).trim() === '') return null
  const result = Number(String(value).replace(',', '.'))
  return Number.isFinite(result) ? result : null
}

export const categoryCounts = (rows: DataRow[], column: string): { labels: string[]; values: number[] } => {
  const counts = new Map<string, number>()
  for (const row of rows) {
    const value = row[column]
    if (value === null || value === undefined || String(value).trim() === '') continue
    const label = String(value)
    counts.set(label, (counts.get(label) ?? 0) + 1)
  }
  return { labels: [...counts.keys()], values: [...counts.values()] }
}

export const validateStack = (rows: DataRow[], xColumn: string, valueColumn: string, groupColumn: string): string => {
  if (!groupColumn) return 'Välj en uppdelningsvariabel för staplade ytor.'
  const xs = new Set<string>()
  const groups = new Set<string>()
  const cells = new Set<string>()
  for (const row of rows) {
    if (row[xColumn] === null || row[xColumn] === undefined) continue
    const x = String(row[xColumn])
    const group = String(row[groupColumn] ?? 'Saknas')
    xs.add(x)
    groups.add(group)
    const value = numeric(row[valueColumn])
    if (value === null) return 'Staplat ytdiagram kräver ett värde för varje grupp och axelvärde.'
    if (value < 0) return 'Staplat ytdiagram kräver värden som är noll eller större.'
    const key = JSON.stringify([x, group])
    if (cells.has(key)) return 'Flera värden finns för samma grupp och axelvärde. Välj en sammanfattning.'
    cells.add(key)
  }
  if (!xs.size || cells.size !== xs.size * groups.size) return 'Staplat ytdiagram kräver ett värde för varje grupp och axelvärde.'
  return ''
}

export const regressionLine = (rows: DataRow[], xColumn: string, valueColumn: string): { x: number[]; y: number[] } | null => {
  const pairs = rows.flatMap((row) => {
    const x = numeric(row[xColumn])
    const y = numeric(row[valueColumn])
    return x === null || y === null ? [] : [{ x, y }]
  })
  if (pairs.length < 2) return null
  const meanX = pairs.reduce((sum, point) => sum + point.x, 0) / pairs.length
  const meanY = pairs.reduce((sum, point) => sum + point.y, 0) / pairs.length
  const variance = pairs.reduce((sum, point) => sum + (point.x - meanX) ** 2, 0)
  if (!variance) return null
  const slope = pairs.reduce((sum, point) => sum + (point.x - meanX) * (point.y - meanY), 0) / variance
  const minimum = pairs.reduce((result, point) => Math.min(result, point.x), Infinity)
  const maximum = pairs.reduce((result, point) => Math.max(result, point.x), -Infinity)
  return { x: [minimum, maximum], y: [meanY + slope * (minimum - meanX), meanY + slope * (maximum - meanX)] }
}

export const shouldShowAutomaticLabels = (type: string, seriesCount: number, pointCount: number): boolean =>
  type !== 'box' && type !== 'pie' && type !== 'stack' && seriesCount <= 4 && pointCount <= 20
