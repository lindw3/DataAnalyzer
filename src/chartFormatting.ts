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
): LabelOptions => shared ?? {
  showLabels: style?.showLabels ?? defaultShowLabels,
  labelFormat: style?.labelFormat ?? 'number',
  decimals: style?.decimals ?? 1,
}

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
