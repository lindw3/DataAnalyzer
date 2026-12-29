import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent, type PointerEvent as ReactPointerEvent } from 'react'
import type { Data } from 'plotly.js'
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  AlignHorizontalJustifyCenter,
  AlignVerticalJustifyCenter,
  BarChart3,
  AreaChart,
  Check,
  ChevronDown,
  Circle,
  CircleHelp,
  Copy,
  Database,
  FileSpreadsheet,
  FileUp,
  Layers3,
  LineChart,
  ListFilter,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  PieChart,
  RotateCcw,
  Search,
  Settings2,
  Sparkles,
  Upload,
  X,
} from 'lucide-react'
import {
  aggregateRows,
  assessDataQuality,
  convertColumn,
  filterRows,
  hasRepeatedBarPositions,
  inferColumnTypes,
  isYearColumn,
  parseDelimitedText,
  parseExcelFile,
  type Aggregation,
  type CellValue,
  type ColumnType,
  type DataRow,
  type Dataset,
  valueFilterKey,
} from './data'
import { createXlsx } from './exportXlsx'
import { categoryCounts, regressionLine, shouldShowAutomaticLabels, validateStack } from './chartAnalytics'
import ManualGrid from './ManualGrid'
import { demoDataset } from './demo'
import { canvasToPaper, formatValueLabel, histogramLabelTemplate, moveTitlePosition, paperToCanvas, parseAxisLimits, parseAxisTicks, resolveLabelOptions, resolveLineMarkers, resolveSeriesColor, type AxisLimits, type ChartBounds, type ChartPoint, type LabelFormat, type LabelOptions, type LineMarkerMode } from './chartFormatting'
import { measureChartLabels, type PlacedLabel } from './measureChartLabels'
import ImageCrop from './ImageCrop'
import { expandTextSelection, groupTexts, snapMovement, ungroupTexts, unionRects, type LayoutGuide, type LayoutRect, type PopupAnchor } from './layoutHelpers'
import { FloatingPopover } from './FloatingPopover'
import HeroCarousel from './HeroCarousel'
import { createLayoutTemplate, parseLayoutTemplate, type ChartImage, type ChartText } from './layoutTemplate'
import './App.css'

const Plot = lazy(async () => {
  const [factory, plotly] = await Promise.all([
    import('react-plotly.js/factory'),
    import('plotly.js-dist-min'),
  ])
  return { default: factory.default(plotly.default) }
})

type Screen = 'home' | 'studio'
type ChartType = 'bar' | 'line' | 'scatter' | 'histogram' | 'box' | 'stack' | 'pie'
type ChartOptionType = ChartType | 'scatterRegression'
type LineDash = 'solid' | 'dash' | 'dot'
type ExportFormat = 'powerpoint' | 'a4' | 'a5' | 'custom'
type SeriesStyle = { color?: string; dash?: LineDash; width?: number; showLabels?: boolean; labelColor?: string; labelFormat?: LabelFormat; decimals?: number }
type AppearanceTab = 'overview' | 'groups' | 'elements'
const settingSearchEntries: { label: string; keywords: string; tab: AppearanceTab; section: string; charts?: ChartType[] }[] = [
  { label: 'Rubrik och underrubrik', keywords: 'titel text storlek färg rubrikfärg centrering fet kursiv', tab: 'overview', section: 'titles' },
  { label: 'Axeletiketter och färger', keywords: 'x y axel axelrubrik text färg värdeetikett', tab: 'overview', section: 'axis-labels' },
  { label: 'Axelgränser och axelvärden', keywords: 'skala min max brytpunkter etiketter gränser', tab: 'overview', section: 'axis-range' },
  { label: 'Färgtema och teckenförklaring', keywords: 'legend färg bakgrund tema typsnitt export png format bredd höjd', tab: 'overview', section: 'appearance' },
  { label: 'Vald grupp', keywords: 'färg linjetyp linjetjocklek etiketter grupp decimal procent', tab: 'groups', section: 'group-style' },
  { label: 'Värdeetiketter', keywords: 'tal procent decimaler färg visa etiketter', tab: 'overview', section: 'value-labels' },
  { label: 'Linjer och punkter', keywords: 'markörer linjetyp linjetjocklek', tab: 'overview', section: 'line-style', charts: ['line'] },
  { label: 'Bilder, textrutor och bakgrund', keywords: 'logotyp bild text färg beskär storlek', tab: 'elements', section: 'elements' },
]
const matchesSettingSearch = (entry: typeof settingSearchEntries[number], query: string, chartType: ChartType) =>
  (!entry.charts || entry.charts.includes(chartType)) && (chartType !== 'pie' || entry.tab !== 'groups')
  && query.trim().toLocaleLowerCase('sv-SE').split(/\s+/).every((word) => `${entry.label} ${entry.keywords}`.toLocaleLowerCase('sv-SE').includes(word))
type SeriesPopup = { name: string } & PopupAnchor
type TitleKind = 'title' | 'subtitle'
type TitlePopup = { kind: TitleKind } & PopupAnchor
type EditingText = { text: string; left: number; top: number } & ({ kind: 'box'; id: string } | { kind: TitleKind })
type OverlayRect = { left: number; top: number; width: number; height: number }
type ImageHandle = 'move' | 'left' | 'right' | 'top' | 'bottom' | 'corner'
type ColumnFilterOption = { key: string; label: string; count: number }
interface ChartConfiguration {
  chartType: ChartType
  swapAxes: boolean
  xColumn: string
  valueColumn: string
  groupColumn: string
  aggregation: Aggregation
  title: string
  titleCustomized: boolean
  titleColor: string
  titleSize: number
  titleBold: boolean
  titleItalic: boolean
  titlePosition: ChartPoint | null
  titleCentered: boolean
  subtitle: string
  subtitleColor: string
  subtitleSize: number
  subtitleBold: boolean
  subtitleItalic: boolean
  subtitlePosition: ChartPoint | null
  subtitleCentered: boolean
  valueLabelColor: string
  axisTitleColor: string
  axisTickColor: string
  showValueLabels: boolean
  automaticLabels: boolean
  sharedLabelOptions: LabelOptions
  xLabel: string
  yLabel: string
  histogramXLabel: string | null
  histogramYLabel: string | null
  boxXLabel: string | null
  yMinimum: string
  yMaximum: string
  yLimits: AxisLimits
  yTickValuesInput: string
  yTickLabelsInput: string
  yTickValues: number[] | null
  yTickLabels: string[] | null
  paletteName: string
  uniformSeriesColor: string | null
  showLegend: boolean
  legendPosition: ChartPoint | null
  xTitlePosition: ChartPoint | null
  yTitlePosition: ChartPoint | null
  labelOffsets: Record<string, ChartPoint>
  exportFormat: ExportFormat
  customExportWidth: number
  customExportHeight: number
  fontFamily: string
  lineDash: LineDash
  lineMarkerMode: LineMarkerMode
  showRegression: boolean
  lineWidth: number
  barThickness: number
  seriesStyles: Record<string, SeriesStyle>
  selectedSeries: string
  appearanceTab: AppearanceTab
  backgroundColor: string
  images: ChartImage[]
  textBoxes: ChartText[]
  textGroups: string[][]
  snapEnabled: boolean
}
type ChartTab = { id: string; name: string; config: ChartConfiguration }

const EMPTY_ROWS: DataRow[] = []
const PLOT_CONFIG = { responsive: true, displayModeBar: false, displaylogo: false, scrollZoom: false, doubleClick: false as const, toImageButtonOptions: { format: 'png' as const, filename: 'dataanalyzer-diagram', width: 1400, height: 900, scale: 2 } }
const EXPORT_FORMAT_SIZES: Record<Exclude<ExportFormat, 'custom'>, { width: number; height: number }> = {
  powerpoint: { width: 1920, height: 1080 },
  a4: { width: 3508, height: 2480 },
  a5: { width: 2480, height: 1748 },
}

const resolveExportSize = (format: ExportFormat, customWidth: number, customHeight: number) => {
  if (format !== 'custom') return { ...EXPORT_FORMAT_SIZES[format], valid: true }
  const valid = Number.isInteger(customWidth) && customWidth >= 300 && customWidth <= 5000
    && Number.isInteger(customHeight) && customHeight >= 300 && customHeight <= 5000
  return valid
    ? { width: customWidth, height: customHeight, valid }
    : { width: 1600, height: 900, valid }
}

const palettes: Record<string, string[]> = {
  ocean: ['#176b68', '#8b9b68', '#d2a15d', '#a8c6bd', '#546c83'],
  blue: ['#4361ee', '#f4a261', '#2a9d8f', '#e76f51', '#7950f2'],
  warm: ['#cb6c51', '#e6a15c', '#687c62', '#a66f86', '#526d82'],
  mono: ['#243f3d', '#58706c', '#80938d', '#aab8b1', '#c9d2cd'],
  forest: ['#315b45', '#779b63', '#c6a755', '#557c84', '#aa766e'],
  berry: ['#794c70', '#bf7c89', '#e0b288', '#6a8192', '#9caa85'],
  pastel: ['#7a9cbb', '#c28da4', '#91b5a2', '#d2ad75', '#9b91bd'],
  vivid: ['#0072b2', '#e69f00', '#009e73', '#cc79a7', '#d55e00'],
}

const aggregations: { value: Aggregation; label: string }[] = [
  { value: 'none', label: 'Visa alla värden' },
  { value: 'mean', label: 'Medelvärde' },
  { value: 'median', label: 'Median' },
  { value: 'sum', label: 'Summa' },
  { value: 'count', label: 'Antal' },
]

const aggregationHelp: Record<Aggregation, string> = {
  none: 'Visar varje rad var för sig.',
  mean: 'Genomsnitt per axelvärde och eventuell uppdelning.',
  median: 'Mittenvärde per axelvärde och eventuell uppdelning.',
  sum: 'Summa per axelvärde och eventuell uppdelning.',
  count: 'Antal ifyllda värden per axelvärde och eventuell uppdelning.',
}

const chartOptions: { value: ChartOptionType; label: string; icon: typeof BarChart3 }[] = [
  { value: 'bar', label: 'Staplar', icon: BarChart3 },
  { value: 'line', label: 'Linje', icon: LineChart },
  { value: 'stack', label: 'Staplad yta', icon: AreaChart },
  { value: 'scatter', label: 'Punkter', icon: Circle },
  { value: 'scatterRegression', label: 'Punkter med regressionslinje', icon: Circle },
  { value: 'histogram', label: 'Histogram', icon: BarChart3 },
  { value: 'box', label: 'Boxplot', icon: Layers3 },
  { value: 'pie', label: 'Cirkel', icon: PieChart },
]

const suggestChartTitle = (chartType: ChartType, valueColumn: string, xColumn: string): string => {
  if (chartType === 'pie') return `Fördelning av ${xColumn}`
  if (chartType === 'histogram' || chartType === 'box') return `Fördelning av ${valueColumn}`
  if (chartType === 'scatter') return `${valueColumn} jämfört med ${xColumn}`
  if (chartType === 'line' && /år|year|datum|date/i.test(xColumn)) return `${valueColumn} över tid`
  return `${valueColumn} per ${xColumn}`
}

const safeText = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const contrastColor = (background: string): string => {
  const [r = 255, g = 255, b = 255] = background.match(/\d+/g)?.map(Number) ?? []
  return r * 0.299 + g * 0.587 + b * 0.114 > 150 ? '#20322e' : '#ffffff'
}

const labelOf = (value: unknown): string => (value === null || value === undefined ? 'Saknas' : String(value))

const getNumeric = (value: unknown): number | null => {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value !== 'string' || value.trim() === '') return null
  const parsed = Number(value.replace(',', '.'))
  return Number.isFinite(parsed) ? parsed : null
}

const createInitialChartConfiguration = (): ChartConfiguration => ({
  chartType: 'line',
  swapAxes: false,
  xColumn: '',
  valueColumn: '',
  groupColumn: '',
  aggregation: 'mean',
  title: 'Arbetstrivsel över tid',
  titleCustomized: false,
  titleColor: '#20322e',
  titleSize: 19,
  titleBold: false,
  titleItalic: false,
  titlePosition: null,
  titleCentered: false,
  subtitle: 'Genomsnittligt resultat per år',
  subtitleColor: '#89938f',
  subtitleSize: 12,
  subtitleBold: false,
  subtitleItalic: false,
  subtitlePosition: null,
  subtitleCentered: false,
  valueLabelColor: '#68736f',
  axisTitleColor: '#68736f',
  axisTickColor: '#74807b',
  showValueLabels: false,
  automaticLabels: false,
  sharedLabelOptions: { showLabels: false, labelFormat: 'number', decimals: 1 },
  xLabel: 'År',
  yLabel: 'Arbetstrivsel (%)',
  histogramXLabel: null,
  histogramYLabel: null,
  boxXLabel: null,
  yMinimum: '',
  yMaximum: '',
  yLimits: [null, null],
  yTickValuesInput: '',
  yTickLabelsInput: '',
  yTickValues: null,
  yTickLabels: null,
  paletteName: 'ocean',
  uniformSeriesColor: null,
  showLegend: true,
  legendPosition: null,
  xTitlePosition: null,
  yTitlePosition: null,
  labelOffsets: {},
  exportFormat: 'powerpoint',
  customExportWidth: 1600,
  customExportHeight: 900,
  fontFamily: 'Arial',
  lineDash: 'solid',
  lineMarkerMode: 'automatic',
  showRegression: false,
  lineWidth: 2.5,
  barThickness: 7,
  seriesStyles: {},
  selectedSeries: '',
  appearanceTab: 'overview',
  backgroundColor: '#ffffff',
  images: [],
  textBoxes: [],
  textGroups: [],
  snapEnabled: true,
})

const cloneChartConfiguration = (config: ChartConfiguration): ChartConfiguration => ({
  ...config,
  titlePosition: config.titlePosition ? { ...config.titlePosition } : null,
  subtitlePosition: config.subtitlePosition ? { ...config.subtitlePosition } : null,
  legendPosition: config.legendPosition ? { ...config.legendPosition } : null,
  xTitlePosition: config.xTitlePosition ? { ...config.xTitlePosition } : null,
  yTitlePosition: config.yTitlePosition ? { ...config.yTitlePosition } : null,
  labelOffsets: Object.fromEntries(Object.entries(config.labelOffsets).map(([key, offset]) => [key, { ...offset }])),
  yLimits: [...config.yLimits],
  yTickValues: config.yTickValues ? [...config.yTickValues] : null,
  yTickLabels: config.yTickLabels ? [...config.yTickLabels] : null,
  sharedLabelOptions: { ...config.sharedLabelOptions },
  seriesStyles: Object.fromEntries(Object.entries(config.seriesStyles).map(([name, style]) => [name, { ...style }])),
  images: config.images.map((image) => ({ ...image, crop: { ...image.crop } })),
  textBoxes: config.textBoxes.map((box) => ({ ...box })),
  textGroups: config.textGroups.map((group) => [...group]),
})

const chartFilename = (name: string): string => {
  const safeName = Array.from(name.trim())
    .filter((character) => character.charCodeAt(0) >= 32)
    .join('')
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[._]+|[. ]+$/g, '')
  return `da_${safeName || 'figur'}`
}

interface ColumnValueFilterProps {
  column: string
  options: ColumnFilterOption[]
  selectedKeys: string[] | undefined
  onChange: (selectedKeys: string[] | undefined) => void
}

function ColumnValueFilter({ column, options, selectedKeys, onChange }: ColumnValueFilterProps) {
  const [search, setSearch] = useState('')
  const [scrollTop, setScrollTop] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)
  const matchingOptions = useMemo(() => {
    const query = search.trim().toLocaleLowerCase()
    return query ? options.filter((option) => option.label.toLocaleLowerCase().includes(query)) : options
  }, [options, search])
  const rowHeight = 30
  const visibleCount = 8
  const firstVisible = Math.min(Math.floor(scrollTop / rowHeight), Math.max(0, matchingOptions.length - visibleCount))
  const visibleOptions = matchingOptions.slice(firstVisible, firstVisible + visibleCount)
  const selected = selectedKeys === undefined ? null : new Set(selectedKeys)

  const updateVisibleOptions = (checked: boolean) => {
    const next = new Set(selectedKeys ?? options.map((option) => option.key))
    for (const option of matchingOptions) {
      if (checked) next.add(option.key)
      else next.delete(option.key)
    }
    onChange(next.size === options.length ? undefined : [...next])
  }

  const updateOption = (option: ColumnFilterOption, checked: boolean) => {
    const next = new Set(selectedKeys ?? options.map((item) => item.key))
    if (checked) next.add(option.key)
    else next.delete(option.key)
    onChange(next.size === options.length ? undefined : [...next])
  }

  return (
    <details className="column-filter">
      <summary aria-label={`Filtrera ${column}`} title={`Filtrera ${column}`} className={selectedKeys === undefined ? '' : 'is-filtered'}>
        <ListFilter size={13} />
      </summary>
      <div className="column-filter-popover" role="dialog" aria-label={`Filtrera ${column}`}>
        <label className="column-filter-search">
          <Search size={14} />
          <input aria-label={`Sök värden i ${column}`} value={search} onChange={(event) => {
            setSearch(event.target.value)
            setScrollTop(0)
            if (listRef.current) listRef.current.scrollTop = 0
          }} placeholder="Sök värden…" />
        </label>
        <div className="column-filter-actions">
          <button type="button" onClick={() => search ? updateVisibleOptions(true) : onChange(undefined)}>Markera alla</button>
          <button type="button" onClick={() => search ? updateVisibleOptions(false) : onChange([])}>Avmarkera alla</button>
        </div>
        <div className="column-filter-count">{selectedKeys === undefined ? options.length : selectedKeys.length} av {options.length} värden valda</div>
        {matchingOptions.length ? (
          <div
            ref={listRef}
            className="column-filter-options"
            role="group"
            aria-label={`Värden i ${column}`}
            onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
          >
            <div className="column-filter-spacer" style={{ height: matchingOptions.length * rowHeight }}>
              <div className="column-filter-window" style={{ transform: `translateY(${firstVisible * rowHeight}px)` }}>
                {visibleOptions.map((option) => (
                  <label className="column-filter-option" key={option.key} style={{ height: rowHeight }}>
                    <input
                      type="checkbox"
                      checked={selected === null || selected.has(option.key)}
                      onChange={(event) => updateOption(option, event.target.checked)}
                    />
                    <span title={option.label}>{option.label}</span>
                    <small>{option.count}</small>
                  </label>
                ))}
              </div>
            </div>
          </div>
        ) : <p className="column-filter-empty">Inga värden matchar sökningen.</p>}
      </div>
    </details>
  )
}

interface ColorFieldProps {
  label: string
  hexLabel: string
  value: string
  onChange: (value: string) => void
}

function ColorField({ label, hexLabel, value, onChange }: ColorFieldProps) {
  const [edit, setEdit] = useState<{ label: string; base: string; draft: string; touched: boolean } | null>(null)
  const current = edit?.label === label && edit.base === value ? edit : null
  return (
    <div className="field-label color-field">
      <span>{label}</span>
      <div className="color-field-controls">
        <input aria-label={label} className="color-input" type="color" value={value} onChange={(event) => { setEdit(null); onChange(event.target.value) }} />
        <input aria-label={hexLabel} aria-invalid={Boolean(current?.touched)} type="text" spellCheck={false} maxLength={7} value={current?.draft ?? value} onChange={(event) => {
          const draft = event.target.value
          const match = /^#?([0-9a-f]{6})$/i.exec(draft)
          if (match) {
            setEdit(null)
            onChange(`#${match[1].toLowerCase()}`)
          } else setEdit({ label, base: value, draft, touched: false })
        }} onBlur={() => setEdit((previous) => previous ? { ...previous, touched: true } : null)} />
      </div>
      {current?.touched && <small className="color-error" role="alert">Ange sex hexadecimala tecken, till exempel #176b68.</small>}
    </div>
  )
}

interface TitleStyleControlsProps {
  kind: TitleKind
  size: number
  bold: boolean
  italic: boolean
  color: string
  onSizeChange: (size: number) => void
  onBoldChange: (bold: boolean) => void
  onItalicChange: (italic: boolean) => void
  onColorChange: (color: string) => void
}

function TitleStyleControls({ kind, size, bold, italic, color, onSizeChange, onBoldChange, onItalicChange, onColorChange }: TitleStyleControlsProps) {
  const name = kind === 'title' ? 'rubrik' : 'underrubrik'
  return (
    <>
      <ColorField label={kind === 'title' ? 'Rubrikfärg' : 'Underrubrikfärg'} hexLabel={`HEX-kod för ${name}`} value={color} onChange={onColorChange} />
      <div className="title-style-row">
        <label className="field-label">Storlek på {name}<select value={size} onChange={(event) => onSizeChange(Number(event.target.value))}>{Array.from({ length: 53 }, (_, index) => index + 8).map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
        <div className="title-style-checks">
          <label className="check-label"><input type="checkbox" checked={bold} onChange={(event) => onBoldChange(event.target.checked)} /><span>Fet</span><span className="visually-hidden"> {name}</span></label>
          <label className="check-label"><input type="checkbox" checked={italic} onChange={(event) => onItalicChange(event.target.checked)} /><span>Kursiv</span><span className="visually-hidden"> {name}</span></label>
        </div>
      </div>
    </>
  )
}

interface SeriesControlsProps {
  name: string
  chartType: ChartType
  color: string
  style: SeriesStyle | undefined
  defaultDash: LineDash
  defaultWidth: number
  defaultLabelOptions: LabelOptions
  defaultLabelColor: string
  compact?: boolean
  onChange: (style: SeriesStyle) => void
}

function SeriesControls({ name, chartType, color, style, defaultDash, defaultWidth, defaultLabelOptions, defaultLabelColor, compact, onChange }: SeriesControlsProps) {
  const hasLabels = chartType !== 'box'
  return (
    <>
      <ColorField label={`Färg för ${name}`} hexLabel={`HEX-kod för ${name}`} value={color} onChange={(value) => onChange({ color: value })} />
      {chartType === 'line' && <label className="field-label">Linjetyp för {name}<select value={style?.dash ?? defaultDash} onChange={(event) => onChange({ dash: event.target.value as LineDash })}><option value="solid">Heldragen</option><option value="dash">Streckad</option><option value="dot">Prickad</option></select></label>}
      {chartType === 'line' && <label className="field-label">Linjetjocklek för {name}: {style?.width ?? defaultWidth}<input type="range" min="1" max="10" step="0.5" value={style?.width ?? defaultWidth} onChange={(event) => onChange({ width: Number(event.target.value) })} /></label>}
      {hasLabels && <label className="check-label"><input type="checkbox" checked={style?.showLabels ?? defaultLabelOptions.showLabels} onChange={(event) => onChange({ showLabels: event.target.checked })} /><span>Visa värdeetiketter för {name}</span></label>}
      {!compact && hasLabels && (
        <>
          <ColorField label={`Färg på värdeetiketter för ${name}`} hexLabel={`HEX-kod för värdeetiketter för ${name}`} value={style?.labelColor ?? defaultLabelColor} onChange={(value) => onChange({ labelColor: value })} />
          <label className="field-label">Format för värdeetiketter<select value={style?.labelFormat ?? defaultLabelOptions.labelFormat} onChange={(event) => onChange({ labelFormat: event.target.value as LabelFormat })}><option value="number">Tal</option><option value="percent">Procent (25 blir 25 %)</option><option value="fraction">Andel till procent (0,25 blir 25 %)</option></select></label>
          <label className="field-label">Antal decimaler<select value={style?.decimals ?? defaultLabelOptions.decimals} onChange={(event) => onChange({ decimals: Number(event.target.value) })}>{[0, 1, 2, 3, 4].map((digits) => <option key={digits} value={digits}>{digits}</option>)}</select></label>
          <p className="field-help">Formatet ändrar bara etiketten. Andelar beräknas inte automatiskt.</p>
        </>
      )}
      {!compact && !hasLabels && <p className="field-help">Värdeetiketter är inte tillgängliga för boxplot.</p>}
    </>
  )
}

function App() {
  const [screen, setScreen] = useState<Screen>('home')
  const homePage = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    if (screen !== 'home' || !homePage.current || !('IntersectionObserver' in window)) return

    const sections = homePage.current.querySelectorAll('.scroll-reveal')
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.remove('reveal-pending')
          observer.unobserve(entry.target)
        }
      }
    })

    sections.forEach((section) => {
      if (section.getBoundingClientRect().top >= window.innerHeight) {
        section.classList.add('reveal-pending')
        observer.observe(section)
      }
    })

    return () => {
      observer.disconnect()
      sections.forEach((section) => section.classList.remove('reveal-pending'))
    }
  }, [screen])
  const [dataset, setDataset] = useState<Dataset | null>(null)
  const [columnTypes, setColumnTypes] = useState<Record<string, ColumnType>>({})
  const [columnFilters, setColumnFilters] = useState<Record<string, string[]>>({})
  const [activeTab, setActiveTab] = useState<'data' | 'chart'>('data')
  const [chartTabs, setChartTabs] = useState<ChartTab[]>(() => [{
    id: 'figure-1',
    name: 'Figur 1',
    config: createInitialChartConfiguration(),
  }])
  const [activeChartId, setActiveChartId] = useState('figure-1')
  const [renamingChartId, setRenamingChartId] = useState<string | null>(null)
  const [chartNameDraft, setChartNameDraft] = useState('')
  const [chartType, setChartType] = useState<ChartType>('line')
  const [swapAxes, setSwapAxes] = useState(false)
  const [xColumn, setXColumn] = useState('')
  const [valueColumn, setValueColumn] = useState('')
  const [groupColumn, setGroupColumn] = useState('')
  const [aggregation, setAggregation] = useState<Aggregation>('mean')
  const [title, setTitle] = useState('Arbetstrivsel över tid')
  const [titleCustomized, setTitleCustomized] = useState(false)
  const [titleColor, setTitleColor] = useState('#20322e')
  const [titleSize, setTitleSize] = useState(19)
  const [titleBold, setTitleBold] = useState(false)
  const [titleItalic, setTitleItalic] = useState(false)
  const [titlePosition, setTitlePosition] = useState<ChartPoint | null>(null)
  const [titleCentered, setTitleCentered] = useState(false)
  const [subtitle, setSubtitle] = useState('Genomsnittligt resultat per år')
  const [subtitleColor, setSubtitleColor] = useState('#89938f')
  const [subtitleSize, setSubtitleSize] = useState(12)
  const [subtitleBold, setSubtitleBold] = useState(false)
  const [subtitleItalic, setSubtitleItalic] = useState(false)
  const [subtitlePosition, setSubtitlePosition] = useState<ChartPoint | null>(null)
  const [subtitleCentered, setSubtitleCentered] = useState(false)
  const [valueLabelColor, setValueLabelColor] = useState('#68736f')
  const [axisTitleColor, setAxisTitleColor] = useState('#68736f')
  const [axisTickColor, setAxisTickColor] = useState('#74807b')
  const [showValueLabels, setShowValueLabels] = useState(false)
  const [automaticLabels, setAutomaticLabels] = useState(false)
  const [sharedLabelOptions, setSharedLabelOptions] = useState<LabelOptions>({ showLabels: false, labelFormat: 'number', decimals: 1 })
  const [xLabel, setXLabel] = useState('År')
  const [yLabel, setYLabel] = useState('Arbetstrivsel (%)')
  const [histogramXLabel, setHistogramXLabel] = useState<string | null>(null)
  const [histogramYLabel, setHistogramYLabel] = useState<string | null>(null)
  const [boxXLabel, setBoxXLabel] = useState<string | null>(null)
  const [yMinimum, setYMinimum] = useState('')
  const [yMaximum, setYMaximum] = useState('')
  const [yLimits, setYLimits] = useState<AxisLimits>([null, null])
  const [yTickValuesInput, setYTickValuesInput] = useState('')
  const [yTickLabelsInput, setYTickLabelsInput] = useState('')
  const [yTickValues, setYTickValues] = useState<number[] | null>(null)
  const [yTickLabels, setYTickLabels] = useState<string[] | null>(null)
  const [axisError, setAxisError] = useState('')
  const [paletteName, setPaletteName] = useState('ocean')
  const [uniformSeriesColor, setUniformSeriesColor] = useState<string | null>(null)
  const [showLegend, setShowLegend] = useState(true)
  const [legendPosition, setLegendPosition] = useState<ChartPoint | null>(null)
  const [xTitlePosition, setXTitlePosition] = useState<ChartPoint | null>(null)
  const [yTitlePosition, setYTitlePosition] = useState<ChartPoint | null>(null)
  const [labelOffsets, setLabelOffsets] = useState<Record<string, ChartPoint>>({})
  const [exportFormat, setExportFormat] = useState<ExportFormat>('powerpoint')
  const [customExportWidth, setCustomExportWidth] = useState(1600)
  const [customExportHeight, setCustomExportHeight] = useState(900)
  const [fontFamily, setFontFamily] = useState('Arial')
  const [lineDash, setLineDash] = useState<LineDash>('solid')
  const [lineMarkerMode, setLineMarkerMode] = useState<LineMarkerMode>('automatic')
  const [showRegression, setShowRegression] = useState(false)
  const [lineWidth, setLineWidth] = useState(2.5)
  const [barThickness, setBarThickness] = useState(7)
  const [seriesStyles, setSeriesStyles] = useState<Record<string, SeriesStyle>>({})
  const [selectedSeries, setSelectedSeries] = useState('')
  const [appearanceTab, setAppearanceTab] = useState<AppearanceTab>('overview')
  const [analysisSidebarCollapsed, setAnalysisSidebarCollapsed] = useState(false)
  const [appearanceSidebarCollapsed, setAppearanceSidebarCollapsed] = useState(false)
  const [settingsSearchOpen, setSettingsSearchOpen] = useState(false)
  const [settingsQuery, setSettingsQuery] = useState('')
  const [settingsSearchTarget, setSettingsSearchTarget] = useState<string | null>(null)
  const [overviewFieldToFocus, setOverviewFieldToFocus] = useState<string | null>(null)
  const [seriesPopup, setSeriesPopup] = useState<SeriesPopup | null>(null)
  const [titlePopup, setTitlePopup] = useState<TitlePopup | null>(null)
  const [elementPopup, setElementPopup] = useState<({ id: string } & PopupAnchor) | null>(null)
  const [multiSelectModifier, setMultiSelectModifier] = useState(false)
  const [backgroundColor, setBackgroundColor] = useState('#ffffff')
  const [images, setImages] = useState<ChartImage[]>([])
  const [textBoxes, setTextBoxes] = useState<ChartText[]>([])
  const [selectedTexts, setSelectedTexts] = useState<string[]>([])
  const [textGroups, setTextGroups] = useState<string[][]>([])
  const [layoutGuides, setLayoutGuides] = useState<LayoutGuide[]>([])
  const [snapEnabled, setSnapEnabled] = useState(true)
  const [labelPositions, setLabelPositions] = useState<PlacedLabel[]>([])
  const [plotSize, setPlotSize] = useState({ width: 1, height: 1 })
  const [chartBounds, setChartBounds] = useState<ChartBounds>({ width: 1, height: 1, plotLeft: 0, plotTop: 0, plotWidth: 1, plotHeight: 1 })
  const [guideOrigin, setGuideOrigin] = useState({ left: 0, top: 0 })
  const [imageRects, setImageRects] = useState<OverlayRect[]>([])
  const [textRects, setTextRects] = useState<{ id: string; rect: LayoutRect }[]>([])
  const [selectedImage, setSelectedImage] = useState<string | null>(null)
  const [cropImage, setCropImage] = useState<string | null>(null)
  const [editingText, setEditingText] = useState<EditingText | null>(null)
  const [mobile, setMobile] = useState(() => window.innerWidth <= 680)
  const [manualOpen, setManualOpen] = useState(false)
  const [error, setError] = useState('')
  const [layoutMessage, setLayoutMessage] = useState('')
  const [dragging, setDragging] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const imageInput = useRef<HTMLInputElement>(null)
  const layoutInput = useRef<HTMLInputElement>(null)
  const layoutContext = useRef({ dataset, activeChartId, activeTab, screen })
  const chartRef = useRef<HTMLElement | null>(null)
  const chartCardRef = useRef<HTMLDivElement | null>(null)
  const appearanceRef = useRef<HTMLDivElement | null>(null)
  const popupRef = useRef<HTMLElement | null>(null)
  const lastChartClick = useRef({ x: 0, y: 0 })
  const nextChartId = useRef(2)
  const nextElementId = useRef(0)
  const measureFrame = useRef(0)
  const fontFamilyRef = useRef(fontFamily)
  const textBoxCountRef = useRef(textBoxes.length)
  const textBoxIdsRef = useRef(textBoxes.map((box) => box.id))
  const suppressChartClick = useRef(false)
  const textDragCleanup = useRef<(() => void) | null>(null)

  const captureChartConfiguration = (): ChartConfiguration => cloneChartConfiguration({
    chartType,
    swapAxes,
    xColumn,
    valueColumn,
    groupColumn,
    aggregation,
    title,
    titleCustomized,
    titleColor,
    titleSize,
    titleBold,
    titleItalic,
    titlePosition,
    titleCentered,
    subtitle,
    subtitleColor,
    subtitleSize,
    subtitleBold,
    subtitleItalic,
    subtitlePosition,
    subtitleCentered,
    valueLabelColor,
    axisTitleColor,
    axisTickColor,
    showValueLabels,
    automaticLabels,
    sharedLabelOptions,
    xLabel,
    yLabel,
    histogramXLabel,
    histogramYLabel,
    boxXLabel,
    yMinimum,
    yMaximum,
    yLimits,
    yTickValuesInput,
    yTickLabelsInput,
    yTickValues,
    yTickLabels,
    paletteName,
    uniformSeriesColor,
    showLegend,
    legendPosition,
    xTitlePosition,
    yTitlePosition,
    labelOffsets,
    exportFormat,
    customExportWidth,
    customExportHeight,
    fontFamily,
    lineDash,
    lineMarkerMode,
    showRegression,
    lineWidth,
    barThickness,
    seriesStyles,
    selectedSeries,
    appearanceTab,
    backgroundColor,
    images,
    textBoxes,
    textGroups,
    snapEnabled,
  })
  const currentChartConfiguration = useRef(captureChartConfiguration)
  useLayoutEffect(() => {
    layoutContext.current = { dataset, activeChartId, activeTab, screen }
    currentChartConfiguration.current = captureChartConfiguration
  })

  const applyChartConfiguration = (config: ChartConfiguration) => {
    setChartType(config.chartType)
    setSwapAxes(config.swapAxes)
    setXColumn(config.xColumn)
    setValueColumn(config.valueColumn)
    setGroupColumn(config.groupColumn)
    setAggregation(config.aggregation)
    setTitle(config.title)
    setTitleCustomized(config.titleCustomized)
    setTitleColor(config.titleColor)
    setTitleSize(config.titleSize)
    setTitleBold(config.titleBold)
    setTitleItalic(config.titleItalic)
    setTitlePosition(config.titlePosition)
    setTitleCentered(config.titleCentered)
    setSubtitle(config.subtitle)
    setSubtitleColor(config.subtitleColor)
    setSubtitleSize(config.subtitleSize)
    setSubtitleBold(config.subtitleBold)
    setSubtitleItalic(config.subtitleItalic)
    setSubtitlePosition(config.subtitlePosition)
    setSubtitleCentered(config.subtitleCentered)
    setValueLabelColor(config.valueLabelColor)
    setAxisTitleColor(config.axisTitleColor)
    setAxisTickColor(config.axisTickColor)
    setShowValueLabels(config.showValueLabels)
    setAutomaticLabels(config.automaticLabels)
    setSharedLabelOptions(config.sharedLabelOptions)
    setXLabel(config.xLabel)
    setYLabel(config.yLabel)
    setHistogramXLabel(config.histogramXLabel)
    setHistogramYLabel(config.histogramYLabel)
    setBoxXLabel(config.boxXLabel)
    setYMinimum(config.yMinimum)
    setYMaximum(config.yMaximum)
    setYLimits(config.yLimits)
    setYTickValuesInput(config.yTickValuesInput)
    setYTickLabelsInput(config.yTickLabelsInput)
    setYTickValues(config.yTickValues)
    setYTickLabels(config.yTickLabels)
    setPaletteName(config.paletteName)
    setUniformSeriesColor(config.uniformSeriesColor)
    setShowLegend(config.showLegend)
    setLegendPosition(config.legendPosition)
    setXTitlePosition(config.xTitlePosition)
    setYTitlePosition(config.yTitlePosition)
    setLabelOffsets(config.labelOffsets)
    setExportFormat(config.exportFormat)
    setCustomExportWidth(config.customExportWidth)
    setCustomExportHeight(config.customExportHeight)
    setFontFamily(config.fontFamily)
    setLineDash(config.lineDash)
    setLineMarkerMode(config.lineMarkerMode)
    setShowRegression(config.showRegression)
    setLineWidth(config.lineWidth)
    setBarThickness(config.barThickness)
    setSeriesStyles(config.seriesStyles)
    setSelectedSeries(config.selectedSeries)
    setAppearanceTab(config.appearanceTab)
    setBackgroundColor(config.backgroundColor)
    setImages(config.images)
    setTextBoxes(config.textBoxes)
    setSelectedTexts([])
    setTextGroups(config.textGroups)
    setSnapEnabled(config.snapEnabled)
    setOverviewFieldToFocus(null)
    setSeriesPopup(null)
    setTitlePopup(null)
    setElementPopup(null)
    setLayoutGuides([])
    setLabelPositions([])
    setImageRects([])
    setSelectedImage(null)
    setCropImage(null)
    setEditingText(null)
    setAxisError('')
    setError('')
  }

  const createChartId = () => `figure-${nextChartId.current++}`
  const activeChart = chartTabs.find((tab) => tab.id === activeChartId) ?? chartTabs[0]

  const selectSeriesFromChart = (name: string, clientX: number, clientY: number) => {
    setTitlePopup(null)
    setSelectedSeries(name)
    setSeriesPopup({ name, x: clientX, top: clientY, bottom: clientY })
  }

  const selectTitleFromChart = (kind: TitleKind, annotation: Element, clientX: number) => {
    const rect = annotation.getBoundingClientRect()
    setSeriesPopup(null)
    setTitlePopup({ kind, x: clientX, top: rect.top, bottom: rect.bottom })
  }

  useEffect(() => {
    if (!seriesPopup && !titlePopup && !elementPopup) return
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !popupRef.current?.contains(event.target)) {
        setSeriesPopup(null)
        setTitlePopup(null)
        setElementPopup(null)
      }
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSeriesPopup(null)
        setTitlePopup(null)
        setElementPopup(null)
      }
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [seriesPopup, titlePopup, elementPopup])

  const updateSeriesStyle = (name: string, update: SeriesStyle) => {
    setSeriesStyles((current) => ({ ...current, [name]: { ...current[name], ...update } }))
  }

  const applyYAxisLimits = () => {
    const result = parseAxisLimits(yMinimum, yMaximum)
    if ('error' in result) {
      setAxisError(result.error)
      return
    }
    setYLimits(result.limits)
    setAxisError('')
  }

  const applyAxisTicks = () => {
    const result = parseAxisTicks(yTickValuesInput, yTickLabelsInput)
    if ('error' in result) {
      setAxisError(result.error)
      return
    }
    setYTickValues(result.ticks?.values ?? null)
    setYTickLabels(result.ticks?.labels ?? null)
    setAxisError('')
  }

  const focusOverviewField = (id: string) => {
    setAppearanceSidebarCollapsed(false)
    setAppearanceTab('overview')
    setOverviewFieldToFocus(id)
  }

  useEffect(() => {
    if (appearanceTab !== 'overview' || !overviewFieldToFocus) return
    const frame = requestAnimationFrame(() => {
      const field = document.getElementById(overviewFieldToFocus)
      const section = field?.closest('details')
      if (section) section.open = true
      field?.focus()
      setOverviewFieldToFocus(null)
    })
    return () => cancelAnimationFrame(frame)
  }, [appearanceTab, overviewFieldToFocus])

  useEffect(() => {
    if (!settingsSearchTarget) return
    const frame = requestAnimationFrame(() => {
      const section = appearanceRef.current?.querySelector(`[data-search-section="${settingsSearchTarget}"]`)
      let parent = section?.parentElement?.closest('details')
      while (parent) {
        parent.open = true
        parent = parent.parentElement?.closest('details') ?? null
      }
      if (section instanceof HTMLDetailsElement) section.open = true
      section?.scrollIntoView({ block: 'nearest' })
      if (section instanceof HTMLDetailsElement) section.querySelector('summary')?.focus()
      setSettingsSearchTarget(null)
    })
    return () => cancelAnimationFrame(frame)
  }, [appearanceTab, settingsSearchTarget])

  const openManualEntry = () => {
    setError('')
    setManualOpen(true)
  }

  const createDatasetChartConfiguration = (source: Dataset, name?: string): ChartConfiguration => {
    const types = inferColumnTypes(source)
    const likelyTime = source.columns.find((column) => /år|year|datum|date/i.test(column))
    const x = likelyTime ?? source.columns.find((column) => types[column] !== 'number') ?? source.columns[0] ?? ''
    const numericColumns = source.columns.filter((column) => types[column] === 'number' && column !== x)
    const numeric = numericColumns[0] ?? source.columns.find((column) => types[column] === 'number') ?? source.columns[0] ?? ''
    const nonNumeric = source.columns.find((column) => column !== numeric && column !== x && types[column] !== 'number') ?? ''
    return {
      ...createInitialChartConfiguration(),
      chartType: 'line',
      xColumn: x,
      valueColumn: numeric,
      groupColumn: nonNumeric,
      aggregation: nonNumeric ? (numericColumns.length ? 'mean' : 'count') : 'none',
      title: suggestChartTitle('line', numeric || 'Värden', x),
      titleCustomized: false,
      subtitle: name ? `Sammanställning från ${name.replace(/\.[^.]+$/, '')}` : '',
      xLabel: x,
      yLabel: numeric,
    }
  }

  const setNewDataset = (next: Dataset, name?: string) => {
    const normalized = next.columns.reduce((current, column) => {
      const values = current.rows.map((row) => row[column]).filter((value) => value !== null)
      return isYearColumn(column, values)
        ? { ...current, rows: current.rows.map((row) => row[column] === null ? row : { ...row, [column]: String(row[column]).trim() }) }
        : current
    }, next)
    setDataset(normalized)
    const types = inferColumnTypes(normalized)
    setColumnTypes(types)
    setColumnFilters({})
    const id = createChartId()
    const config = createDatasetChartConfiguration(normalized, name)
    setChartTabs([{ id, name: 'Figur 1', config }])
    setActiveChartId(id)
    setRenamingChartId(null)
    applyChartConfiguration(config)
    setActiveTab('data')
  }

  const switchChart = (id: string) => {
    if (id === activeChartId) return
    const next = chartTabs.find((tab) => tab.id === id)
    if (!next) return
    const currentConfig = captureChartConfiguration()
    setChartTabs((current) => current.map((tab) =>
      tab.id === activeChartId ? { ...tab, config: currentConfig } : tab,
    ))
    setActiveChartId(id)
    applyChartConfiguration(next.config)
  }

  const addChart = () => {
    if (!dataset) return
    const id = createChartId()
    const config = createDatasetChartConfiguration(dataset)
    const currentConfig = captureChartConfiguration()
    let number = 1
    while (chartTabs.some((tab) => tab.name === `Figur ${number}`)) number += 1
    const next: ChartTab = { id, name: `Figur ${number}`, config }
    setChartTabs((current) => [
      ...current.map((tab) => tab.id === activeChartId ? { ...tab, config: currentConfig } : tab),
      next,
    ])
    setActiveChartId(id)
    applyChartConfiguration(config)
    setActiveTab('chart')
  }

  const duplicateChart = (sourceId: string) => {
    const source = chartTabs.find((tab) => tab.id === sourceId)
    if (!source) return
    const currentConfig = captureChartConfiguration()
    const config = cloneChartConfiguration(sourceId === activeChartId ? currentConfig : source.config)
    const id = createChartId()
    const next: ChartTab = { id, name: `${source.name} kopia`, config }
    setChartTabs((current) => [
      ...current.map((tab) => tab.id === activeChartId ? { ...tab, config: currentConfig } : tab),
      next,
    ])
    setActiveChartId(id)
    applyChartConfiguration(config)
    setActiveTab('chart')
  }

  const removeChart = (id: string) => {
    const index = chartTabs.findIndex((tab) => tab.id === id)
    if (index < 0 || !dataset) return
    const remaining = chartTabs.filter((tab) => tab.id !== id)
    setRenamingChartId(null)
    if (!remaining.length) {
      const nextId = createChartId()
      const config = createDatasetChartConfiguration(dataset)
      setChartTabs([{ id: nextId, name: 'Figur 1', config }])
      setActiveChartId(nextId)
      applyChartConfiguration(config)
    } else {
      setChartTabs(remaining)
      if (id === activeChartId) {
        const next = remaining[Math.min(index, remaining.length - 1)]
        setActiveChartId(next.id)
        applyChartConfiguration(next.config)
      }
    }
  }

  const beginChartRename = (tab: ChartTab) => {
    setChartNameDraft(tab.name)
    setRenamingChartId(tab.id)
  }

  const finishChartRename = (id: string) => {
    const name = chartNameDraft.trim() || chartTabs.find((tab) => tab.id === id)?.name || 'Figur'
    setChartTabs((current) => current.map((tab) => tab.id === id ? { ...tab, name } : tab))
    setRenamingChartId(null)
  }

  const openStudio = (withDemo = false) => {
    setScreen('studio')
    if (withDemo) setNewDataset(demoDataset)
  }

  const loadFile = async (file?: File) => {
    if (!file) return
    try {
      const extension = file.name.split('.').pop()?.toLowerCase()
      if (extension === 'csv' || extension === 'tsv' || extension === 'txt') {
        setNewDataset(parseDelimitedText(await file.text()), file.name)
      } else if (extension === 'xlsx') {
        setNewDataset(await parseExcelFile(file), file.name)
      } else {
        throw new Error('Välj en CSV- eller Excel-fil (.csv eller .xlsx).')
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Filen kunde inte läsas.')
    }
  }

  const onFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    void loadFile(event.target.files?.[0])
    event.target.value = ''
  }

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragging(false)
    void loadFile(event.dataTransfer.files[0])
  }

  const updateColumnType = (column: string, type: ColumnType) => {
    if (!dataset) return
    const invalidCount = dataset.rows.filter((row) => {
      const value = row[column]
      if (value === null || type === 'text') return false
      if (type === 'number') {
        const number = typeof value === 'number' ? value : Number(String(value).replace(',', '.'))
        return !Number.isFinite(number)
      }
      return Number.isNaN(new Date(String(value)).getTime())
    }).length
    const converted = convertColumn(dataset, column, type)
    setDataset(converted)
    setColumnTypes((current) => ({ ...current, [column]: type }))
    setColumnFilters((current) => Object.fromEntries(
      Object.entries(current).filter(([filteredColumn]) => filteredColumn !== column),
    ))
    if (column === valueColumn && type !== 'number') {
      const alternative = dataset.columns.find(
        (item) => item !== column && columnTypes[item] === 'number',
      )
      if (alternative) {
        setValueColumn(alternative)
        setYLabel(alternative)
        if (!titleCustomized) setTitle(suggestChartTitle(chartType, alternative, xColumn))
      } else setAggregation('count')
    }
    setError(
      invalidCount
        ? `${invalidCount} värden i "${column}" kunde inte tolkas och visas som tomma.`
        : '',
    )
  }

  const updateColumnFilter = (column: string, selectedKeys: string[] | undefined) => {
    setColumnFilters((current) => {
      const next = { ...current }
      if (selectedKeys === undefined) delete next[column]
      else next[column] = selectedKeys
      return next
    })
  }

  const selectChartType = (nextChartType: ChartOptionType) => {
    const type: ChartType = nextChartType === 'scatterRegression' ? 'scatter' : nextChartType
    setChartType(type)
    setShowRegression(nextChartType === 'scatterRegression')
    setSeriesPopup(null)
    setTitlePopup(null)
    if (!titleCustomized) setTitle(suggestChartTitle(type, valueColumn, xColumn))
  }

  const filteredRows = useMemo(
    () => dataset ? filterRows(dataset.rows, columnFilters) : EMPTY_ROWS,
    [dataset, columnFilters],
  )
  const columnFilterOptions = useMemo<Record<string, ColumnFilterOption[]>>(() => {
    if (!dataset) return {}
    const result: Record<string, ColumnFilterOption[]> = {}
    for (const column of dataset.columns) {
      const counts = new Map<string, ColumnFilterOption>()
      for (const row of dataset.rows) {
        const value: CellValue = row[column] ?? null
        const key = valueFilterKey(value)
        const option = counts.get(key)
        if (option) option.count += 1
        else counts.set(key, {
          key,
          label: value === null ? '(Tomma värden)' : String(value),
          count: 1,
        })
      }
      result[column] = [...counts.values()].sort((left, right) => {
        if (left.key === valueFilterKey(null)) return -1
        if (right.key === valueFilterKey(null)) return 1
        if (columnTypes[column] === 'number') {
          const leftNumber = Number(String(left.label).replace(',', '.'))
          const rightNumber = Number(String(right.label).replace(',', '.'))
          if (Number.isFinite(leftNumber) && Number.isFinite(rightNumber)) return leftNumber - rightNumber
        }
        return left.label.localeCompare(right.label, 'sv', { numeric: true, sensitivity: 'base' })
      })
    }
    return result
  }, [dataset, columnTypes])
  const activeColumnFilterCount = Object.keys(columnFilters).length
  const qualityWarnings = useMemo(
    () => dataset ? assessDataQuality(filteredRows, dataset.columns, columnTypes)
      .filter((item) => (item.totalCount > 0 && item.missingCount / item.totalCount >= 0.2) || item.outliers) : [],
    [dataset, filteredRows, columnTypes],
  )

  const excludeOutliers = (column: string, keys: string[]) => {
    const excluded = new Set(keys)
    setColumnFilters((current) => ({
      ...current,
      [column]: (current[column] ?? (columnFilterOptions[column] ?? []).map((option) => option.key))
        .filter((key) => !excluded.has(key)),
    }))
  }

  const formatPercent = (count: number, total: number) => {
    const percent = count / total * 100
    return percent > 0 && percent < 0.01 ? '<0,01' : percent.toLocaleString('sv-SE', { maximumFractionDigits: 2 })
  }

  const analyzedRows = useMemo(() => {
    if (!dataset || !xColumn || !valueColumn) return []
    return aggregateRows(filteredRows, xColumn, valueColumn, groupColumn, aggregation)
  }, [dataset, filteredRows, xColumn, valueColumn, groupColumn, aggregation])

  const numericColumns = dataset?.columns.filter((column) => columnTypes[column] === 'number') ?? []
  const availableValueOptions = aggregation === 'count' || !numericColumns.length
    ? dataset?.columns ?? []
    : numericColumns
  const distinctValueOptions = availableValueOptions.filter((column) => column !== xColumn)
  const valueOptions = distinctValueOptions.length ? distinctValueOptions : availableValueOptions
  const xColumnType = columnTypes[xColumn]
  const continuousX = columnTypes[xColumn] === 'number' || columnTypes[xColumn] === 'date'
  const timeX = columnTypes[xColumn] === 'date' || /år|year|datum|date/i.test(xColumn)
  const repeatedBarPositions = useMemo(
    () => hasRepeatedBarPositions(analyzedRows, xColumn, valueColumn, groupColumn, columnTypes[xColumn]),
    [analyzedRows, xColumn, valueColumn, groupColumn, columnTypes],
  )
  const recommendedCharts = new Set<ChartOptionType>()
  if (timeX) recommendedCharts.add('line')
  else if (continuousX) {
    recommendedCharts.add('scatter')
    recommendedCharts.add('scatterRegression')
  }
  else recommendedCharts.add('bar')
  if (aggregation === 'none' && numericColumns.includes(valueColumn)) {
    recommendedCharts.add('histogram')
    recommendedCharts.add('box')
  }
  const chartCategories: { label: string; types: ChartOptionType[] }[] = [
    { label: 'Jämföra kategorier och utveckling', types: ['bar', 'line', 'stack'] },
    { label: 'Samband mellan variabler', types: ['scatter', 'scatterRegression'] },
    { label: 'Fördelningar', types: ['histogram', 'box', 'pie'] },
  ]
  const stackError = useMemo(
    () => validateStack(analyzedRows, xColumn, valueColumn, groupColumn),
    [analyzedRows, xColumn, valueColumn, groupColumn],
  )
  const chartUnavailableReason = (type: ChartOptionType) => {
    if (type === 'bar' && repeatedBarPositions) return aggregation === 'none'
      ? 'Flera rader har samma axelvärde i en grupp. Välj en sammanfattning, till exempel medelvärde.'
      : 'Flera sammanfattningar hamnar på samma stapel. Kontrollera datatyperna för axel- och uppdelningsvariablerna.'
    if (type === 'scatterRegression' && columnTypes[xColumn] !== 'number') return 'Välj en numerisk x-variabel för att visa regressionslinjer.'
    if ((type === 'histogram' || type === 'box') && aggregation !== 'none') return 'Välj Visa alla värden för att använda den här diagramtypen.'
    if ((type === 'histogram' || type === 'box') && !numericColumns.includes(valueColumn)) return 'Välj en numerisk variabel för att visa en fördelning.'
    if (type === 'stack') return stackError
    return ''
  }
  const chartRows = chartType === 'histogram' || chartType === 'box' || chartType === 'pie'
    ? filteredRows
    : analyzedRows

  const plotData = useMemo(() => {
    if (!chartRows.length || !dataset || !valueColumn || (chartType === 'bar' && repeatedBarPositions) || (chartType === 'stack' && stackError)) return []
    const palette = palettes[paletteName] ?? palettes.ocean
    if (chartType === 'pie') {
      const { labels, values } = categoryCounts(chartRows, xColumn)
      if (!values.length) return []
      return [{ type: 'pie' as const, name: xColumn, uid: 'pie', labels, values, marker: { color: palette[0], colors: labels.map((_, index) => palette[index % palette.length]) }, textinfo: 'percent' as const, textposition: 'inside' as const, insidetextorientation: 'horizontal' as const, textfont: { color: 'rgba(0,0,0,0)' }, hoverinfo: 'none' as const, showlegend: showLegend, sort: false }]
    }
    const groups = groupColumn
      ? [...new Set(chartRows.map((row) => labelOf(row[groupColumn])))]
      : ['']
    const showLineMarkers = resolveLineMarkers(lineMarkerMode, groups.length)

    // Etiketter från Automatisk layout döljs om diagrammet senare blir för tätt.
    const pointCount = chartType === 'histogram' ? chartRows.length : chartRows.filter((row) => row[xColumn] !== null && getNumeric(row[valueColumn]) !== null).length
    const hideDenseLabels = automaticLabels && !shouldShowAutomaticLabels(chartType, groups.length, pointCount)

    return groups.map((group, index) => {
      const rows = chartRows.filter((row) => !groupColumn || labelOf(row[groupColumn]) === group)
      const name = group || valueColumn
      const style = seriesStyles[name]
      const color = resolveSeriesColor(style?.color, uniformSeriesColor, palette[index % palette.length])
      const { showLabels, labelFormat, decimals } = resolveLabelOptions(style, showValueLabels, sharedLabelOptions)
      const labels = showLabels && (!hideDenseLabels || style?.showLabels === true)
      const common = { name, uid: `series-${index}`, marker: { color }, showlegend: Boolean(groupColumn) && showLegend, hoverinfo: 'none' as const }

      if (chartType === 'histogram') {
        const values = rows.map((row) => getNumeric(row[valueColumn])).filter((value): value is number => value !== null)
        return {
          ...common,
          type: 'histogram' as const,
          ...(swapAxes ? { y: values, orientation: 'h' as const } : { x: values, orientation: 'v' as const }),
          opacity: groupColumn ? 0.72 : 0.88,
          marker: { color, line: { color, width: 1 } },
          textfont: { color: 'rgba(0,0,0,0)' },
          texttemplate: labels ? histogramLabelTemplate(labelFormat, decimals, swapAxes ? 'x' : 'y') : undefined,
          textposition: labels ? ('outside' as const) : undefined,
          cliponaxis: false,
        }
      }
      if (chartType === 'box') {
        const values = rows.map((row) => getNumeric(row[valueColumn])).filter((value): value is number => value !== null)
        return {
          ...common,
          type: 'box' as const,
          ...(swapAxes ? { x: values, orientation: 'h' as const } : { y: values, orientation: 'v' as const }),
          boxpoints: 'outliers' as const,
          marker: { color, size: 5 },
        }
      }

      const validRows = rows.filter((row) => row[xColumn] !== null && getNumeric(row[valueColumn]) !== null)
      const yearValues = validRows.map((row) => row[xColumn]).filter((value) => value !== null)
      const orderedRows = chartType === 'stack' || (chartType === 'line' && isYearColumn(xColumn, yearValues))
        ? [...validRows].sort((a, b) => String(a[xColumn]).localeCompare(String(b[xColumn]), 'sv', { numeric: true }))
        : validRows
      if (chartType === 'bar') {
        const values = orderedRows.map((row) => getNumeric(row[valueColumn]) as number)
        const categories = orderedRows.map((row) => xColumnType === 'text' ? String(row[xColumn]) : xColumnType === 'number' ? getNumeric(row[xColumn]) as number : row[xColumn] as string)
        return {
          ...common,
          type: 'bar' as const,
          x: swapAxes ? values : categories,
          y: swapAxes ? categories : values,
          orientation: swapAxes ? 'h' as const : 'v' as const,
          textfont: { color: 'rgba(0,0,0,0)' },
          text: labels ? values.map((value) => formatValueLabel(value, labelFormat, decimals)) : undefined,
          textposition: labels ? ('outside' as const) : undefined,
          cliponaxis: false,
        }
      }
      const values = orderedRows.map((row) => getNumeric(row[valueColumn]) as number)
      const categories = orderedRows.map((row) => xColumnType === 'text' ? String(row[xColumn]) : xColumnType === 'number' ? getNumeric(row[xColumn]) as number : row[xColumn] as string)
      return {
        ...common,
        type: 'scatter' as const,
        mode: chartType === 'line' || chartType === 'stack'
          ? (labels ? (showLineMarkers ? 'lines+markers+text' : 'lines+text') : (showLineMarkers ? 'lines+markers' : 'lines'))
          : (labels ? 'markers+text' : 'markers'),
        ...(chartType === 'stack' ? { stackgroup: 'total', orientation: swapAxes ? 'h' as const : 'v' as const } : {}),
        x: swapAxes ? values : categories,
        y: swapAxes ? categories : values,
        textfont: { color: 'rgba(0,0,0,0)' },
        text: labels ? values.map((value) => formatValueLabel(value, labelFormat, decimals)) : undefined,
        textposition: labels ? ('top center' as const) : undefined,
        line: { color, width: style?.width ?? lineWidth, dash: style?.dash ?? lineDash },
        marker: { color, size: chartType === 'line' && !showLineMarkers ? 0 : 8, line: { color: '#ffffff', width: 1.5 } },
      }
    })
  }, [chartRows, dataset, valueColumn, paletteName, uniformSeriesColor, showLegend, groupColumn, chartType, xColumn, xColumnType, lineDash, lineMarkerMode, lineWidth, showValueLabels, seriesStyles, automaticLabels, sharedLabelOptions, swapAxes, repeatedBarPositions, stackError])

  const originalXLabel = chartType === 'histogram'
    ? histogramXLabel ?? valueColumn
    : chartType === 'box'
      ? boxXLabel ?? (groupColumn || 'Värde')
      : xLabel
  const originalYLabel = chartType === 'histogram' ? histogramYLabel ?? 'Antal' : yLabel
  const currentXLabel = swapAxes ? originalYLabel : originalXLabel
  const currentYLabel = swapAxes ? originalXLabel : originalYLabel
  const updateOriginalXLabel = (value: string) => {
    if (chartType === 'histogram') setHistogramXLabel(value)
    else if (chartType === 'box') setBoxXLabel(value)
    else setXLabel(value)
  }
  const updateOriginalYLabel = (value: string) => {
    if (chartType === 'histogram') setHistogramYLabel(value)
    else setYLabel(value)
  }
  const titleMargin = Math.max(66, Math.ceil(titleSize * 1.35 + (subtitle ? subtitleSize * 1.35 : 0) + 22))
  const exportSize = resolveExportSize(exportFormat, customExportWidth, customExportHeight)
  const previewGraphWidth = plotSize.width > 1 ? plotSize.width + 86 : mobile ? 350 : 720
  const chartHeight = Math.round(previewGraphWidth * exportSize.height / exportSize.width)

  const titleAnnotations = useCallback((bounds: ChartBounds) => {
    const position = (custom: ChartPoint | null, top: number) =>
      canvasToPaper(custom ?? { x: 0.02, y: top / bounds.height }, bounds)
    return [
      { text: safeText(title), ...position(titlePosition, 10), xanchor: titleCentered ? 'center' as const : 'left' as const, font: { family: fontFamily, size: titleSize, color: titleColor, weight: titleBold ? 'bold' as const : 'normal' as const, style: titleItalic ? 'italic' as const : 'normal' as const } },
      { text: safeText(subtitle), ...position(subtitlePosition, 10 + (title ? titleSize * 1.35 : 0)), xanchor: subtitleCentered ? 'center' as const : 'left' as const, font: { family: fontFamily, size: subtitleSize, color: subtitleColor, weight: subtitleBold ? 'bold' as const : 'normal' as const, style: subtitleItalic ? 'italic' as const : 'normal' as const } },
    ].map((annotation) => ({
      ...annotation, xref: 'paper' as const, yref: 'paper' as const,
      yanchor: 'top' as const, showarrow: false, captureevents: true,
    }))
  }, [title, titlePosition, titleCentered, titleSize, titleColor, titleBold, titleItalic, subtitle, subtitlePosition, subtitleCentered, subtitleSize, subtitleColor, subtitleBold, subtitleItalic, fontFamily])

  const layout = useMemo(() => {
    const annotations = textBoxes.map((box) => ({
      text: safeText(box.text).replace(/\n/g, '<br>'),
      xref: 'paper' as const,
      yref: 'paper' as const,
      x: box.x / 100,
      y: box.y / 100,
      showarrow: false,
      xanchor: 'left' as const,
      yanchor: 'bottom' as const,
      captureevents: true,
      font: { family: fontFamily, size: box.size, color: box.color },
    }))
    const [min, max] = yLimits
    const limits = min !== null || max !== null
      ? { range: [min, max] as AxisLimits, autorange: min === null ? 'min' as const : max === null ? 'max' as const : false as const }
      : { autorange: true as const }
    const ticks = yTickValues
      ? { tickmode: 'array' as const, tickvals: yTickValues, ...(yTickLabels ? { ticktext: yTickLabels } : {}) }
      : {}

    return {
      autosize: true,
      height: chartHeight,
      paper_bgcolor: backgroundColor,
      plot_bgcolor: backgroundColor,
      separators: ', ',
      font: { family: fontFamily, color: '#68736f', size: 12 },
      annotations: [...annotations, ...titleAnnotations(chartBounds), ...(chartType === 'pie' ? [] : [
        { name: 'xtitle', position: xTitlePosition, text: currentXLabel, textangle: 0 },
        { name: 'ytitle', position: yTitlePosition, text: currentYLabel, textangle: -90 },
      ]).flatMap(({ position, text, ...annotation }) => position && text ? [{
        ...annotation,
        ...canvasToPaper(position, chartBounds),
        text: safeText(text),
        xref: 'paper' as const,
        yref: 'paper' as const,
        xanchor: 'center' as const,
        yanchor: 'middle' as const,
        showarrow: false,
        captureevents: true,
        font: { family: fontFamily, size: 14, color: axisTitleColor },
      }] : []), ...labelPositions.map((label) => ({
        name: `value:${label.key}`,
        text: safeText(label.text),
        xref: 'paper' as const,
        yref: 'paper' as const,
        x: label.x + (labelOffsets[label.key]?.x ?? 0),
        y: label.y + (labelOffsets[label.key]?.y ?? 0),
        xanchor: 'center' as const,
        yanchor: 'middle' as const,
        showarrow: false,
        editable: false,
        captureevents: true,
        ...(label.background ? { bgcolor: label.background } : {}),
        font: { family: fontFamily, size: 12, color: label.background ? contrastColor(label.background) : seriesStyles[label.name]?.labelColor ?? valueLabelColor },
      }))],
      dragmode: false as const,
      xaxis: {
        visible: chartType !== 'pie',
        ...(!swapAxes && chartType !== 'histogram' && chartType !== 'box' && columnTypes[xColumn] === 'text' ? { type: 'category' as const } : {}),
        fixedrange: true,
        title: {
          text: safeText(currentXLabel),
          font: { color: xTitlePosition ? 'rgba(0,0,0,0)' : axisTitleColor },
        },
        showgrid: swapAxes,
        gridcolor: '#edf0ed',
        zeroline: false,
        linecolor: '#e7ebe8',
        tickfont: { color: axisTickColor },
        ...(!swapAxes ? ticks : {}),
        ...(swapAxes ? limits : {}),
      },
      yaxis: {
        visible: chartType !== 'pie',
        ...(swapAxes && chartType !== 'histogram' && chartType !== 'box' && columnTypes[xColumn] === 'text' ? { type: 'category' as const } : {}),
        fixedrange: true,
        title: { text: safeText(currentYLabel), font: { color: yTitlePosition ? 'rgba(0,0,0,0)' : axisTitleColor } },
        showgrid: !swapAxes,
        gridcolor: '#edf0ed',
        zeroline: false,
        linecolor: '#e7ebe8',
        tickfont: { color: axisTickColor },
        ...(swapAxes ? ticks : {}),
        ...(!swapAxes ? limits : {}),
      },
      showlegend: showLegend,
      legend: {
        orientation: 'h' as const,
        ...(legendPosition ? { ...canvasToPaper(legendPosition, chartBounds), xanchor: 'left' as const, yanchor: 'top' as const } : { y: -0.22, x: 0 }),
        itemclick: false as const,
        itemdoubleclick: false as const,
      },
      margin: { t: titleMargin, r: 28, b: 76, l: 58 },
      barmode: 'group' as const,
      bargap: (10 - barThickness) * 0.08,
      boxmode: 'group' as const,
      images: images.map((image) => ({
          source: image.source,
          xref: 'paper' as const,
          yref: 'paper' as const,
          x: image.x / 100,
          y: image.y / 100,
          sizex: image.size / 100,
          sizey: image.size / 100 * plotSize.width / plotSize.height * image.height / image.width * 100,
          xanchor: 'center' as const,
          yanchor: 'top' as const,
          sizing: 'contain' as const,
          opacity: 1,
          layer: 'above' as const,
        })),
    }
  }, [fontFamily, textBoxes, titleAnnotations, chartBounds, labelPositions, labelOffsets, legendPosition, xTitlePosition, yTitlePosition, valueLabelColor, seriesStyles, axisTitleColor, axisTickColor, backgroundColor, currentXLabel, currentYLabel, yLimits, yTickValues, yTickLabels, showLegend, barThickness, images, plotSize, titleMargin, chartHeight, swapAxes, chartType, columnTypes, xColumn])

  // Nya dataarrayer låter Plotly räkna om axlarna vid layoutändringar.
  const displayData = useMemo(() => {
    void layout
    const data: Data[] = plotData.map((trace) => ({
      ...trace,
      ...('x' in trace ? { x: [...trace.x] } : {}),
      ...('y' in trace ? { y: [...trace.y] } : {}),
    }))
    if (chartType === 'pie' && data.length) {
      data.push({ type: 'scatter', mode: 'markers', x: [], y: [], name: '', uid: 'geometry', marker: { color: 'rgba(0,0,0,0)', size: 0, line: { color: '#ffffff', width: 0 } }, showlegend: false, hoverinfo: 'none' })
    }
    if (chartType === 'scatter' && showRegression && columnTypes[xColumn] === 'number') {
      const groups = groupColumn ? [...new Set(chartRows.map((row) => labelOf(row[groupColumn])))] : ['']
      for (const [index, group] of groups.entries()) {
        const fit = regressionLine(chartRows.filter((row) => !groupColumn || labelOf(row[groupColumn]) === group), xColumn, valueColumn)
        if (!fit) continue
        const color = plotData[index]?.marker.color ?? '#176b68'
        data.push({ type: 'scatter', mode: 'lines', name: '', uid: `regression-${index}`, x: swapAxes ? fit.y : fit.x, y: swapAxes ? fit.x : fit.y, line: { color, width: 2, dash: 'dash' }, marker: { color, size: 0, line: { color: '#ffffff', width: 0 } }, showlegend: false, hoverinfo: 'none' })
      }
    }
    return data
  }, [plotData, layout, chartType, showRegression, columnTypes, xColumn, chartRows, groupColumn, valueColumn, swapAxes])

  useEffect(() => {
    if (!plotData.length) chartRef.current = null
  }, [plotData])

  const measureChart = useCallback(() => {
    cancelAnimationFrame(measureFrame.current)
    measureFrame.current = requestAnimationFrame(() => {
      const graph = chartRef.current
      const card = chartCardRef.current
      const plot = graph?.querySelector('.nsewdrag')
      if (!graph || !card || !plot) return
      const bounds = plot.getBoundingClientRect()
      if (!bounds.width || !bounds.height) return
      const graphBounds = graph.getBoundingClientRect()
      const geometry = { width: graphBounds.width, height: graphBounds.height, plotLeft: bounds.left - graphBounds.left, plotTop: bounds.top - graphBounds.top, plotWidth: bounds.width, plotHeight: bounds.height }
      setChartBounds((current) => JSON.stringify(current) === JSON.stringify(geometry) ? current : geometry)
      setPlotSize((current) => current.width === bounds.width && current.height === bounds.height ? current : { width: bounds.width, height: bounds.height })
      const cardBounds = card.getBoundingClientRect()
      const origin = { left: graphBounds.left - cardBounds.left - card.clientLeft, top: graphBounds.top - cardBounds.top - card.clientTop }
      setGuideOrigin((current) => current.left === origin.left && current.top === origin.top ? current : origin)
      graph.querySelectorAll('.annotation[data-index]').forEach((annotation) => {
        const index = Number(annotation.getAttribute('data-index'))
        const isValueLabel = (graph as HTMLElement & { layout?: { annotations?: { name?: string }[] } }).layout?.annotations?.[index]?.name?.startsWith('value:') ?? false
        annotation.classList.toggle('value-label-annotation', isValueLabel)
        annotation.classList.toggle('title-annotation', index >= textBoxCountRef.current && index < textBoxCountRef.current + 2)
      })
      const rects = Array.from(graph.querySelectorAll('.imagelayer image'), (element) => {
        const rect = element.getBoundingClientRect()
        return { left: rect.left - cardBounds.left, top: rect.top - cardBounds.top, width: rect.width, height: rect.height }
      })
      setImageRects((current) => JSON.stringify(current) === JSON.stringify(rects) ? current : rects)
      const textRects = Array.from(graph.querySelectorAll('.annotation[data-index]')).flatMap((element) => {
        const index = Number(element.getAttribute('data-index'))
        const id = index < textBoxIdsRef.current.length ? `box:${textBoxIdsRef.current[index]}`
          : index === textBoxIdsRef.current.length ? 'title'
            : index === textBoxIdsRef.current.length + 1 ? 'subtitle' : ''
        if (!id) return []
        const rect = element.getBoundingClientRect()
        return [{ id, rect: { x: rect.left - graphBounds.left, y: rect.top - graphBounds.top, width: rect.width, height: rect.height } }]
      })
      setTextRects((current) => JSON.stringify(current) === JSON.stringify(textRects) ? current : textRects)
      try {
        const labels = measureChartLabels(graph, fontFamilyRef.current).map((label) => ({
          ...label, x: Math.round(label.x * 10000) / 10000, y: Math.round(label.y * 10000) / 10000,
        }))
        setLabelPositions((current) => JSON.stringify(current) === JSON.stringify(labels) ? current : labels)
      } catch {
        setError('Värdeetiketterna kunde inte placeras. Försök igen.')
      }
    })
  }, [])

  useEffect(() => () => cancelAnimationFrame(measureFrame.current), [])
  useEffect(() => () => textDragCleanup.current?.(), [])
  useEffect(() => {
    fontFamilyRef.current = fontFamily
    textBoxCountRef.current = textBoxes.length
    textBoxIdsRef.current = textBoxes.map((box) => box.id)
    measureChart()
  }, [images, fontFamily, textBoxes, measureChart])
  useEffect(() => {
    const resize = () => setMobile(window.innerWidth <= 680)
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])
  useEffect(() => {
    if (activeTab !== 'chart' || !dataset) return
    const frame = requestAnimationFrame(() => window.dispatchEvent(new Event('resize')))
    return () => cancelAnimationFrame(frame)
  }, [activeTab, dataset, analysisSidebarCollapsed, appearanceSidebarCollapsed])
  useEffect(() => {
    const update = (event: KeyboardEvent) => setMultiSelectModifier(event.ctrlKey || event.metaKey)
    const clear = () => setMultiSelectModifier(false)
    window.addEventListener('keydown', update)
    window.addEventListener('keyup', update)
    window.addEventListener('blur', clear)
    return () => {
      window.removeEventListener('keydown', update)
      window.removeEventListener('keyup', update)
      window.removeEventListener('blur', clear)
    }
  }, [])

  const textElementId = (index: number) => index >= 0 && index < textBoxes.length
    ? `box:${textBoxes[index].id}`
    : index === textBoxes.length ? 'title' : index === textBoxes.length + 1 ? 'subtitle' : ''

  const layoutRectangles = () => {
    const graph = chartRef.current
    if (!graph) return []
    const canvas = graph.getBoundingClientRect()
    const local = (element: Element): LayoutRect => {
      const rect = element.getBoundingClientRect()
      return { x: rect.left - canvas.left, y: rect.top - canvas.top, width: rect.width, height: rect.height }
    }
    const texts = Array.from(graph.querySelectorAll('.annotation[data-index]'), (element) => {
      const id = textElementId(Number(element.getAttribute('data-index')))
      return { id, rect: local(element) }
    }).filter((item) => item.id)
    const imageElements = Array.from(graph.querySelectorAll('.imagelayer image')).flatMap((element, index) => {
      const image = images[index]
      if (!image) return []
      const rect = local(element)
      return [{ id: `image:${image.id}`, rect: { ...rect, height: rect.width * image.height / image.width } }]
    })
    return [...texts, ...imageElements]
  }

  const textPositions = () => {
    const titles = titleAnnotations(chartBounds)
    const rects = layoutRectangles()
    return {
      title: titlePosition ?? paperToCanvas(titles[0], chartBounds),
      subtitle: subtitlePosition ?? paperToCanvas(titles[1], chartBounds),
      titleCentered,
      subtitleCentered,
      titleWidth: rects.find((item) => item.id === 'title')?.rect.width ?? 0,
      subtitleWidth: rects.find((item) => item.id === 'subtitle')?.rect.width ?? 0,
      boxes: textBoxes,
      images,
    }
  }

  const moveTexts = (ids: string[], dx: number, dy: number, initial: ReturnType<typeof textPositions>) => {
    if (ids.includes('title')) {
      const moved = moveTitlePosition(initial.title, initial.titleCentered, initial.titleWidth, dx, dy, chartBounds)
      setTitleCentered(moved.centered)
      setTitlePosition(moved.position)
    }
    if (ids.includes('subtitle')) {
      const moved = moveTitlePosition(initial.subtitle, initial.subtitleCentered, initial.subtitleWidth, dx, dy, chartBounds)
      setSubtitleCentered(moved.centered)
      setSubtitlePosition(moved.position)
    }
    setTextBoxes((current) => current.map((box) => {
      if (!ids.includes(`box:${box.id}`)) return box
      const start = initial.boxes.find((item) => item.id === box.id)
      return start ? { ...box, x: start.x + dx / chartBounds.plotWidth * 100, y: start.y - dy / chartBounds.plotHeight * 100 } : box
    }))
    setImages((current) => current.map((image) => {
      if (!ids.includes(`image:${image.id}`)) return image
      const start = initial.images.find((item) => item.id === image.id)
      return start ? { ...image, x: start.x + dx / chartBounds.plotWidth * 100, y: start.y - dy / chartBounds.plotHeight * 100 } : image
    }))
  }

  const centerTexts = (selection: string[], axis: 'x' | 'y') => {
    const ids = expandTextSelection(selection, textGroups)
    const bounds = unionRects(layoutRectangles().filter((item) => ids.includes(item.id)).map((item) => item.rect))
    if (!bounds) {
      setError('Det valda objektet kan inte placeras. Kontrollera att det är synligt i figuren.')
      return
    }
    if (axis === 'x' && ids.length === 1 && (ids[0] === 'title' || ids[0] === 'subtitle')) {
      const positions = textPositions()
      if (ids[0] === 'title') {
        setTitlePosition({ ...positions.title, x: 0.5 })
        setTitleCentered(true)
      } else {
        setSubtitlePosition({ ...positions.subtitle, x: 0.5 })
        setSubtitleCentered(true)
      }
      return
    }
    const dx = axis === 'x' ? chartBounds.width / 2 - (bounds.x + bounds.width / 2) : 0
    const dy = axis === 'y' ? chartBounds.height / 2 - (bounds.y + bounds.height / 2) : 0
    moveTexts(ids, dx, dy, textPositions())
  }

  const selectLayoutObject = (id: string, additive: boolean, clientX: number, clientY: number) => {
    const clicked = expandTextSelection([id], textGroups)
    const selection = additive
      ? clicked.every((item) => selectedTexts.includes(item))
        ? selectedTexts.filter((item) => !clicked.includes(item))
        : [...new Set([...selectedTexts, ...clicked])]
      : clicked
    setSelectedTexts(selection)
    setSelectedImage(selection.length === 1 && selection[0].startsWith('image:') ? selection[0].slice(6) : null)
    setSeriesPopup(null)
    setTitlePopup(null)
    setElementPopup(selection.length ? { id, x: clientX, top: clientY, bottom: clientY } : null)
  }

  const annotationName = (annotation: Element | null): string => {
    if (!annotation) return ''
    const graph = chartRef.current as (HTMLElement & { layout?: { annotations?: { name?: string }[] } }) | null
    return graph?.layout?.annotations?.[Number(annotation.getAttribute('data-index'))]?.name ?? ''
  }

  // Axeltitlar, teckenförklaring och värdeetiketter flyttas var för sig utan markering eller gruppering.
  const startElementDrag = (event: ReactPointerEvent<HTMLDivElement>, target: Element) => {
    const graph = chartRef.current
    if (!graph) return
    const annotation = target.closest('.annotation[data-index]')
    const name = annotationName(annotation)
    const legend = target.closest('.legend')
    const nativeTitle = target.closest('.xtitle, .ytitle')
    const axis = name === 'xtitle' || nativeTitle?.classList.contains('xtitle') ? 'x'
      : name === 'ytitle' || nativeTitle?.classList.contains('ytitle') ? 'y' : null
    const labelKey = name.startsWith('value:') ? name.slice(6) : ''
    const element = annotation ?? legend?.querySelector('.bg') ?? nativeTitle
    if (!element || !(legend || axis || labelKey)) return
    const canvas = graph.getBoundingClientRect()
    const rect = element.getBoundingClientRect()
    if (!canvas.width || !canvas.height) return
    // Förhindrar att Plotly reagerar på musnedtryckningen och att text markeras.
    event.preventDefault()
    event.stopPropagation()
    setSeriesPopup(null)
    setTitlePopup(null)
    setElementPopup(null)
    const card = event.currentTarget
    const pointerId = event.pointerId
    const startX = event.clientX
    const startY = event.clientY
    const offset = labelOffsets[labelKey] ?? { x: 0, y: 0 }
    const initialPosition = legend ? legendPosition : axis === 'x' ? xTitlePosition : yTitlePosition
    const restore = () => {
      if (legend) setLegendPosition(initialPosition)
      else if (axis === 'x') setXTitlePosition(initialPosition)
      else if (axis === 'y') setYTitlePosition(initialPosition)
      else setLabelOffsets((current) => ({ ...current, [labelKey]: offset }))
    }
    const moveBy = (dx: number, dy: number) => {
      const x = Math.max(canvas.left - rect.left, Math.min(dx, canvas.right - rect.right))
      const y = Math.max(canvas.top - rect.top, Math.min(dy, canvas.bottom - rect.bottom))
      if (labelKey) {
        setLabelOffsets((current) => ({ ...current, [labelKey]: { x: offset.x + x / chartBounds.plotWidth, y: offset.y - y / chartBounds.plotHeight } }))
        return
      }
      const anchorX = legend ? 0 : rect.width / 2
      const anchorY = legend ? 0 : rect.height / 2
      const position = { x: (rect.left - canvas.left + anchorX + x) / canvas.width, y: (rect.top - canvas.top + anchorY + y) / canvas.height }
      if (legend) setLegendPosition(position)
      else if (axis === 'x') setXTitlePosition(position)
      else setYTitlePosition(position)
    }
    textDragCleanup.current?.()
    let moved = false
    const move = (pointer: PointerEvent) => {
      if (pointer.pointerId !== pointerId) return
      const dx = pointer.clientX - startX
      const dy = pointer.clientY - startY
      if (!moved && Math.hypot(dx, dy) < 3) return
      if (!moved) {
        moved = true
        card.setPointerCapture(pointerId)
      }
      moveBy(dx, dy)
    }
    const cleanup = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', finish)
      textDragCleanup.current = null
    }
    const finish = (pointer: PointerEvent) => {
      if (pointer.pointerId !== pointerId) return
      cleanup()
      if (!moved) return
      if (pointer.type === 'pointercancel') restore()
      if (card.hasPointerCapture(pointerId)) card.releasePointerCapture(pointerId)
      suppressChartClick.current = true
      window.setTimeout(() => { suppressChartClick.current = false }, 0)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', finish)
    window.addEventListener('pointercancel', finish)
    textDragCleanup.current = cleanup
  }

  const hasMovedElements = Boolean(legendPosition || xTitlePosition || yTitlePosition || Object.keys(labelOffsets).length)
  const resetElementPositions = () => {
    setLegendPosition(null)
    setXTitlePosition(null)
    setYTitlePosition(null)
    setLabelOffsets({})
  }

  const startTextDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !(event.target instanceof Element) || popupRef.current?.contains(event.target)) return
    const annotation = event.target.closest('.annotation[data-index]')
    const id = annotation ? textElementId(Number(annotation.getAttribute('data-index'))) : ''
    if (!id) {
      startElementDrag(event, event.target)
      return
    }
    if (event.ctrlKey || event.metaKey) return
    if (id.startsWith('box:')) {
      setSeriesPopup(null)
      setTitlePopup(null)
    }
    const ids = expandTextSelection([id], textGroups)
    const rects = layoutRectangles()
    const bounds = unionRects(rects.filter((item) => ids.includes(item.id)).map((item) => item.rect))
    if (!bounds) return
    event.stopPropagation()
    const card = event.currentTarget
    const pointerId = event.pointerId
    const startX = event.clientX
    const startY = event.clientY
    const initial = textPositions()
    const others = rects.filter((item) => !ids.includes(item.id)).map((item) => item.rect)
    textDragCleanup.current?.()
    let moved = false
    const move = (pointer: PointerEvent) => {
      if (pointer.pointerId !== pointerId) return
      const dx = pointer.clientX - startX
      const dy = pointer.clientY - startY
      if (!moved && Math.hypot(dx, dy) < 3) return
      if (!moved) {
        moved = true
        card.setPointerCapture(pointerId)
        setSeriesPopup(null)
        setTitlePopup(null)
      }
      const snapped = snapEnabled && !pointer.altKey
        ? snapMovement(bounds, dx, dy, others, chartBounds.width, chartBounds.height)
        : { dx, dy, guides: [] }
      setLayoutGuides(snapped.guides)
      moveTexts(ids, snapped.dx, snapped.dy, initial)
    }
    const cleanup = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', finish)
      textDragCleanup.current = null
    }
    const finish = (pointer: PointerEvent) => {
      if (pointer.pointerId !== pointerId) return
      cleanup()
      if (moved) {
        if (pointer.type === 'pointercancel') moveTexts(ids, 0, 0, initial)
        if (card.hasPointerCapture(pointerId)) card.releasePointerCapture(pointerId)
        suppressChartClick.current = true
        window.setTimeout(() => { suppressChartClick.current = false }, 0)
      }
      setLayoutGuides([])
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', finish)
    window.addEventListener('pointercancel', finish)
    textDragCleanup.current = cleanup
  }

  const startImageDrag = (event: ReactPointerEvent<HTMLElement>, image: ChartImage, handle: ImageHandle) => {
    event.preventDefault()
    event.stopPropagation()
    setSeriesPopup(null)
    setTitlePopup(null)
    if (handle === 'move') {
      selectLayoutObject(`image:${image.id}`, event.ctrlKey || event.metaKey, event.clientX, event.clientY)
      if (event.ctrlKey || event.metaKey) return
    }
    const target = event.currentTarget
    target.setPointerCapture(event.pointerId)
    const startX = event.clientX
    const startY = event.clientY
    const rects = layoutRectangles()
    const imageId = `image:${image.id}`
    const ids = handle === 'move' ? expandTextSelection([imageId], textGroups) : [imageId]
    const initial = textPositions()
    const bounds = unionRects(rects.filter((item) => ids.includes(item.id)).map((item) => item.rect))
    const others = rects.filter((item) => !ids.includes(item.id)).map((item) => item.rect)
    const move = (pointer: PointerEvent) => {
      let offsetX = pointer.clientX - startX
      let offsetY = pointer.clientY - startY
      if (handle === 'move' && bounds && snapEnabled && !pointer.altKey) {
        const snapped = snapMovement(bounds, offsetX, offsetY, others, chartBounds.width, chartBounds.height)
        offsetX = snapped.dx
        offsetY = snapped.dy
        setLayoutGuides(snapped.guides)
      } else setLayoutGuides([])
      const dx = offsetX / plotSize.width * 100
      const dy = offsetY / plotSize.height * 100
      if (handle === 'move') {
        moveTexts(ids, offsetX, offsetY, initial)
        return
      }
      const round = (value: number) => Math.round(value * 10) / 10
      const verticalDelta = dy * plotSize.height / plotSize.width * image.width / image.height
      const change = handle === 'left' ? -dx : handle === 'top' ? -verticalDelta : handle === 'bottom' ? verticalDelta : dx
      const size = round(Math.max(1, Math.min(200, image.size + change)))
      const sizeChange = size - image.size
      setImages((current) => current.map((item) => {
        if (item.id !== image.id) return item
        return {
          ...item,
          size,
          x: round(image.x + (handle === 'left' ? -sizeChange / 2 : handle === 'right' || handle === 'corner' ? sizeChange / 2 : 0)),
          y: round(image.y + (handle === 'top' ? sizeChange * plotSize.width / plotSize.height * image.height / image.width : 0)),
        }
      }))
    }
    const finish = () => {
      setLayoutGuides([])
      target.removeEventListener('pointermove', move)
      target.removeEventListener('pointerup', finish)
      target.removeEventListener('pointercancel', finish)
    }
    target.addEventListener('pointermove', move)
    target.addEventListener('pointerup', finish)
    target.addEventListener('pointercancel', finish)
  }

  const activeSeries = plotData.find((trace) => trace.name === selectedSeries)?.name ?? plotData[0]?.name

  const renderSeriesControls = (name: string, compact = false) => {
    const trace = plotData.find((item) => item.name === name)
    if (!trace) return null
    const defaultLabelOptions = { ...sharedLabelOptions, showLabels: showValueLabels }
    return <SeriesControls name={name} chartType={chartType} color={trace.marker.color} style={seriesStyles[name]} defaultDash={lineDash} defaultWidth={lineWidth} defaultLabelOptions={defaultLabelOptions} defaultLabelColor={valueLabelColor} compact={compact} onChange={(update) => updateSeriesStyle(name, update)} />
  }

  const renderTitleStyleControls = (kind: TitleKind) => kind === 'title'
    ? <TitleStyleControls kind={kind} size={titleSize} bold={titleBold} italic={titleItalic} color={titleColor} onSizeChange={setTitleSize} onBoldChange={setTitleBold} onItalicChange={setTitleItalic} onColorChange={setTitleColor} />
    : <TitleStyleControls kind={kind} size={subtitleSize} bold={subtitleBold} italic={subtitleItalic} color={subtitleColor} onSizeChange={setSubtitleSize} onBoldChange={setSubtitleBold} onItalicChange={setSubtitleItalic} onColorChange={setSubtitleColor} />

  const resetTitlePosition = (kind: TitleKind) => {
    const ids = expandTextSelection([kind], textGroups)
    if (ids.length > 1) {
      const initial = textPositions()
      const original = kind === 'title' ? initial.title : initial.subtitle
      const centeredWidth = kind === 'title'
        ? initial.titleCentered ? initial.titleWidth : 0
        : initial.subtitleCentered ? initial.subtitleWidth : 0
      const defaultY = kind === 'title' ? 10 : 10 + (title ? titleSize * 1.35 : 0)
      moveTexts(ids, (0.02 - original.x) * chartBounds.width + centeredWidth / 2, defaultY - original.y * chartBounds.height, initial)
    }
    if (kind === 'title') {
      setTitlePosition(null)
      setTitleCentered(false)
    } else {
      setSubtitlePosition(null)
      setSubtitleCentered(false)
    }
  }

  const titleResetButton = (kind: TitleKind) => {
    const name = kind === 'title' ? 'rubrikens' : 'underrubrikens'
    return <button type="button" className="icon-button title-reset" aria-label={`Återställ ${name} placering`} title={`Återställ ${name} placering`} disabled={kind === 'title' ? !titlePosition : !subtitlePosition} onClick={() => resetTitlePosition(kind)}><RotateCcw size={15} /></button>
  }

  const centerTextButtons = (id: string, label: string) => <>
    <button type="button" className="icon-button title-reset" aria-label={`Centrera ${label} vågrätt`} title={`Centrera ${label} vågrätt`} onClick={() => centerTexts([id], 'x')}><AlignHorizontalJustifyCenter size={15} /></button>
    <button type="button" className="icon-button title-reset" aria-label={`Centrera ${label} lodrätt`} title={`Centrera ${label} lodrätt`} onClick={() => centerTexts([id], 'y')}><AlignVerticalJustifyCenter size={15} /></button>
  </>

  const removeTextBox = (id: string) => {
    const key = `box:${id}`
    setTextBoxes((current) => current.filter((item) => item.id !== id))
    setSelectedTexts((current) => current.filter((item) => item !== key))
    setTextGroups((current) => current.map((group) => group.filter((item) => item !== key)).filter((group) => group.length > 1))
  }

  const removeImage = (id: string) => {
    const key = `image:${id}`
    setImages((current) => current.filter((item) => item.id !== id))
    setSelectedTexts((current) => current.filter((item) => item !== key))
    setTextGroups((current) => current.map((group) => group.filter((item) => item !== key)).filter((group) => group.length > 1))
    setSelectedImage(null)
    setElementPopup(null)
  }

  const missingCellCount = dataset
    ? dataset.rows.reduce(
        (total, row) => total + dataset.columns.filter((column) => row[column] === null).length,
        0,
      )
    : 0
  const rowsForPreview = filteredRows.slice(0, 7)

  const applyAutomaticLayout = () => {
    const count = chartType === 'histogram' ? filteredRows.length : chartRows.filter((row) => row[xColumn] !== null && getNumeric(row[valueColumn]) !== null).length
    const labels = shouldShowAutomaticLabels(chartType, plotData.length, count)
    setTitlePosition({ x: 0.5, y: 10 / chartBounds.height })
    setTitleCentered(true)
    setTitleSize(24)
    setTitleBold(true)
    setTitleItalic(false)
    setSubtitlePosition({ x: 0.5, y: (10 + (title ? 24 * 1.35 : 0)) / chartBounds.height })
    setSubtitleCentered(true)
    setSubtitleSize(16)
    setTitleColor('#18334d')
    setSubtitleColor('#4c667d')
    setBackgroundColor('#eaf2fa')
    setPaletteName('blue')
    setUniformSeriesColor(null)
    setShowValueLabels(labels)
    setAutomaticLabels(true)
    setSharedLabelOptions({ showLabels: labels, labelFormat: 'number', decimals: 1 })
    setSeriesStyles((current) => Object.fromEntries(Object.entries(current).map(([name, style]) => [name, { ...style, color: undefined, showLabels: undefined }])))
    setLineMarkerMode('automatic')
    resetElementPositions()
  }

  const exportChart = async () => {
    if (activeTab !== 'chart') {
      setError('Öppna fliken Diagram innan du exporterar en figur.')
      return
    }
    if (chartType === 'bar' && repeatedBarPositions) {
      setError(chartUnavailableReason('bar'))
      return
    }
    if (!exportSize.valid) {
      setError('Ange en bredd och höjd mellan 300 och 5 000 pixlar för eget format.')
      return
    }
    if (!chartRef.current) {
      setError('Diagrammet laddas fortfarande. Prova att exportera igen om en liten stund.')
      return
    }
    try {
      const { default: Plotly } = await import('plotly.js-dist-min')
      const previewRects = layoutRectangles()
      const previewBounds = chartRef.current.getBoundingClientRect()
      const viewportWidth = Math.round(previewBounds.width)
      const viewportHeight = Math.round(previewBounds.height)
      if (!viewportWidth || !viewportHeight) throw new Error('Diagrammets storlek kunde inte mätas.')
      const exportNode = document.createElement('div')
      exportNode.style.cssText = `position:fixed;left:-10000px;top:0;width:${viewportWidth}px;height:${viewportHeight}px`
      document.body.append(exportNode)
      try {
        await Plotly.newPlot(exportNode, structuredClone(displayData), { ...layout, width: viewportWidth, height: viewportHeight, autosize: false }, { displayModeBar: false })
        const plot = exportNode.querySelector('.nsewdrag')
        if (!plot) throw new Error('Diagrammets yta kunde inte mätas.')
        const graphRect = exportNode.getBoundingClientRect()
        const rect = plot.getBoundingClientRect()
        if (!rect.width || !rect.height) throw new Error('Diagrammets yta kunde inte mätas.')
        const bounds = { width: graphRect.width, height: graphRect.height, plotLeft: rect.left - graphRect.left, plotTop: rect.top - graphRect.top, plotWidth: rect.width, plotHeight: rect.height }
        const positions = titleAnnotations(bounds)
        await Plotly.relayout(exportNode, Object.fromEntries(positions.flatMap((position, index) => [
          [`annotations[${textBoxes.length + index}].x`, position.x],
          [`annotations[${textBoxes.length + index}].y`, position.y],
        ])))
        const ids = [...textBoxes.map((box) => `box:${box.id}`), 'title', 'subtitle']
        const imageIds = images.map((image) => `image:${image.id}`)
        const exportImages = exportNode.querySelectorAll('.imagelayer image')
        const sets = [...textGroups, ...[...ids, ...imageIds].filter((id) => !textGroups.some((group) => group.includes(id))).map((id) => [id])]
        const corrections: Record<string, number> = {}
        for (const group of sets) {
          if (group.length === 1 && ((group[0] === 'title' && !titlePosition) || (group[0] === 'subtitle' && !subtitlePosition))) continue
          const preview = unionRects(previewRects.filter((item) => group.includes(item.id)).map((item) => item.rect))
          const exported = unionRects(group.flatMap((id) => {
            const index = ids.indexOf(id)
            const imageIndex = imageIds.indexOf(id)
            const element = imageIndex >= 0 ? exportImages[imageIndex] : exportNode.querySelector(`.annotation[data-index="${index}"]`)
            if (!element) return []
            const item = element.getBoundingClientRect()
            const height = imageIndex >= 0 ? item.width * images[imageIndex].height / images[imageIndex].width : item.height
            return [{ x: item.left - graphRect.left, y: item.top - graphRect.top, width: item.width, height }]
          }))
          if (!preview || !exported) continue
          const dx = (preview.x + preview.width / 2) / chartBounds.width * bounds.width - (exported.x + exported.width / 2)
          const dy = (preview.y + preview.height / 2) / chartBounds.height * bounds.height - (exported.y + exported.height / 2)
          for (const id of group) {
            const index = ids.indexOf(id)
            const imageIndex = imageIds.indexOf(id)
            if (imageIndex >= 0) {
              corrections[`images[${imageIndex}].x`] = layout.images[imageIndex].x + dx / bounds.plotWidth
              corrections[`images[${imageIndex}].y`] = layout.images[imageIndex].y - dy / bounds.plotHeight
              continue
            }
            if (index < 0) continue
            const annotation = index < textBoxes.length ? layout.annotations[index] : positions[index - textBoxes.length]
            corrections[`annotations[${index}].x`] = annotation.x + dx / bounds.plotWidth
            corrections[`annotations[${index}].y`] = annotation.y - dy / bounds.plotHeight
          }
        }
        if (Object.keys(corrections).length) await Plotly.relayout(exportNode, corrections)
        await Plotly.downloadImage(exportNode, {
          format: 'png',
          filename: chartFilename(activeChart?.name ?? 'Figur 1'),
          width: viewportWidth,
          height: viewportHeight,
          scale: exportSize.width / viewportWidth,
        })
      } finally {
        Plotly.purge(exportNode)
        exportNode.remove()
      }
    } catch (reason) {
      console.error('Diagrammet kunde inte exporteras:', reason)
      setError('Diagrammet kunde inte exporteras. Försök igen.')
    }
  }

  const saveLayoutTemplate = () => {
    try {
      const config = captureChartConfiguration()
      const labelOptions = resolveLabelOptions(activeSeries ? config.seriesStyles[activeSeries] : undefined, config.showValueLabels, config.sharedLabelOptions)
      const template = createLayoutTemplate({ ...config, labelOptions })
      const url = URL.createObjectURL(new Blob([JSON.stringify(template, null, 2)], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = 'layoutmall.json'
      document.body.append(link)
      link.click()
      window.setTimeout(() => {
        link.remove()
        URL.revokeObjectURL(url)
      }, 1000)
      setError('')
      setLayoutMessage('Layoutmallen har laddats ned.')
    } catch (reason) {
      console.error('Layoutmallen kunde inte sparas:', reason)
      setLayoutMessage('')
      setError('Layoutmallen kunde inte sparas. Försök igen.')
    }
  }

  const importLayoutTemplate = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const context = layoutContext.current
    setLayoutMessage('')
    try {
      const layout = parseLayoutTemplate(await file.text())
      await Promise.all(layout.images.flatMap((image) => [image.source, image.original]).map(async (source) => {
        const image = new Image()
        image.src = source
        try {
          await image.decode()
        } catch {
          throw new Error('Layoutmallen innehåller en bild som inte kan läsas.')
        }
      }))
      const current = layoutContext.current
      if (current.dataset !== context.dataset || current.activeChartId !== context.activeChartId || current.activeTab !== 'chart' || current.screen !== 'studio') {
        throw new Error('Figuren ändrades medan mallen lästes in. Försök igen.')
      }
      const ids = new Map<string, string>()
      const importedImages = layout.images.map((image) => {
        const id = String(nextElementId.current++)
        ids.set(`image:${image.id}`, `image:${id}`)
        return { ...image, id }
      })
      const importedTextBoxes = layout.textBoxes.map((box) => {
        const id = String(nextElementId.current++)
        ids.set(`box:${box.id}`, `box:${id}`)
        return { ...box, id }
      })
      const config = currentChartConfiguration.current()
      applyChartConfiguration({
        ...config,
        ...layout,
        images: importedImages,
        textBoxes: importedTextBoxes,
        textGroups: layout.textGroups.map((group) => group.map((id) => ids.get(id) ?? id)),
        showValueLabels: layout.labelOptions.showLabels,
        automaticLabels: false,
        sharedLabelOptions: layout.labelOptions,
        seriesStyles: {},
      })
      setLayoutMessage('Layoutmallen har tillämpats på den aktiva figuren.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Layoutmallen kunde inte läsas.')
    }
  }

  const exportData = () => {
    if (!dataset) return
    try {
      const columns = aggregation === 'none'
        ? dataset.columns
        : [...new Set([xColumn, ...(groupColumn ? [groupColumn] : []), valueColumn])]
      const exportRows = aggregation === 'none'
        ? filteredRows
        : analyzedRows.map((row) =>
            Object.fromEntries(columns.map((column) => [column, row[column] ?? null])) as DataRow,
          )
      const buffer = createXlsx({ columns, rows: exportRows })
      const blobBytes = new Uint8Array(buffer.byteLength)
      blobBytes.set(buffer)
      const blob = new Blob([blobBytes.buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'dataanalyzer-data.xlsx'
      document.body.append(link)
      link.click()
      window.setTimeout(() => {
        link.remove()
        URL.revokeObjectURL(url)
      }, 1000)
    } catch (reason) {
      console.error('Excel-filen kunde inte skapas:', reason)
      setError('Excel-filen kunde inte skapas. Försök igen.')
    }
  }

  const saveImage = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Välj en PNG-, JPG- eller WebP-bild.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        setError('Bilden kunde inte läsas.')
        return
      }
      const source = reader.result
      const image = new Image()
      image.onerror = () => setError('Bilden kunde inte läsas.')
      image.onload = () => {
        const id = String(nextElementId.current++)
        setImages((current) => [...current, { id, name: file.name, source, original: source, width: image.naturalWidth, height: image.naturalHeight, crop: { left: 0, right: 0, top: 0, bottom: 0 }, x: 85, y: 95, size: 20 }])
        setSelectedImage(id)
      }
      image.src = source
    }
    reader.onerror = () => setError('Bilden kunde inte läsas.')
    reader.readAsDataURL(file)
  }


  return (
    <div className="app-shell">
      {screen === 'home' && (
        <header className="site-header">
          <button className="brand" onClick={() => setScreen('home')} aria-label="DataAnalyzer startsida">
            <span className="brand-mark"><BarChart3 size={19} strokeWidth={2.2} /></span>
            <span>data<span className="brand-light">analyzer</span></span>
          </button>
          <div className="header-actions">
            <button className="button button-dark header-cta" onClick={() => openStudio()}>
              Öppna verktyget <ArrowRight size={16} />
            </button>
          </div>
        </header>
      )}

      {screen === 'home' ? (
        <main className="home-page" ref={homePage}>
          <section className="hero-section">
            <div className="hero-copy">
              <div className="eyebrow"><span className="eyebrow-dot" /> ANALYSERA. VISUALISERA. FÖRSTÅ.</div>
              <h1>Från rå data<br />till <span>klara insikter.</span></h1>
              <p className="hero-lead">Gör data begriplig. Importera dina data, hitta mönstren och skapa diagram som berättar historien — snabbt och enkelt.</p>
              <div className="hero-buttons">
                <button className="button button-dark button-large" onClick={() => openStudio()}>
                  Börja analysera <ArrowRight size={17} />
                </button>
                <button className="button button-quiet button-large" onClick={() => openStudio(true)}>
                  Prova med exempeldata
                </button>
              </div>
              <div className="privacy-note"><Check size={15} /> Dina filer lagras inte.</div>
            </div>
            <div className="hero-visual">
              <div className="chart-window">
                <div className="window-top">
                  <div className="window-dots"><i /><i /><i /></div>
                  <span>din-analys · diagram</span>
                  <button aria-label="Diagraminställningar"><Settings2 size={15} /></button>
                </div>
                <HeroCarousel />
                <div className="floating-file"><span className="file-icon"><FileSpreadsheet size={16} /></span><span><b>resultat.xlsx</b><small>500 rader · 8 kolumner</small></span><Check size={15} /></div>
              </div>
              <div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" />
            </div>
          </section>

          <section className="process-section scroll-reveal">
            <div className="section-heading">
              <div><div className="eyebrow">ETT TYDLIGT ARBETSFLÖDE</div><h2>Vägen till nya insikter.</h2></div>
            </div>
            <div className="process-grid">
              <article className="process-card"><span className="step-number">01</span><div className="process-icon mint"><Upload size={20} /></div><h3>Importera dina data</h3><p>Importera en Excel- eller CSV-fil, klistra in en tabell eller ange värden manuellt.</p></article>
              <article className="process-card"><span className="step-number">02</span><div className="process-icon sand"><ListFilter size={20} /></div><h3>Aggregera dina data</h3><p>Sammanställ dina data utifrån vad du vill undersöka och låt verktyget skapa de mått du behöver.</p></article>
              <article className="process-card"><span className="step-number">03</span><div className="process-icon blue"><BarChart3 size={20} /></div><h3>Visualisera</h3><p>Utforska dina data och visualisera dem i diagram efter din egen smak.</p></article>
              <article className="process-card"><span className="step-number">04</span><div className="process-icon rose"><ArrowDownToLine size={20} /></div><h3>Exportera resultatet</h3><p>Exportera diagrammen som bild eller hämta den sammanställda datan som Excel-fil.</p></article>
            </div>
          </section>

          <section className="home-cta scroll-reveal">
            <div className="cta-pattern" />
            <div className="cta-copy"><div className="eyebrow light-eyebrow">REDO ATT BÖRJA?</div><h2>Alla data har någonting att berätta.</h2><p>Utforska dina data och visualisera dina insikter.</p></div>
            <button className="button button-light button-large" onClick={() => openStudio()}>Öppna verktyget <ArrowRight size={17} /></button>
          </section>
          <footer className="site-footer"><button className="brand footer-brand" onClick={() => setScreen('home')}><span className="brand-mark"><BarChart3 size={17} /></span><span>data<span className="brand-light">analyzer</span></span></button><span>En arbetsyta för dina data.</span><span>Byggd för att göra dataanalys enklare. <span className="footer-spark">✳</span></span></footer>
        </main>
      ) : (
        <main className="studio-page">
          <div className="studio-topline">
            <button className="back-link" onClick={() => setScreen('home')}><ArrowLeft size={16} /> Till startsidan</button>
            <div className="workspace-title"><span className="workspace-status" /> NY ANALYS <ChevronDown size={14} /></div>
            <div className="topline-spacer" />
            <button className="button button-outline button-small" onClick={exportData} disabled={!dataset}><ArrowDownToLine size={15} /> Exportera data</button>
            <button className="button button-dark button-small" onClick={() => void exportChart()} disabled={!dataset || activeTab !== 'chart' || !plotData.length}><ArrowDownToLine size={15} /> Exportera figur</button>
          </div>

          {!dataset ? (
            <section className="empty-workspace">
              <div className="empty-intro"><div className="eyebrow">DIN ANALYS BÖRJAR HÄR</div><h1>Först, din data.</h1><p>Välj en fil eller ange data i en tabell. Datan lämnar aldrig din webbläsare.</p></div>
              <div
                className={`upload-card ${dragging ? 'is-dragging' : ''}`}
                onDragOver={(event) => { event.preventDefault(); setDragging(true) }}
                onDragLeave={() => setDragging(false)}
                onDrop={onDrop}
              >
                <div className="upload-symbol"><FileUp size={24} /></div>
                <h2>Släpp din fil här</h2><p>eller välj från din enhet</p>
                <button className="button button-dark" onClick={() => fileInput.current?.click()}><Upload size={16} /> Välj fil</button>
                <span className="file-types">CSV eller Excel · CSV, XLSX</span>
              </div>
              <div className="input-alternatives">
                <button className="alternative-card" onClick={openManualEntry}><span className="alternative-icon"><Plus size={19} /></span><span><b>Ange data manuellt</b><small>Skriv eller klistra in i celler</small></span><ArrowRight size={17} /></button>
                <button className="alternative-card" onClick={() => setNewDataset(demoDataset)}><span className="alternative-icon sample"><Sparkles size={18} /></span><span><b>Prova med exempeldata</b><small>Utforska verktyget med ett exempel</small></span><ArrowRight size={17} /></button>
              </div>
              <p className="local-note"><CircleHelp size={15} /> Dina filer läses lokalt och skickas inte till någon server.</p>
            </section>
          ) : (
            <div className={`workspace${activeTab === 'chart' && analysisSidebarCollapsed ? ' analysis-collapsed' : ''}`}>
              <div className="workspace-sidebar">
              {activeTab === 'chart' && analysisSidebarCollapsed && <button type="button" className="icon-button sidebar-restore" aria-label="Visa analysverktyg" title="Visa analysverktyg" aria-controls="analysis-panel-content" aria-expanded={false} onClick={() => setAnalysisSidebarCollapsed(false)}><PanelLeftOpen size={18} /></button>}
              <div id="analysis-panel-content" hidden={activeTab === 'chart' && analysisSidebarCollapsed}>
              <aside className="control-panel">
                <div className="panel-heading"><div><div className="eyebrow">ANALYSVERKTYG</div><h2>Analysera och visualisera</h2></div>{activeTab === 'chart' ? <button type="button" className="icon-button" aria-label="Minimera analysverktyg" title="Minimera analysverktyg" aria-controls="analysis-panel-content" aria-expanded onClick={() => setAnalysisSidebarCollapsed(true)}><PanelLeftClose size={17} /></button> : <button className="icon-button" onClick={() => setDataset(null)} aria-label="Stäng dataset"><X size={17} /></button>}</div>
                <div className="dataset-chip"><span><Database size={16} /></span><div><b>{filteredRows.length === dataset.rows.length ? `${dataset.rows.length} rader` : `${filteredRows.length} av ${dataset.rows.length} rader`}</b><small>{dataset.columns.length} kolumner · {missingCellCount} saknade värden</small></div><Check size={15} className="chip-check" /></div>
                <div className="step-tabs">
                  <button className={activeTab === 'data' ? 'step-tab active' : 'step-tab'} onClick={() => setActiveTab('data')}><span>1</span> Data</button>
                  <button className={activeTab === 'chart' ? 'step-tab active' : 'step-tab'} onClick={() => setActiveTab('chart')}><span>2</span> Diagram</button>
                </div>

                {activeTab === 'data' ? (
                  <div className="panel-section">
                    <div className="field-section-title"><span>1. Granska data</span></div>
                    <p className="field-help">Förhandsgranska tabellen och ändra en kolumntyp direkt i dess rubrik.</p>
                    <button className="button button-quiet full-width change-dataset-button" onClick={() => fileInput.current?.click()}><FileUp size={16} /> Byt dataset</button>
                  </div>
                ) : (
                  <>
                    <div className="panel-section">
                      <div className="field-section-title"><span>1. Välj variabler och sammanfattning</span></div>
                      <p className="field-help">Diagrammet uppdateras direkt när du ändrar dina val.</p>
                      <label className="field-label">{chartType === 'pie' ? 'Kategori att räkna' : `Visa längs den ${swapAxes ? 'lodräta' : 'vågräta'} axeln`}<select value={xColumn} onChange={(event) => {
                        const nextX = event.target.value
                        setXColumn(nextX)
                        setXLabel(nextX)
                        if (!titleCustomized) setTitle(suggestChartTitle(chartType, valueColumn, nextX))
                        if (nextX === groupColumn) {
                          setGroupColumn('')
                        }
                        if (nextX === valueColumn && valueOptions.find((column) => column !== nextX)) setValueColumn(valueOptions.find((column) => column !== nextX) ?? valueColumn)
                      }}>{dataset.columns.filter((column) => chartType === 'pie' || column !== valueColumn || dataset.columns.length === 1).map((column) => <option key={column} value={column}>{column}</option>)}</select></label>
                      {chartType !== 'pie' && <>
                      <label className="field-label">Värde att mäta<select value={valueColumn} onChange={(event) => {
                        const nextValue = event.target.value
                        setValueColumn(nextValue)
                        setYLabel(nextValue)
                        if (!titleCustomized) setTitle(suggestChartTitle(chartType, nextValue, xColumn))
                        if (nextValue === groupColumn) {
                          setGroupColumn('')
                        }
                      }}>{valueOptions.map((column) => <option key={column} value={column}>{column}</option>)}</select></label>
                      <label className="field-label">Dela upp efter <span className="optional">valfritt</span><select value={groupColumn} onChange={(event) => {
                        const nextGroup = event.target.value
                        setGroupColumn(nextGroup)
                        setSelectedSeries('')
                        setSeriesStyles({})
                      }}><option value="">Ingen uppdelning</option>{dataset.columns.filter((column) => column !== xColumn && column !== valueColumn).map((column) => <option key={column} value={column}>{column}</option>)}</select></label>
                      <label className="field-label">Hur ska värden sammanfattas?<select value={aggregation} onChange={(event) => {
                        const nextAggregation = event.target.value as Aggregation
                        setAggregation(nextAggregation)
                        if (nextAggregation !== 'count' && !numericColumns.includes(valueColumn) && numericColumns[0]) setValueColumn(numericColumns[0])
                        if (nextAggregation !== 'none' && (chartType === 'histogram' || chartType === 'box')) {
                          setChartType('bar')
                          if (!titleCustomized) setTitle(suggestChartTitle('bar', valueColumn, xColumn))
                        }
                      }}>{aggregations.filter((item) => numericColumns.length || item.value === 'none' || item.value === 'count').map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select><small className="field-hint">{aggregationHelp[aggregation]}</small></label>
                      </>}
                      {chartType === 'pie' && <p className="field-help">Andelarna visar antalet rader per ifylld kategori efter filtrering.</p>}
                    </div>
                    <div className="panel-divider" />
                    <div className="panel-section chart-selection">
                      <div className="field-section-title"><span>2. Välj figur</span></div>
                      <p className="field-help">Rekommendationer och tillgängliga diagram anpassas efter dina analysval.</p>
                      {chartCategories.map((category) => (
                        <section className="chart-category" key={category.label}>
                          <div className="chart-category-title">{category.label}</div>
                          <div className="chart-type-grid">
                            {category.types.map((value) => {
                              const option = chartOptions.find((item) => item.value === value)
                              if (!option) return null
                              const { label, icon: Icon } = option
                              const isActive = value === 'scatterRegression'
                                ? chartType === 'scatter' && showRegression
                                : chartType === value && (value !== 'scatter' || !showRegression)
                              const unavailableReason = chartUnavailableReason(value)
                              const warning = (value === 'scatter' || value === 'scatterRegression') && !continuousX ? 'Punktdiagram passar bäst med tal eller datum på x-axeln.' : ''
                              const description = value === 'bar'
                                ? 'Jämför kategorier eller grupper.'
                                : value === 'line'
                                  ? 'Visa utveckling längs en ordnad x-axel.'
                                  : value === 'scatterRegression'
                                    ? 'Visa samband mellan numeriska variabler med regressionslinje per grupp.'
                                  : value === 'scatter'
                                    ? warning || 'Visa samband mellan numeriska variabler.'
                                    : value === 'histogram'
                                      ? 'Visa hur ofta olika värden förekommer.'
                                      : 'Jämför spridning mellan grupper.'
                              return <button key={value} className={isActive ? 'chart-type active' : 'chart-type'} aria-pressed={isActive} onClick={() => selectChartType(value)} disabled={Boolean(unavailableReason)} title={unavailableReason || description}>
                                <Icon size={value === 'scatter' || value === 'scatterRegression' ? 12 : 17} fill={value === 'scatter' || value === 'scatterRegression' ? 'currentColor' : 'none'} />
                                <span>{label}</span>
                                {recommendedCharts.has(value) && !unavailableReason && <small className="chart-recommendation">Rekommenderas</small>}
                                {unavailableReason && <small className="chart-unavailable">{unavailableReason}</small>}
                                {!unavailableReason && warning && <small className="chart-unavailable">{warning}</small>}
                              </button>
                            })}
                          </div>
                        </section>
                      ))}
                      <p className="field-help chart-type-help">
                        {chartType === 'line' && 'Bra för att visa hur något förändras över tid eller mellan ordnade värden.'}
                        {chartType === 'bar' && 'Bra för att jämföra olika grupper eller kategorier.'}
                        {chartType === 'scatter' && (showRegression ? 'Visar samband mellan två numeriska variabler med regressionslinje per grupp.' : 'Visar hur två numeriska variabler hänger ihop.')}
                        {chartType === 'histogram' && 'Visar hur ofta olika värden förekommer.'}
                        {chartType === 'box' && 'Visar spridningen och mittenvärdet i dina data.'}
                        {chartType === 'stack' && 'Visar hur gruppernas värden tillsammans utvecklas över tid.'}
                        {chartType === 'pie' && 'Visar hur raderna fördelar sig mellan kategorier.'}
                      </p>
                    </div>
                  </>
                )}
              </aside>
              {activeTab === 'data' && <section className="quality-panel" aria-label="Datakvalitet">
                <h2>Datatäckning och kvalitet</h2>
                <p>Kontrollen gäller raderna efter filtrering.</p>
                {qualityWarnings.length ? qualityWarnings.map(({ column, missingCount, totalCount, outliers }) => (
                  <div className="quality-column" key={column}>
                    <h3>{column}</h3>
                    {totalCount > 0 && missingCount / totalCount >= 0.2 && (
                      <p><strong>Datatäckning:</strong> {missingCount} av {totalCount} värden saknas ({formatPercent(missingCount, totalCount)} %).</p>
                    )}
                    {outliers && (
                      <>
                        <p><strong>Möjliga extremvärden:</strong> {outliers.count} av {outliers.totalCount} numeriska värden ({formatPercent(outliers.count, outliers.totalCount)} %), enligt 1,5 × IQR. <button type="button" className="quality-info" aria-label="Information om IQR-metoden" title="IQR är avståndet mellan den första och tredje kvartilen. Värden under Q1 − 1,5 × IQR eller över Q3 + 1,5 × IQR markeras som möjliga extremvärden. Metoden markerar värden för granskning, inte som fel."><CircleHelp size={13} /></button> Extremvärden är inte nödvändigtvis fel.</p>
                        <button type="button" className="quality-action" onClick={() => excludeOutliers(column, outliers.keys)}>Exkludera extremvärden i {column}</button>
                        <p>Filtret kan ändras eller tas bort i datatabellen.</p>
                      </>
                    )}
                  </div>
                )) : <p>{filteredRows.length ? 'Inga varningar upptäcktes.' : 'Inga rader att kontrollera.'}</p>}
              </section>}
              </div>
              </div>

              <section className="results-panel">
                <div className="results-heading">
                  <div><div className="eyebrow">{activeTab === 'chart' ? 'DIN VISUALISERING' : 'FÖRHANDSGRANSKA DATA'}</div><h1>{activeTab === 'chart' ? title || 'Din visualisering' : 'Datatabell'}</h1></div>
                  {activeTab === 'data' && <button className="button button-dark button-small table-next-step" aria-label="Gå vidare till diagram" onClick={() => setActiveTab('chart')}>Nästa steg <ArrowRight size={14} /></button>}
                </div>
                {error && <div className="error-banner" role="alert"><CircleHelp size={16} />{error}<button onClick={() => setError('')} aria-label="Stäng felmeddelande"><X size={15} /></button></div>}
                {activeTab === 'chart' ? (
                <div className={`chart-editor${appearanceSidebarCollapsed ? ' appearance-collapsed' : ''}`}>
                    <div className="chart-preview">
                    <div className="chart-preview-toolbar">
                      {hasMovedElements && <button type="button" className="button button-outline button-small" onClick={resetElementPositions}><RotateCcw size={14} /> Återställ flyttade element</button>}
                      <button type="button" className="button button-outline button-small" onClick={applyAutomaticLayout} disabled={!plotData.length || chartBounds.height <= 1}><Sparkles size={14} /> Automatisk layout</button>
                    </div>
                    <div ref={chartCardRef} data-moved-x-title={xTitlePosition ? '' : undefined} data-moved-y-title={yTitlePosition ? '' : undefined} className={titleMargin > 84 ? 'chart-card chart-card-large-title' : 'chart-card'} style={{ backgroundColor, minHeight: chartHeight + 10 }} onPointerDownCapture={startTextDrag} onClickCapture={(event) => {
                      if (suppressChartClick.current) {
                        suppressChartClick.current = false
                        event.stopPropagation()
                        return
                      }
                      const target = event.target
                      if (!(target instanceof Element)) return
                      if (target.closest('.chart-axis-swap')) return
                      if (popupRef.current?.contains(target) || target.closest('.chart-text-editor')) return
                      const annotation = target.closest('.annotation')
                      const annotationIndex = annotation ? Number(annotation.getAttribute('data-index')) : -1
                      const kind: TitleKind | null = annotationIndex === textBoxes.length ? 'title' : annotationIndex === textBoxes.length + 1 ? 'subtitle' : null
                      const objectId = annotation ? textElementId(annotationIndex) : ''
                      if (objectId && (event.ctrlKey || event.metaKey)) {
                        event.preventDefault()
                        event.stopPropagation()
                        selectLayoutObject(objectId, true, event.clientX, event.clientY)
                        return
                      }
                      if (event.detail >= 2 && chartRef.current && chartCardRef.current) {
                        const box = textBoxes[annotationIndex]
                        if (annotation && (box || kind)) {
                          event.preventDefault()
                          event.stopPropagation()
                          const rect = annotation.getBoundingClientRect()
                          const card = chartCardRef.current.getBoundingClientRect()
                          const position = { left: Math.max(0, Math.min(rect.left - card.left, card.width - 155)), top: Math.max(0, Math.min(rect.top - card.top, card.height - 50)) }
                          setSeriesPopup(null)
                          setTitlePopup(null)
                          if (box) setEditingText({ kind: 'box', id: box.id, text: box.text, ...position })
                          else if (kind) setEditingText({ kind, text: kind === 'title' ? title : subtitle, ...position })
                          return
                        }
                      }
                      if (annotation && kind) {
                        const selected = expandTextSelection([kind], textGroups)
                        if (selected.length > 1) selectLayoutObject(kind, false, event.clientX, event.clientY)
                        else {
                          setSelectedTexts(selected)
                          setSelectedImage(null)
                          setElementPopup(null)
                          selectTitleFromChart(kind, annotation, event.clientX)
                        }
                        return
                      }
                      if (objectId) {
                        selectLayoutObject(objectId, false, event.clientX, event.clientY)
                        return
                      }
                      lastChartClick.current = { x: event.clientX, y: event.clientY }
                      const name = annotationName(annotation)
                      if (name === 'xtitle') focusOverviewField('chart-x-input')
                      if (name === 'ytitle') focusOverviewField('chart-y-input')
                      if (name.startsWith('value:')) {
                        const series = plotData.find((item) => name.startsWith(`value:${item.name}|`))
                        if (series && chartType !== 'pie') selectSeriesFromChart(series.name, event.clientX, event.clientY)
                      }
                      const trace = target.closest('.scatterlayer .trace')
                      const selectedTrace = trace && plotData.find((item) => trace.classList.contains(`trace${item.uid}`))
                      if (selectedTrace) selectSeriesFromChart(selectedTrace.name, event.clientX, event.clientY)
                      if (target.closest('.xtitle')) focusOverviewField('chart-x-input')
                      if (target.closest('.ytitle')) focusOverviewField('chart-y-input')
                    }}>
                      {chartType !== 'pie' && <button type="button" className="icon-button chart-axis-swap" aria-label="Byt plats på axlarna" title="Byt plats på axlarna" aria-pressed={swapAxes} onClick={() => setSwapAxes((current) => !current)}><ArrowLeftRight size={17} /></button>}
                      {plotData.length ? (
                        <Suspense fallback={<div className="chart-loading">Förbereder diagrammet…</div>}>
                          <Plot
                            data={displayData}
                            layout={layout}
                            config={PLOT_CONFIG}
                            style={{ width: '100%', height: `${chartHeight}px` }}
                            useResizeHandler
                            onInitialized={(_figure, graphDiv) => { chartRef.current = graphDiv; measureChart() }}
                            onUpdate={(_figure, graphDiv) => { chartRef.current = graphDiv; measureChart() }}
                            onAfterPlot={measureChart}
                            onClick={(event: unknown) => {
                              if (chartType === 'pie') return
                              if (!event || typeof event !== 'object' || !('points' in event) || !Array.isArray(event.points)) return
                              const point = event.points[0]
                              if (point && typeof point.curveNumber === 'number' && plotData[point.curveNumber]) {
                                selectSeriesFromChart(plotData[point.curveNumber].name, lastChartClick.current.x, lastChartClick.current.y)
                              }
                            }}
                          />
                        </Suspense>
                      ) : (
                        <div className="chart-empty"><BarChart3 size={26} /><h3>{chartType === 'bar' && repeatedBarPositions && aggregation === 'none' ? 'Välj en sammanfattning' : 'Diagrammet kan inte visas'}</h3><p>{chartType === 'stack' ? stackError : chartType === 'bar' && repeatedBarPositions ? chartUnavailableReason('bar') : chartType === 'pie' ? 'Det finns inga ifyllda kategorier.' : 'Kontrollera datatyperna och välj ett numeriskt värde att mäta.'}</p></div>
                      )}
                      {plotData.length > 0 && layoutGuides.length > 0 && <svg className="layout-guides" style={{ left: guideOrigin.left, top: guideOrigin.top }} width={chartBounds.width} height={chartBounds.height} aria-hidden="true">
                        {layoutGuides.map((guide) => guide.axis === 'x'
                          ? <line key="x" x1={guide.position} x2={guide.position} y1={0} y2={chartBounds.height} />
                          : <line key="y" x1={0} x2={chartBounds.width} y1={guide.position} y2={guide.position} />)}
                      </svg>}
                      {plotData.length > 0 && textRects.filter((item) => selectedTexts.includes(item.id)).map((item) => (
                        <div key={item.id} className="layout-selection-outline" style={{ left: guideOrigin.left + item.rect.x, top: guideOrigin.top + item.rect.y, width: item.rect.width, height: item.rect.height }} />
                      ))}
                      {plotData.length > 0 && images.map((image, index) => {
                        const rect = imageRects[index]
                        if (!rect) return null
                        return <div key={image.id} className={`chart-image-overlay${selectedImage === image.id || selectedTexts.includes(`image:${image.id}`) ? ' selected' : ''}`} style={{ ...rect, height: rect.width * image.height / image.width }}>
                          <button className="chart-image-move" aria-label={`Flytta bild ${index + 1}`} onPointerDown={(event) => startImageDrag(event, image, 'move')} />
                          {selectedImage === image.id && <>
                            {([['left', 'vänster'], ['right', 'höger'], ['top', 'överkant'], ['bottom', 'underkant']] as const).map(([handle, label]) => <button key={handle} className={`chart-image-edge ${handle}`} aria-label={`Ändra bild ${index + 1} från ${label}`} onPointerDown={(event) => startImageDrag(event, image, handle)} />)}
                            <button className="chart-image-resize" aria-label={`Ändra storlek på bild ${index + 1}`} onPointerDown={(event) => startImageDrag(event, image, 'corner')} />
                          </>}
                        </div>
                      })}
                      {plotData.length > 0 && editingText && <textarea className="chart-text-editor" aria-label={editingText.kind === 'box' ? 'Redigera text i figuren' : editingText.kind === 'title' ? 'Redigera rubrik i figuren' : 'Redigera underrubrik i figuren'} autoFocus style={{ left: editingText.left, top: editingText.top }} value={editingText.text} onChange={(event) => setEditingText({ ...editingText, text: event.target.value })} onBlur={() => {
                        if (editingText.kind === 'box') setTextBoxes((current) => current.map((box) => box.id === editingText.id ? { ...box, text: editingText.text } : box))
                        else if (editingText.kind === 'title') { setTitle(editingText.text); setTitleCustomized(true) }
                        else setSubtitle(editingText.text)
                        setEditingText(null)
                      }} onKeyDown={(event) => { if (event.key === 'Escape') { setEditingText(null) } else if (event.key === 'Enter' && (editingText.kind !== 'box' || !event.shiftKey)) { event.preventDefault(); event.currentTarget.blur() } }} />}
                      {seriesPopup && plotData.some((trace) => trace.name === seriesPopup.name) && (
                        <FloatingPopover popupRef={popupRef} anchor={seriesPopup} className="series-popover" role="dialog" aria-label={`Ändra gruppen ${seriesPopup.name}`}>
                          <div className="series-popover-heading"><strong>{seriesPopup.name}</strong><button className="icon-button" onClick={() => setSeriesPopup(null)} aria-label="Stäng grupprutan"><X size={15} /></button></div>
                          {renderSeriesControls(seriesPopup.name, true)}
                          <button className="popover-more" onClick={() => { setSelectedSeries(seriesPopup.name); setAppearanceTab('groups'); setSeriesPopup(null); appearanceRef.current?.scrollTo({ top: 0 }) }}>Fler gruppinställningar</button>
                        </FloatingPopover>
                      )}
                      {plotData.length > 0 && titlePopup && !multiSelectModifier && (
                        <FloatingPopover popupRef={popupRef} anchor={titlePopup} className="series-popover" role="dialog" aria-label={titlePopup.kind === 'title' ? 'Ändra rubrik' : 'Ändra underrubrik'}>
                          <div className="series-popover-heading">
                            <strong>{titlePopup.kind === 'title' ? 'Rubrik' : 'Underrubrik'}</strong>
                            <div className="title-popover-actions">
                              {centerTextButtons(titlePopup.kind, titlePopup.kind === 'title' ? 'rubrik' : 'underrubrik')}
                              {titleResetButton(titlePopup.kind)}
                              <button className="icon-button" onClick={() => setTitlePopup(null)} aria-label="Stäng rubrikrutan"><X size={15} /></button>
                            </div>
                          </div>
                          {renderTitleStyleControls(titlePopup.kind)}
                          <label className="check-label"><input type="checkbox" checked={snapEnabled} onChange={(event) => setSnapEnabled(event.target.checked)} /><span>Stödlinjer och snäppning</span></label>
                          <p className="field-help">Ctrl-klicka för att markera flera objekt.</p>
                        </FloatingPopover>
                      )}
                      {plotData.length > 0 && elementPopup && !multiSelectModifier && selectedTexts.length > 0 && (
                        <FloatingPopover popupRef={popupRef} anchor={elementPopup} className="series-popover" role="dialog" aria-label="Placera objekt">
                          <div className="series-popover-heading">
                            <strong>{selectedTexts.length > 1 ? `${selectedTexts.length} objekt markerade` : elementPopup.id.startsWith('image:') ? 'Bild' : 'Textruta'}</strong>
                            <div className="title-popover-actions">
                              <button type="button" className="icon-button" aria-label="Centrera markering vågrätt" title="Centrera vågrätt" onClick={() => centerTexts(selectedTexts, 'x')}><AlignHorizontalJustifyCenter size={15} /></button>
                              <button type="button" className="icon-button" aria-label="Centrera markering lodrätt" title="Centrera lodrätt" onClick={() => centerTexts(selectedTexts, 'y')}><AlignVerticalJustifyCenter size={15} /></button>
                              {(elementPopup.id === 'title' || elementPopup.id === 'subtitle') && titleResetButton(elementPopup.id)}
                              <button type="button" className="icon-button" aria-label="Stäng objektrutan" onClick={() => { setElementPopup(null); setSelectedTexts([]); setSelectedImage(null) }}><X size={15} /></button>
                            </div>
                          </div>
                          {selectedTexts.length > 1 && <button type="button" className="button button-outline button-small" onClick={() => setTextGroups((current) => groupTexts(selectedTexts, current))}>Gruppera</button>}
                          {textGroups.some((group) => group.some((id) => selectedTexts.includes(id))) && <button type="button" className="button button-outline button-small" onClick={() => setTextGroups((current) => ungroupTexts(selectedTexts, current))}>Dela upp grupp</button>}
                          {(elementPopup.id === 'title' || elementPopup.id === 'subtitle') && renderTitleStyleControls(elementPopup.id)}
                          {textBoxes.filter((box) => `box:${box.id}` === elementPopup.id && selectedTexts.length === 1).map((box) => (
                            <div key={box.id}>
                              <ColorField label="Textfärg" hexLabel="HEX-kod för text" value={box.color} onChange={(color) => setTextBoxes((current) => current.map((item) => item.id === box.id ? { ...item, color } : item))} />
                              <label className="field-label">Storlek: {box.size}<input aria-label="Textstorlek" type="range" min="8" max="48" step="0.1" value={box.size} onChange={(event) => { const size = Number(event.target.value); setTextBoxes((current) => current.map((item) => item.id === box.id ? { ...item, size } : item)) }} /></label>
                            </div>
                          ))}
                          <label className="check-label"><input type="checkbox" checked={snapEnabled} onChange={(event) => setSnapEnabled(event.target.checked)} /><span>Stödlinjer och snäppning</span></label>
                          <p className="field-help">Ctrl-klicka för att markera flera objekt. Håll Alt nedtryckt för att flytta utan snäppning.</p>
                        </FloatingPopover>
                      )}
                    </div>
                    <div className="chart-tabs" aria-label="Figurflikar">
                      <button className="chart-tab-add" type="button" aria-label="Lägg till figur" title="Lägg till figur" onClick={addChart}><Plus size={16} /></button>
                      {chartTabs.map((tab) => (
                        <div className={`chart-tab-item${tab.id === activeChartId ? ' active' : ''}`} key={tab.id}>
                          {renamingChartId === tab.id ? (
                            <input
                              className="chart-tab-name-input"
                              aria-label="Namn på figurflik"
                              autoFocus
                              value={chartNameDraft}
                              onChange={(event) => setChartNameDraft(event.target.value)}
                              onBlur={() => finishChartRename(tab.id)}
                              onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                  event.preventDefault()
                                  finishChartRename(tab.id)
                                }
                              }}
                            />
                          ) : (
                            <button
                              className="chart-tab-button"
                              type="button"
                              aria-pressed={tab.id === activeChartId}
                              title="Dubbelklicka för att byta namn"
                              onClick={() => switchChart(tab.id)}
                              onDoubleClick={() => beginChartRename(tab)}
                            >
                              {tab.name}
                            </button>
                          )}
                          <button
                            className="chart-tab-duplicate"
                            type="button"
                            aria-label={`Duplicera fliken ${tab.name}`}
                            title="Duplicera figur"
                            onClick={() => duplicateChart(tab.id)}
                          >
                            <Copy size={13} />
                          </button>
                          <button
                            className="chart-tab-remove"
                            type="button"
                            aria-label={`Ta bort fliken ${tab.name}`}
                            title="Ta bort figur"
                            onClick={() => removeChart(tab.id)}
                          >
                            <X size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                    </div>
                    <div ref={appearanceRef} className="appearance-sidebar">
                    {appearanceSidebarCollapsed && <button type="button" className="icon-button sidebar-restore" aria-label="Visa figurinställningar" title="Visa figurinställningar" aria-controls="appearance-panel-content" aria-expanded={false} onClick={() => setAppearanceSidebarCollapsed(false)}><PanelRightOpen size={18} /></button>}
                    <div id="appearance-panel-content" hidden={appearanceSidebarCollapsed}>
                    <aside className="appearance-panel" aria-label="Anpassa figuren">
                      <div className="appearance-heading"><Settings2 size={16} /><div><h2>Anpassa figuren</h2></div><button type="button" className="icon-button settings-search-toggle" aria-label={settingsSearchOpen ? 'Stäng sök inställningar' : 'Sök inställningar'} aria-expanded={settingsSearchOpen} onClick={() => setSettingsSearchOpen((open) => !open)}><Search size={16} /></button><button type="button" className="icon-button" aria-label="Minimera figurinställningar" title="Minimera figurinställningar" aria-controls="appearance-panel-content" aria-expanded onClick={() => setAppearanceSidebarCollapsed(true)}><PanelRightClose size={17} /></button></div>
                      {settingsSearchOpen && <div className="settings-search">
                        <label className="field-label">Sök inställning<input autoFocus value={settingsQuery} onChange={(event) => setSettingsQuery(event.target.value)} placeholder="Sök till exempel färg eller linje" /></label>
                        {settingsQuery.trim() && <div className="settings-search-results">
                          {settingSearchEntries.filter((entry) => matchesSettingSearch(entry, settingsQuery, chartType)).map((entry) => <button type="button" key={entry.section} onClick={() => { setAppearanceTab(entry.tab); setSettingsSearchTarget(entry.section); setSettingsSearchOpen(false); setSettingsQuery('') }}>{entry.label}</button>)}
                          {!settingSearchEntries.some((entry) => matchesSettingSearch(entry, settingsQuery, chartType)) && <p className="field-help">Ingen inställning hittades.</p>}
                        </div>}
                      </div>}
                      <div className="appearance-tabs" role="tablist" aria-label="Inställningar för figuren">
                        {([{ value: 'overview', label: 'Översikt' }, { value: 'groups', label: 'Grupper' }, { value: 'elements', label: 'Element' }] as const).map((tab) => <button key={tab.value} role="tab" aria-selected={appearanceTab === tab.value} className={appearanceTab === tab.value ? 'active' : ''} onClick={() => setAppearanceTab(tab.value)}>{tab.label}</button>)}
                      </div>
                      {appearanceTab === 'overview' && <div className="settings-fields">
                        <details className="advanced-settings overview-section" data-search-section="titles">
                          <summary>Rubriker <ChevronDown size={14} /></summary>
                          <div className="overview-section-fields">
                            <div className="title-input-field field-label"><div className="title-input-heading"><label htmlFor="chart-title-input">Rubrik</label></div><input id="chart-title-input" value={title} onChange={(event) => { setTitle(event.target.value); setTitleCustomized(true) }} /></div>
                            {renderTitleStyleControls('title')}
                            <div className="title-input-field field-label"><div className="title-input-heading"><label htmlFor="chart-subtitle-input">Underrubrik</label></div><input id="chart-subtitle-input" value={subtitle} onChange={(event) => setSubtitle(event.target.value)} placeholder="Valfri underrubrik" /></div>
                            {renderTitleStyleControls('subtitle')}
                            <p className="field-help">Dra rubrikerna för att flytta dem eller dubbelklicka för att ändra texten.</p>
                          </div>
                        </details>
                        <details className="advanced-settings overview-section" data-search-section="axis-labels">
                          <summary>Etiketter <ChevronDown size={14} /></summary>
                          <div className="overview-section-fields">
                            <label className="field-label">Etikett för x-axel<input id="chart-x-input" value={currentXLabel} onChange={(event) => (swapAxes ? updateOriginalYLabel : updateOriginalXLabel)(event.target.value)} /></label>
                            <label className="field-label">Etikett för y-axel<input id="chart-y-input" value={currentYLabel} onChange={(event) => (swapAxes ? updateOriginalXLabel : updateOriginalYLabel)(event.target.value)} /></label>
                            <ColorField label="Färg på axelrubriker" hexLabel="HEX-kod för axelrubriker" value={axisTitleColor} onChange={setAxisTitleColor} />
                            <ColorField label="Färg på axelvärden" hexLabel="HEX-kod för axelvärden" value={axisTickColor} onChange={setAxisTickColor} />
                            <details className="advanced-settings overview-section nested-settings" data-search-section="value-labels">
                              <summary>Värdeetiketter <ChevronDown size={14} /></summary>
                              <div className="overview-section-fields">
                                {chartType !== 'box' && <label className="check-label"><input type="checkbox" checked={showValueLabels && !(automaticLabels && !shouldShowAutomaticLabels(chartType, plotData.length, chartRows.length))} onChange={(event) => { const checked = event.target.checked; setAutomaticLabels(false); setShowValueLabels(checked); setSharedLabelOptions((current) => ({ ...current, showLabels: checked })) }} /><span>Visa värdeetiketter</span></label>}
                                <ColorField label="Färg på värdeetiketter" hexLabel="HEX-kod för värdeetiketter" value={valueLabelColor} onChange={setValueLabelColor} />
                                {chartType !== 'box' && chartType !== 'pie' && <>
                                  <label className="field-label">Format för värdeetiketter<select value={sharedLabelOptions.labelFormat} onChange={(event) => setSharedLabelOptions((current) => ({ ...current, labelFormat: event.target.value as LabelFormat }))}><option value="number">Tal</option><option value="percent">Procent (25 blir 25 %)</option><option value="fraction">Andel till procent (0,25 blir 25 %)</option></select></label>
                                  <label className="field-label">Antal decimaler<select value={sharedLabelOptions.decimals} onChange={(event) => setSharedLabelOptions((current) => ({ ...current, decimals: Number(event.target.value) }))}>{[0, 1, 2, 3, 4].map((digits) => <option key={digits} value={digits}>{digits}</option>)}</select></label>
                                  <p className="field-help">Formatet ändrar bara etiketten. Andelar beräknas inte automatiskt.</p>
                                </>}
                                {chartType === 'pie' && <p className="field-help">Cirkeldiagram visar alltid andelar i procent.</p>}
                                {chartType === 'box' && <p className="field-help">Värdeetiketter är inte tillgängliga för boxplot.</p>}
                              </div>
                            </details>
                          </div>
                        </details>
                        {chartType === 'line' && <details className="advanced-settings overview-section" data-search-section="line-style">
                          <summary>Linjer och punkter <ChevronDown size={14} /></summary>
                          <div className="overview-section-fields">
                            <label className="field-label">Punkter på linjer<select value={lineMarkerMode} onChange={(event) => setLineMarkerMode(event.target.value as LineMarkerMode)}><option value="automatic">Automatiskt</option><option value="show">Visa alltid</option><option value="hide">Dölj alltid</option></select></label>
                            <p className="field-help">Automatiskt: punkter visas vid högst 10 linjer och döljs när det finns fler.</p>
                            <label className="field-label">Linjetyp för alla<select value={lineDash} onChange={(event) => setLineDash(event.target.value as LineDash)}><option value="solid">Heldragen</option><option value="dash">Streckad</option><option value="dot">Prickad</option></select></label>
                            <label className="field-label">Linjetjocklek för alla: {lineWidth}<input type="range" min="1" max="10" step="0.5" value={lineWidth} onChange={(event) => setLineWidth(Number(event.target.value))} /></label>
                          </div>
                        </details>}
                        <details className="advanced-settings overview-section" data-search-section="axis-range">
                          <summary>{swapAxes ? 'X-axel' : 'Y-axel'} <ChevronDown size={14} /></summary>
                          <div className="overview-section-fields">
                            <div className="axis-limits" onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); applyYAxisLimits(); applyAxisTicks() } }}>
                              <div className="field-section-title">{swapAxes ? 'X-axelns' : 'Y-axelns'} gränser</div>
                              <div className="two-fields">
                                <label className="field-label">Lägsta värde<input inputMode="decimal" value={yMinimum} onChange={(event) => { setYMinimum(event.target.value); setAxisError('') }} onBlur={applyYAxisLimits} placeholder="Auto" /></label>
                                <label className="field-label">Högsta värde<input inputMode="decimal" value={yMaximum} onChange={(event) => { setYMaximum(event.target.value); setAxisError('') }} onBlur={applyYAxisLimits} placeholder="Auto" /></label>
                              </div>
                              <label className="field-label axis-ticks-field">Axelvärden<input value={yTickValuesInput} onChange={(event) => { setYTickValuesInput(event.target.value); setAxisError('') }} onBlur={applyAxisTicks} placeholder="Auto" /></label>
                              <p className="field-help">Ange värden i stigande ordning, separerade med semikolon, till exempel 0; 0,2; 0,4; 0,6; 0,8; 1.</p>
                              <label className="field-label axis-ticks-field">Egna etiketter för axelvärden<input value={yTickLabelsInput} onChange={(event) => { setYTickLabelsInput(event.target.value); setAxisError('') }} onBlur={applyAxisTicks} placeholder="Valfritt" /></label>
                              <p className="field-help">Valfritt: ange en etikett per axelvärde, separerade med semikolon.</p>
                              {axisError && <p className="color-error" role="alert">{axisError}</p>}
                            </div>
                          </div>
                        </details>
                        <details className="advanced-settings overview-section" data-search-section="appearance">
                          <summary>Utseende <ChevronDown size={14} /></summary>
                          <div className="overview-section-fields">
                            <label className="field-label">Färgtema<select value={paletteName} onChange={(event) => setPaletteName(event.target.value)}><option value="ocean">Hav & salvia</option><option value="blue">Klar kontrast</option><option value="warm">Varma toner</option><option value="mono">Monokrom</option><option value="forest">Skog & mossa</option><option value="berry">Bär & blomma</option><option value="pastel">Mjuk pastell</option><option value="vivid">Tydliga färger</option></select></label>
                            <label className="check-label"><input type="checkbox" checked={uniformSeriesColor !== null} onChange={(event) => setUniformSeriesColor(event.target.checked ? '#176b68' : null)} /><span>Samma färg för alla grupper</span></label>
                            {uniformSeriesColor !== null && <ColorField label="Gemensam gruppfärg" hexLabel="HEX-kod för gemensam gruppfärg" value={uniformSeriesColor} onChange={setUniformSeriesColor} />}
                            <label className="check-label"><input type="checkbox" checked={showLegend} onChange={(event) => setShowLegend(event.target.checked)} /><span>Visa teckenförklaring</span></label>
                            <label className="field-label">Typsnitt<select value={fontFamily} onChange={(event) => setFontFamily(event.target.value)}><option>Arial</option><option>Georgia</option><option>Verdana</option><option>Courier New</option></select></label>
                            {(chartType === 'bar' || chartType === 'histogram') && <label className="field-label">Stapeltjocklek: {barThickness}<input type="range" min="1" max="10" value={barThickness} onChange={(event) => setBarThickness(Number(event.target.value))} /></label>}
                            <label className="field-label">Format för PNG-export<select value={exportFormat} onChange={(event) => setExportFormat(event.target.value as ExportFormat)}><option value="powerpoint">PowerPoint (16:9)</option><option value="a4">A4, liggande</option><option value="a5">A5, liggande</option><option value="custom">Eget format</option></select></label>
                            {exportFormat === 'custom' && <div className="two-fields export-size-fields">
                              <label className="field-label">Bredd (px)<input type="number" min="300" max="5000" step="1" value={customExportWidth} onChange={(event) => setCustomExportWidth(Number(event.target.value))} /></label>
                              <label className="field-label">Höjd (px)<input type="number" min="300" max="5000" step="1" value={customExportHeight} onChange={(event) => setCustomExportHeight(Number(event.target.value))} /></label>
                            </div>}
                            <p className="field-help">Förhandsvisningen följer formatets proportioner. PNG-bilden exporteras i vald storlek.</p>
                          </div>
                        </details>
                      </div>}
                      {appearanceTab === 'groups' && <div className="settings-fields" data-search-section="group-style">
                        {chartType !== 'pie' && <>
                        <div className="field-section-title">Vald grupp</div>
                        <p className="field-help">Välj en grupp eller klicka på den i figuren. Ändringar här åsidosätter standardinställningarna för den valda gruppen.</p>
                        {activeSeries
                          ? <><label className="field-label">Grupp<select value={activeSeries} onChange={(event) => setSelectedSeries(event.target.value)}>{plotData.map((trace) => <option key={trace.uid} value={trace.name}>{trace.name}</option>)}</select></label>{renderSeriesControls(activeSeries)}{Object.keys(seriesStyles[activeSeries] ?? {}).length > 0 && <button type="button" className="button button-quiet button-small" onClick={() => setSeriesStyles((current) => ({ ...current, [activeSeries]: {} }))}>Återställ gruppens standardvärden</button>}</>
                          : <p className="field-help">Det finns inga grupper att anpassa.</p>}
                        </>}
                        {chartType === 'pie' && <p className="field-help">Cirkeldiagrammets färger ändras med färgtemat under Översikt.</p>}
                      </div>}
                      {appearanceTab === 'elements' && <div className="settings-fields" data-search-section="elements">
                        <ColorField label="Bakgrundsfärg" hexLabel="HEX-kod för bakgrund" value={backgroundColor} onChange={setBackgroundColor} />
                        <div className="element-section"><div className="field-section-title">Bilder och logotyper</div><button className="button button-outline button-small" onClick={() => imageInput.current?.click()}><Plus size={14} /> Lägg till bild</button>
                          <p className="field-help">Dra bilden i figuren och dra i en kant eller ett hörn för att ändra storlek.</p>
                          {images.map((image, index) => <div className="element-item" key={image.id}>
                            <div className="element-item-heading"><strong>Bild {index + 1}: {image.name}</strong><button className="icon-button" aria-label={`Ta bort bild ${index + 1}`} onClick={() => removeImage(image.id)}><X size={15} /></button></div>
                            <label className="field-label">Storlek: {image.size}<input aria-label={`Bild ${index + 1}, storlek`} type="range" min="1" max={Math.max(200, image.size)} step="0.1" value={image.size} onChange={(event) => { const size = Number(event.target.value); setImages((current) => current.map((item) => item.id === image.id ? { ...item, size } : item)) }} /></label>
                            <button className="button button-outline button-small" onClick={() => setCropImage(cropImage === image.id ? null : image.id)}>Beskär bild {index + 1}</button>
                            {cropImage === image.id && <ImageCrop key={image.id} source={image.original} crop={image.crop} onCancel={() => setCropImage(null)} onApply={(source, width, height, crop) => { setImages((current) => current.map((item) => item.id === image.id ? { ...item, source, width, height, crop } : item)); setCropImage(null) }} />}
                          </div>)}
                        </div>
                        <div className="element-section"><div className="field-section-title">Textrutor</div><p className="field-help">Dra texten för att flytta den eller dubbelklicka för att skriva direkt i figuren.</p><button className="button button-outline button-small" onClick={() => { const id = String(nextElementId.current++); setTextBoxes((current) => [...current, { id, text: 'Skriv din text här', color: '#354940', x: 25, y: 80, size: 16 }]) }}><Plus size={14} /> Lägg till textruta</button>
                          {textBoxes.map((box, index) => <div className="element-item" key={box.id}>
                            <div className="element-item-heading"><strong>Textruta {index + 1}</strong><button className="icon-button" aria-label={`Ta bort textruta ${index + 1}`} onClick={() => removeTextBox(box.id)}><X size={15} /></button></div>
                            <label className="field-label">Text för textruta {index + 1}<input value={box.text} onChange={(event) => { const text = event.target.value; setTextBoxes((current) => current.map((item) => item.id === box.id ? { ...item, text } : item)) }} /></label>
                            <ColorField label={`Textfärg för textruta ${index + 1}`} hexLabel={`HEX-kod för textruta ${index + 1}`} value={box.color} onChange={(color) => setTextBoxes((current) => current.map((item) => item.id === box.id ? { ...item, color } : item))} />
                            <label className="field-label">Storlek: {box.size}<input aria-label={`Textruta ${index + 1}, storlek`} type="range" min="8" max="48" step="0.1" value={box.size} onChange={(event) => { const size = Number(event.target.value); setTextBoxes((current) => current.map((item) => item.id === box.id ? { ...item, size } : item)) }} /></label>
                          </div>)}
                        </div>
                      </div>}
                    </aside>
                    <section className="layout-template-panel" aria-labelledby="layout-template-heading">
                      <h2 id="layout-template-heading">Layoutmall</h2>
                      <p>Spara utseende, bilder och textrutor med text för andra dataset. Data, rubriktext och gruppspecifika inställningar sparas inte.</p>
                      <p>Importera en tidigare skapad mall för att applicera dess layout på den aktiva figuren.</p>
                      <div className="layout-template-actions">
                        <button type="button" className="button button-outline button-small" onClick={saveLayoutTemplate}><ArrowDownToLine size={14} /> Spara layoutmall</button>
                        <button type="button" className="button button-outline button-small" onClick={() => layoutInput.current?.click()}><Upload size={14} /> Importera layoutmall</button>
                      </div>
                      {layoutMessage && <p className="layout-template-message" role="status">{layoutMessage}</p>}
                    </section>
                    </div>
                    </div>
                </div>
                ) : (
                  <div className="table-card">
                    <div className="table-toolbar">
                      <div><b>Datatabell</b><span>{activeColumnFilterCount ? `Visar ${filteredRows.length} av ${dataset.rows.length} rader` : `Förhandsvisar ${rowsForPreview.length} av ${dataset.rows.length} rader`}</span></div>
                      <div className="table-toolbar-actions">
                        {activeColumnFilterCount > 0 && <button className="button button-outline button-small" onClick={() => setColumnFilters({})}><RotateCcw size={14} /> Rensa filter</button>}
                        <button className="button button-outline button-small" onClick={openManualEntry}><Plus size={15} /> Ange ny data</button>
                      </div>
                    </div>
                    <div className="table-scroll">
                      <table>
                        <thead><tr>{dataset.columns.map((column) => <th key={column}>
                          <div className="table-column-heading">
                            <span className="table-column-name">{column}</span>
                            <ColumnValueFilter column={column} options={columnFilterOptions[column] ?? []} selectedKeys={columnFilters[column]} onChange={(selectedKeys) => updateColumnFilter(column, selectedKeys)} />
                          </div>
                          <select className={`table-type-select type-pill ${columnTypes[column] ?? 'text'}`} aria-label={`Datatyp för ${column}`} value={columnTypes[column] ?? 'text'} onChange={(event) => updateColumnType(column, event.target.value as ColumnType)}><option value="text">Text / kategori</option><option value="number">Tal</option><option value="date">Datum</option></select>
                        </th>)}</tr></thead>
                        <tbody>{rowsForPreview.length ? rowsForPreview.map((row, index) => <tr key={index}>{dataset.columns.map((column) => <td key={column}>{row[column] === null ? <span className="missing-cell">—</span> : String(row[column])}</td>)}</tr>) : <tr><td className="table-empty" colSpan={dataset.columns.length}>Inga rader matchar filtren. <button type="button" onClick={() => setColumnFilters({})}>Rensa filter</button></td></tr>}</tbody>
                      </table>
                    </div>
                    <div className="table-footer"><span>{filteredRows.length} rader {activeColumnFilterCount ? 'visas efter filtrering' : 'totalt'}</span></div>
                  </div>
                )}
                <div className="privacy-footer"><Check size={15} /> Bearbetas lokalt i din webbläsare <span>·</span></div>
              </section>
            </div>
          )}
          {error && !dataset && <div className="error-banner empty-error" role="alert"><CircleHelp size={16} />{error}<button onClick={() => setError('')} aria-label="Stäng felmeddelande"><X size={15} /></button></div>}
        </main>
      )}

      <input ref={fileInput} className="visually-hidden" type="file" accept=".csv,.tsv,.txt,.xlsx" onChange={onFileChange} />
      <input ref={imageInput} className="visually-hidden" type="file" accept="image/png,image/jpeg,image/webp" onChange={saveImage} />
      <input ref={layoutInput} className="visually-hidden" type="file" accept=".json,application/json" onChange={(event) => void importLayoutTemplate(event)} />

      {manualOpen && <ManualGrid onCancel={() => setManualOpen(false)} onSubmit={(next) => { setNewDataset(next); setManualOpen(false) }} />}
    </div>
  )
}

export default App
