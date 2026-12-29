import type { ChartPoint, LabelOptions, LineMarkerMode } from './chartFormatting'
import type { Crop } from './ImageCrop'

export type ChartImage = { id: string; name: string; source: string; original: string; width: number; height: number; crop: Crop; x: number; y: number; size: number }
export type ChartText = { id: string; text: string; color: string; x: number; y: number; size: number }

export type LayoutSettings = {
  swapAxes: boolean
  titleColor: string
  titleSize: number
  titleBold: boolean
  titleItalic: boolean
  titlePosition: ChartPoint | null
  titleCentered: boolean
  subtitleColor: string
  subtitleSize: number
  subtitleBold: boolean
  subtitleItalic: boolean
  subtitlePosition: ChartPoint | null
  subtitleCentered: boolean
  valueLabelColor: string
  axisTitleColor: string
  axisTickColor: string
  labelOptions: LabelOptions
  paletteName: string
  uniformSeriesColor: string | null
  showLegend: boolean
  legendPosition: ChartPoint | null
  xTitlePosition: ChartPoint | null
  yTitlePosition: ChartPoint | null
  exportFormat: 'powerpoint' | 'a4' | 'a5' | 'custom'
  customExportWidth: number
  customExportHeight: number
  fontFamily: string
  lineDash: 'solid' | 'dash' | 'dot'
  lineMarkerMode: LineMarkerMode
  showRegression: boolean
  lineWidth: number
  barThickness: number
  backgroundColor: string
  images: ChartImage[]
  textBoxes: ChartText[]
  textGroups: string[][]
  snapEnabled: boolean
}

type OptionalSettings = 'titleCentered' | 'subtitleCentered' | 'uniformSeriesColor' | 'showLegend' | 'legendPosition' | 'xTitlePosition' | 'yTitlePosition' | 'exportFormat' | 'customExportWidth' | 'customExportHeight' | 'lineMarkerMode' | 'showRegression'
type StoredLayoutSettings = Omit<LayoutSettings, OptionalSettings> & Partial<Pick<LayoutSettings, OptionalSettings>>

export const createLayoutTemplate = (layout: LayoutSettings) => ({
  format: 'dataanalyzer-layout',
  version: 1,
  layout: {
    swapAxes: layout.swapAxes,
    titleColor: layout.titleColor,
    titleSize: layout.titleSize,
    titleBold: layout.titleBold,
    titleItalic: layout.titleItalic,
    titlePosition: layout.titlePosition && { x: layout.titlePosition.x, y: layout.titlePosition.y },
    titleCentered: layout.titleCentered,
    subtitleColor: layout.subtitleColor,
    subtitleSize: layout.subtitleSize,
    subtitleBold: layout.subtitleBold,
    subtitleItalic: layout.subtitleItalic,
    subtitlePosition: layout.subtitlePosition && { x: layout.subtitlePosition.x, y: layout.subtitlePosition.y },
    subtitleCentered: layout.subtitleCentered,
    valueLabelColor: layout.valueLabelColor,
    axisTitleColor: layout.axisTitleColor,
    axisTickColor: layout.axisTickColor,
    labelOptions: { showLabels: layout.labelOptions.showLabels, labelFormat: layout.labelOptions.labelFormat, decimals: layout.labelOptions.decimals },
    paletteName: layout.paletteName,
    uniformSeriesColor: layout.uniformSeriesColor,
    showLegend: layout.showLegend,
    legendPosition: layout.legendPosition && { x: layout.legendPosition.x, y: layout.legendPosition.y },
    xTitlePosition: layout.xTitlePosition && { x: layout.xTitlePosition.x, y: layout.xTitlePosition.y },
    yTitlePosition: layout.yTitlePosition && { x: layout.yTitlePosition.x, y: layout.yTitlePosition.y },
    exportFormat: layout.exportFormat,
    customExportWidth: layout.customExportWidth,
    customExportHeight: layout.customExportHeight,
    fontFamily: layout.fontFamily,
    lineDash: layout.lineDash,
    lineMarkerMode: layout.lineMarkerMode,
    showRegression: layout.showRegression,
    lineWidth: layout.lineWidth,
    barThickness: layout.barThickness,
    backgroundColor: layout.backgroundColor,
    images: layout.images.map((image) => ({
      id: image.id, name: image.name, source: image.source, original: image.original,
      width: image.width, height: image.height,
      crop: { left: image.crop.left, right: image.crop.right, top: image.crop.top, bottom: image.crop.bottom },
      x: image.x, y: image.y, size: image.size,
    })),
    textBoxes: layout.textBoxes.map((box) => ({ id: box.id, text: box.text, color: box.color, x: box.x, y: box.y, size: box.size })),
    textGroups: layout.textGroups.map((group) => [...group]),
    snapEnabled: layout.snapEnabled,
  },
})

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const isColor = (value: unknown): value is string => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
const isPoint = (value: unknown): value is ChartPoint | null =>
  value === null || (isRecord(value) && isNumber(value.x) && isNumber(value.y))
const isImageData = (value: unknown): value is string =>
  typeof value === 'string' && /^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/]+={0,2}$/i.test(value)

const isImage = (value: unknown): value is ChartImage => {
  if (!isRecord(value) || !isRecord(value.crop)) return false
  const { crop } = value
  return typeof value.id === 'string' && value.id.length > 0 && typeof value.name === 'string'
    && isImageData(value.source) && isImageData(value.original)
    && isNumber(value.width) && value.width > 0 && isNumber(value.height) && value.height > 0
    && isNumber(value.x) && isNumber(value.y) && isNumber(value.size) && value.size > 0
    && isNumber(crop.left) && crop.left >= 0 && isNumber(crop.right) && crop.right >= 0 && crop.left + crop.right < 100
    && isNumber(crop.top) && crop.top >= 0 && isNumber(crop.bottom) && crop.bottom >= 0 && crop.top + crop.bottom < 100
}

const isTextBox = (value: unknown): value is ChartText =>
  isRecord(value) && typeof value.id === 'string' && value.id.length > 0 && typeof value.text === 'string'
  && isColor(value.color) && isNumber(value.x) && isNumber(value.y) && isNumber(value.size) && value.size >= 8 && value.size <= 48

const isLayoutSettings = (value: unknown): value is StoredLayoutSettings => {
  if (!isRecord(value) || !isRecord(value.labelOptions)) return false
  const labels = value.labelOptions
  if (typeof value.swapAxes !== 'boolean'
    || !isColor(value.titleColor) || !isColor(value.subtitleColor)
    || !isColor(value.valueLabelColor) || !isColor(value.axisTitleColor) || !isColor(value.axisTickColor) || !isColor(value.backgroundColor)
    || !isNumber(value.titleSize) || value.titleSize < 8 || value.titleSize > 60
    || !isNumber(value.subtitleSize) || value.subtitleSize < 8 || value.subtitleSize > 60
    || typeof value.titleBold !== 'boolean' || typeof value.titleItalic !== 'boolean'
    || typeof value.subtitleBold !== 'boolean' || typeof value.subtitleItalic !== 'boolean'
    || !isPoint(value.titlePosition) || !isPoint(value.subtitlePosition)
    || (value.titleCentered !== undefined && typeof value.titleCentered !== 'boolean')
    || (value.subtitleCentered !== undefined && typeof value.subtitleCentered !== 'boolean')
    || (value.uniformSeriesColor !== undefined && value.uniformSeriesColor !== null && !isColor(value.uniformSeriesColor))
    || (value.showLegend !== undefined && typeof value.showLegend !== 'boolean')
    || [value.legendPosition, value.xTitlePosition, value.yTitlePosition].some((point) => point !== undefined && !isPoint(point))
    || (value.exportFormat !== undefined && (typeof value.exportFormat !== 'string' || !['powerpoint', 'a4', 'a5', 'custom'].includes(value.exportFormat)))
    || (value.customExportWidth !== undefined && (!isNumber(value.customExportWidth) || !Number.isInteger(value.customExportWidth) || value.customExportWidth < 300 || value.customExportWidth > 5000))
    || (value.customExportHeight !== undefined && (!isNumber(value.customExportHeight) || !Number.isInteger(value.customExportHeight) || value.customExportHeight < 300 || value.customExportHeight > 5000))
    || (value.titleCentered === true && (!value.titlePosition || value.titlePosition.x !== 0.5))
    || (value.subtitleCentered === true && (!value.subtitlePosition || value.subtitlePosition.x !== 0.5))
    || typeof labels.showLabels !== 'boolean'
    || typeof labels.labelFormat !== 'string' || !['number', 'percent', 'fraction'].includes(labels.labelFormat)
    || !isNumber(labels.decimals) || !Number.isInteger(labels.decimals) || labels.decimals < 0 || labels.decimals > 4
    || typeof value.paletteName !== 'string' || !['ocean', 'blue', 'warm', 'mono', 'forest', 'berry', 'pastel', 'vivid'].includes(value.paletteName)
    || typeof value.fontFamily !== 'string' || !['Arial', 'Georgia', 'Verdana', 'Courier New'].includes(value.fontFamily)
    || typeof value.lineDash !== 'string' || !['solid', 'dash', 'dot'].includes(value.lineDash)
    || (value.lineMarkerMode !== undefined && (typeof value.lineMarkerMode !== 'string' || !['automatic', 'show', 'hide'].includes(value.lineMarkerMode)))
    || (value.showRegression !== undefined && typeof value.showRegression !== 'boolean')
    || !isNumber(value.lineWidth) || value.lineWidth < 1 || value.lineWidth > 10
    || !isNumber(value.barThickness) || value.barThickness < 1 || value.barThickness > 10
    || typeof value.snapEnabled !== 'boolean'
    || !Array.isArray(value.images) || !value.images.every(isImage)
    || !Array.isArray(value.textBoxes) || !value.textBoxes.every(isTextBox)
    || !Array.isArray(value.textGroups)) return false

  const ids = ['title', 'subtitle', ...value.images.map((image) => `image:${image.id}`), ...value.textBoxes.map((box) => `box:${box.id}`)]
  if (new Set(ids).size !== ids.length) return false
  const grouped = new Set<string>()
  return value.textGroups.every((group: unknown) => Array.isArray(group) && group.length >= 2 && group.every((id: unknown) => {
    if (typeof id !== 'string' || !ids.includes(id) || grouped.has(id)) return false
    grouped.add(id)
    return true
  }))
}

export const parseLayoutTemplate = (text: string): LayoutSettings => {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    throw new Error('Filen är inte en giltig layoutmall.')
  }
  if (!isRecord(value) || value.format !== 'dataanalyzer-layout') throw new Error('Filen är inte en giltig layoutmall.')
  if (value.version !== 1) throw new Error('Layoutmallens version stöds inte.')
  if (!isLayoutSettings(value.layout)) throw new Error('Layoutmallen innehåller ogiltiga inställningar.')
  return {
    ...value.layout,
    titleCentered: value.layout.titleCentered ?? false,
    subtitleCentered: value.layout.subtitleCentered ?? false,
    uniformSeriesColor: value.layout.uniformSeriesColor ?? null,
    showLegend: value.layout.showLegend ?? true,
    legendPosition: value.layout.legendPosition ?? null,
    xTitlePosition: value.layout.xTitlePosition ?? null,
    yTitlePosition: value.layout.yTitlePosition ?? null,
    exportFormat: value.layout.exportFormat ?? 'powerpoint',
    customExportWidth: value.layout.customExportWidth ?? 1600,
    customExportHeight: value.layout.customExportHeight ?? 900,
    lineMarkerMode: value.layout.lineMarkerMode ?? 'automatic',
    showRegression: value.layout.showRegression ?? false,
  }
}
