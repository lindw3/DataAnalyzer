import Papa from 'papaparse'

export type CellValue = string | number | null
export type ColumnType = 'text' | 'number' | 'date'
export type DataRow = Record<string, CellValue>

export interface Dataset {
  columns: string[]
  rows: DataRow[]
}

export type Aggregation = 'none' | 'mean' | 'median' | 'sum' | 'count'

const uniqueHeaders = (values: unknown[]): string[] => {
  const seen = new Map<string, number>()

  return values.map((value, index) => {
    const base = String(value ?? '').trim() || `Kolumn ${index + 1}`
    const count = (seen.get(base) ?? 0) + 1
    seen.set(base, count)
    return count === 1 ? base : `${base} (${count})`
  })
}
const normalizeValue = (value: unknown): CellValue => {
  if (value === null || value === undefined || value === '') return null
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  if (typeof value === 'number' || typeof value === 'string') return value
  return String(value)
}

export const rowsFromMatrix = (matrix: unknown[][]): Dataset => {
  const [headerRow, ...dataRows] = matrix
  if (!headerRow?.length) throw new Error('Filen innehåller ingen tabell med rubriker.')

  const columns = uniqueHeaders(headerRow)
  const rows = dataRows
    .filter((row) => row.some((value) => value !== null && value !== undefined && value !== ''))
    .map((row) =>
      Object.fromEntries(
        columns.map((column, index) => [column, normalizeValue(row[index])]),
      ) as DataRow,
    )

  if (!rows.length) throw new Error('Filen innehåller inga datarader.')
  return { columns, rows }
}

export const parseDelimitedText = (text: string): Dataset => {
  const result = Papa.parse<unknown[]>(text, {
    skipEmptyLines: 'greedy',
  })

  if (result.errors.length) {
    throw new Error(`Kunde inte läsa tabellen: ${result.errors[0].message}`)
  }

  return rowsFromMatrix(result.data)
}

export const parseExcelFile = async (file: File): Promise<Dataset> => {
  const { default: readXlsxFile } = await import('read-excel-file/browser')
  const [firstSheet] = await readXlsxFile(file)
  return rowsFromMatrix(firstSheet?.data ?? [])
}

export const isYearColumn = (column: string, values: CellValue[]): boolean =>
  /(?:^|[^a-zåäö0-9])(?:år|årtal|year|years)(?:$|[^a-zåäö0-9])/i.test(column)
  && values.length > 0
  && values.every((value) => /^(?:1[0-9]{3}|20[0-9]{2}|21[0-9]{2})$/.test(String(value).trim()))

export const inferColumnTypes = (dataset: Dataset): Record<string, ColumnType> =>
  Object.fromEntries(
    dataset.columns.map((column) => {
      const values = dataset.rows.map((row) => row[column]).filter((value) => value !== null)
      const allNumeric =
        values.length > 0 &&
        values.every((value) => typeof value === 'number' || isNumeric(String(value)))
      const isYear = isYearColumn(column, values)
      return [column, allNumeric && !isYear ? 'number' : 'text']
    }),
  )

const isNumeric = (value: string): boolean =>
  value.trim() !== '' && Number.isFinite(Number(value.replace(',', '.')))

export const countPlottableRows = (
  rows: DataRow[],
  valueColumn: string,
  xColumn?: string,
): number =>
  rows.filter((row) =>
    isNumeric(String(row[valueColumn] ?? '')) &&
    (xColumn === undefined || row[xColumn] !== null),
  ).length

export const hasRepeatedBarPositions = (
  rows: DataRow[],
  xColumn: string,
  valueColumn: string,
  groupColumn: string,
  xType: ColumnType,
): boolean => {
  const seen = new Set<string>()
  for (const row of rows) {
    const x = row[xColumn]
    if (x === null || x === undefined || !isNumeric(String(row[valueColumn] ?? ''))) continue
    const position = xType === 'number' && isNumeric(String(x))
      ? Number(String(x).replace(',', '.'))
      : x
    const group = groupColumn ? String(row[groupColumn] ?? 'Saknas') : ''
    const key = JSON.stringify([position, group])
    if (seen.has(key)) return true
    seen.add(key)
  }
  return false
}

export const valueFilterKey = (value: CellValue): string => JSON.stringify([typeof value, value])

export const filterRows = (
  rows: DataRow[],
  filters: Record<string, string[]>,
): DataRow[] => {
  const activeFilters = Object.entries(filters).map(([column, values]) => [column, new Set(values)] as const)
  if (!activeFilters.length) return rows
  return rows.filter((row) =>
    activeFilters.every(([column, values]) => values.has(valueFilterKey(row[column] ?? null))),
  )
}

export const convertColumn = (
  dataset: Dataset,
  column: string,
  type: ColumnType,
): Dataset => ({
  ...dataset,
  rows: dataset.rows.map((row) => {
    const value = row[column]
    if (value === null) return row
    if (type === 'text') return { ...row, [column]: String(value) }
    if (type === 'number') {
      const number = typeof value === 'number' ? value : Number(String(value).replace(',', '.'))
      return { ...row, [column]: Number.isFinite(number) ? number : null }
    }

    const date = new Date(String(value))
    return {
      ...row,
      [column]: Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10),
    }
  }),
})

const numericValues = (values: CellValue[]): number[] =>
  values
    .filter((value) => value !== null && String(value).trim() !== '')
    .map((value) => (typeof value === 'number' ? value : Number(String(value).replace(',', '.'))))
    .filter(Number.isFinite)

export interface ColumnQuality {
  column: string
  missingCount: number
  totalCount: number
  outliers: { count: number; totalCount: number; keys: string[] } | null
}

export const assessDataQuality = (
  rows: DataRow[],
  columns: string[],
  columnTypes: Record<string, ColumnType>,
): ColumnQuality[] => columns.map((column) => {
  let missingCount = 0
  const numbers: { value: number; key: string }[] = []
  for (const row of rows) {
    const raw = row[column] ?? null
    if (raw === null || (typeof raw === 'string' && raw.trim() === '')) {
      missingCount += 1
      continue
    }
    if (columnTypes[column] === 'number') {
      const value = typeof raw === 'number' ? raw : Number(raw.replace(',', '.'))
      if (Number.isFinite(value)) numbers.push({ value, key: valueFilterKey(raw) })
    }
  }

  let outliers: ColumnQuality['outliers'] = null
  if (numbers.length >= 4) {
    const sorted = numbers.map((item) => item.value).sort((a, b) => a - b)
    const quartile = (fraction: number) => {
      const index = (sorted.length - 1) * fraction
      const lower = Math.floor(index)
      return sorted[lower] + (sorted[Math.ceil(index)] - sorted[lower]) * (index - lower)
    }
    const q1 = quartile(0.25)
    const q3 = quartile(0.75)
    const iqr = q3 - q1
    const extreme = numbers.filter((item) => item.value < q1 - 1.5 * iqr || item.value > q3 + 1.5 * iqr)
    if (extreme.length) {
      outliers = { count: extreme.length, totalCount: numbers.length, keys: [...new Set(extreme.map((item) => item.key))] }
    }
  }
  return { column, missingCount, totalCount: rows.length, outliers }
})

const median = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

export const aggregateRows = (
  rows: DataRow[],
  xColumn: string,
  valueColumn: string,
  groupColumn: string,
  aggregation: Aggregation,
): DataRow[] => {
  if (aggregation === 'none') return rows

  const buckets = new Map<string, { x: CellValue; group: CellValue; values: CellValue[] }>()
  for (const row of rows) {
    const x = row[xColumn]
    const group = groupColumn ? row[groupColumn] : null
    const key = JSON.stringify([x, group])
    const bucket = buckets.get(key) ?? { x, group, values: [] }
    bucket.values.push(row[valueColumn])
    buckets.set(key, bucket)
  }

  return [...buckets.values()].map(({ x, group, values }) => {
    const nums = numericValues(values)
    let result: CellValue
    if (aggregation === 'count') result = values.filter((value) => value !== null).length
    else if (aggregation === 'sum') {
      result = nums.length ? nums.reduce((sum, value) => sum + value, 0) : null
    }
    else if (aggregation === 'mean') {
      result = nums.length ? nums.reduce((sum, value) => sum + value, 0) / nums.length : null
    } else result = nums.length ? median(nums) : null

    return {
      [xColumn]: x,
      ...(groupColumn ? { [groupColumn]: group } : {}),
      [valueColumn]: result,
    }
  })
}
