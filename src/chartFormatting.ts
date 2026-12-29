export type LabelFormat = 'number' | 'percent' | 'fraction'
export type LabelOptions = { showLabels: boolean; labelFormat: LabelFormat; decimals: number }
export type ChartPoint = { x: number; y: number }
export type ChartBounds = { width: number; height: number; plotLeft: number; plotTop: number; plotWidth: number; plotHeight: number }

export const canvasToPaper = (point: ChartPoint, bounds: ChartBounds): ChartPoint => ({
  x: (point.x * bounds.width - bounds.plotLeft) / bounds.plotWidth,
  y: 1 - (point.y * bounds.height - bounds.plotTop) / bounds.plotHeight,
})

export const paperToCanvas = (point: ChartPoint, bounds: ChartBounds): ChartPoint => ({
  x: (point.x * bounds.plotWidth + bounds.plotLeft) / bounds.width,
  y: ((1 - point.y) * bounds.plotHeight + bounds.plotTop) / bounds.height,
})

export const moveTitlePosition = (position: ChartPoint, centered: boolean, textWidth: number, dx: number, dy: number, bounds: Pick<ChartBounds, 'width' | 'height'>) => {
  const nextCentered = centered && dx === 0
  return {
    centered: nextCentered,
    position: {
      x: position.x + (dx - (centered && !nextCentered ? textWidth / 2 : 0)) / bounds.width,
      y: position.y + dy / bounds.height,
    },
  }
}

export const resolveLabelOptions = (
  style: Partial<LabelOptions> | undefined,
  defaultShowLabels: boolean,
  shared: LabelOptions | null = null,
): LabelOptions => ({
  showLabels: style?.showLabels ?? shared?.showLabels ?? defaultShowLabels,
  labelFormat: style?.labelFormat ?? shared?.labelFormat ?? 'number',
  decimals: style?.decimals ?? shared?.decimals ?? 1,
})

export const formatValueLabel = (value: number, format: LabelFormat, decimals: number): string => {
  const displayedValue = format === 'fraction' ? value * 100 : value
  const formatted = new Intl.NumberFormat('sv-SE', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: false,
  }).format(displayedValue)
  return format === 'number' ? formatted : `${formatted} %`
}

export const histogramLabelTemplate = (format: LabelFormat, decimals: number, axis: 'x' | 'y' = 'y'): string => {
  if (format === 'fraction') return `%{${axis}:.${decimals}%}`
  return `%{${axis}:.${decimals}f}${format === 'percent' ? ' %' : ''}`
}

export type AxisLimits = [number | null, number | null]

export const parseAxisLimits = (minimum: string, maximum: string):
  | { limits: AxisLimits }
  | { error: string } => {
  const parse = (value: string) => value.trim() === '' ? null : Number(value.trim().replace(',', '.'))
  const min = parse(minimum)
  const max = parse(maximum)
  if ((min !== null && !Number.isFinite(min)) || (max !== null && !Number.isFinite(max))) {
    return { error: 'Ange giltiga tal för axelns gränser.' }
  }
  if (min !== null && max !== null && min >= max) {
    return { error: 'Det lägsta värdet måste vara mindre än det högsta.' }
  }
  return { limits: [min, max] }
}

export type AxisTicks = { values: number[]; labels: string[] | null }

export type LineMarkerMode = 'automatic' | 'show' | 'hide'

export const resolveLineMarkers = (mode: LineMarkerMode, seriesCount: number): boolean =>
  mode === 'show' || (mode === 'automatic' && seriesCount <= 10)

export const resolveSeriesColor = (seriesColor: string | undefined, sharedColor: string | null, paletteColor: string): string =>
  seriesColor ?? sharedColor ?? paletteColor

export const parseAxisTicks = (values: string, labels: string):
  | { ticks: AxisTicks | null }
  | { error: string } => {
  const parseList = (value: string) => value.trim() === '' ? [] : value.split(/[;\n]/).map((part) => part.trim())
  const valueParts = parseList(values)
  const labelParts = parseList(labels)
  if (!valueParts.length) {
    return labelParts.length ? { error: 'Ange axelvärden innan du anger deras etiketter.' } : { ticks: null }
  }
  const numericValues = valueParts.map((part) => Number(part.replace(',', '.')))
  if (numericValues.some((value, index) => !valueParts[index] || !Number.isFinite(value))) {
    return { error: 'Ange giltiga tal för axelvärdena.' }
  }
  if (numericValues.some((value, index) => index > 0 && value <= numericValues[index - 1])) {
    return { error: 'Axelvärdena måste anges i stigande ordning utan dubbletter.' }
  }
  if (labelParts.length && (labelParts.length !== valueParts.length || labelParts.some((label) => !label))) {
    return { error: 'Ange en etikett för varje axelvärde, separerade med semikolon.' }
  }
  return { ticks: { values: numericValues, labels: labelParts.length ? labelParts : null } }
}
