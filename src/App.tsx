import { lazy, Suspense, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Check,
  ChevronDown,
  CircleHelp,
  Database,
  FileImage,
  FileSpreadsheet,
  FileUp,
  Layers3,
  LineChart,
  ListFilter,
  Menu,
  MousePointer2,
  Plus,
  Settings2,
  Sparkles,
  Upload,
  X,
} from 'lucide-react'
import {
  aggregateRows,
  convertColumn,
  inferColumnTypes,
  parseDelimitedText,
  parseExcelFile,
  toCsv,
  type Aggregation,
  type ColumnType,
  type DataRow,
  type Dataset,
} from './data'
import './App.css'

const Plot = lazy(async () => {
  const [factory, plotly] = await Promise.all([
    import('react-plotly.js/factory'),
    import('plotly.js-dist-min'),
  ])
  return { default: factory.default(plotly.default) }
})

type Screen = 'home' | 'studio'
type ChartType = 'bar' | 'line' | 'scatter' | 'histogram' | 'box'

const EMPTY_ROWS: DataRow[] = []

const demoDataset: Dataset = {
  columns: ['År', 'Kön', 'Nöjdhet', 'Svar'],
  rows: [
    { År: 2020, Kön: 'Kvinnor', Nöjdhet: 68, Svar: 124 },
    { År: 2020, Kön: 'Män', Nöjdhet: 64, Svar: 109 },
    { År: 2021, Kön: 'Kvinnor', Nöjdhet: 72, Svar: 138 },
    { År: 2021, Kön: 'Män', Nöjdhet: 67, Svar: 117 },
    { År: 2022, Kön: 'Kvinnor', Nöjdhet: 75, Svar: 146 },
    { År: 2022, Kön: 'Män', Nöjdhet: 70, Svar: 129 },
    { År: 2023, Kön: 'Kvinnor', Nöjdhet: 79, Svar: 158 },
    { År: 2023, Kön: 'Män', Nöjdhet: 74, Svar: 141 },
    { År: 2024, Kön: 'Kvinnor', Nöjdhet: 82, Svar: 171 },
    { År: 2024, Kön: 'Män', Nöjdhet: 78, Svar: 153 },
  ],
}

const palettes: Record<string, string[]> = {
  ocean: ['#176b68', '#8b9b68', '#d2a15d', '#a8c6bd', '#546c83'],
  blue: ['#4361ee', '#f4a261', '#2a9d8f', '#e76f51', '#7950f2'],
  warm: ['#cb6c51', '#e6a15c', '#687c62', '#a66f86', '#526d82'],
  mono: ['#243f3d', '#58706c', '#80938d', '#aab8b1', '#c9d2cd'],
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
  mean: 'Det vanliga genomsnittet för varje grupp.',
  median: 'Mittenvärdet i varje grupp.',
  sum: 'Lägger ihop värdena i varje grupp.',
  count: 'Räknar ifyllda värden i varje grupp.',
}

const chartOptions: { value: ChartType; label: string; icon: typeof BarChart3 }[] = [
  { value: 'bar', label: 'Staplar', icon: BarChart3 },
  { value: 'line', label: 'Linje', icon: LineChart },
  { value: 'scatter', label: 'Punkter', icon: MousePointer2 },
  { value: 'histogram', label: 'Histogram', icon: BarChart3 },
  { value: 'box', label: 'Boxplot', icon: Layers3 },
]

const suggestChartTitle = (chartType: ChartType, valueColumn: string, xColumn: string): string => {
  if (chartType === 'histogram' || chartType === 'box') return `Fördelning av ${valueColumn}`
  if (chartType === 'scatter') return `${valueColumn} jämfört med ${xColumn}`
  if (chartType === 'line' && /år|year|datum|date/i.test(xColumn)) return `${valueColumn} över tid`
  return `${valueColumn} per ${xColumn}`
}

const safeText = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const labelOf = (value: unknown): string => (value === null || value === undefined ? 'Saknas' : String(value))

const getNumeric = (value: unknown): number | null => {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value !== 'string' || value.trim() === '') return null
  const parsed = Number(value.replace(',', '.'))
  return Number.isFinite(parsed) ? parsed : null
}

function App() {
  const [screen, setScreen] = useState<Screen>('home')
  const [dataset, setDataset] = useState<Dataset | null>(null)
  const [columnTypes, setColumnTypes] = useState<Record<string, ColumnType>>({})
  const [activeTab, setActiveTab] = useState<'data' | 'chart'>('chart')
  const [chartType, setChartType] = useState<ChartType>('line')
  const [xColumn, setXColumn] = useState('')
  const [valueColumn, setValueColumn] = useState('')
  const [groupColumn, setGroupColumn] = useState('')
  const [aggregation, setAggregation] = useState<Aggregation>('mean')
  const [title, setTitle] = useState('Nöjdhet över tid')
  const [titleCustomized, setTitleCustomized] = useState(false)
  const [subtitle, setSubtitle] = useState('Genomsnittligt resultat per år')
  const [caption, setCaption] = useState('')
  const [showValueLabels, setShowValueLabels] = useState(false)
  const [xLabel, setXLabel] = useState('År')
  const [yLabel, setYLabel] = useState('Nöjdhet (%)')
  const [paletteName, setPaletteName] = useState('ocean')
  const [customColor, setCustomColor] = useState('#176b68')
  const [fontFamily, setFontFamily] = useState('Arial')
  const [lineDash, setLineDash] = useState<'solid' | 'dash' | 'dot'>('solid')
  const [logo, setLogo] = useState<string | null>(null)
  const [manualOpen, setManualOpen] = useState(false)
  const [manualText, setManualText] = useState('År,Kön,Nöjdhet\n2023,Kvinnor,78\n2023,Män,72\n2024,Kvinnor,83\n2024,Män,77')
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const logoInput = useRef<HTMLInputElement>(null)
  const chartRef = useRef<HTMLElement | null>(null)

  const openManualEntry = () => {
    setError('')
    setManualOpen(true)
  }

  const setNewDataset = (next: Dataset, name?: string) => {
    setDataset(next)
    const types = inferColumnTypes(next)
    setColumnTypes(types)
    const likelyTime = next.columns.find((column) => /år|year|datum|date/i.test(column))
    const x = likelyTime ?? next.columns.find((column) => types[column] !== 'number') ?? next.columns[0] ?? ''
    const numericColumns = next.columns.filter((column) => types[column] === 'number' && column !== x)
    const numeric = numericColumns[0] ?? next.columns.find((column) => types[column] === 'number') ?? next.columns[0]
    const nonNumeric = next.columns.find((column) => column !== numeric && column !== x && types[column] !== 'number')
    setXColumn(x)
    setValueColumn(numeric ?? '')
    setGroupColumn(nonNumeric ?? '')
    setAggregation(numericColumns.length ? 'mean' : 'count')
    setChartType('line')
    setTitle(suggestChartTitle('line', numeric ?? 'Värden', x))
    setTitleCustomized(false)
    setSubtitle(name ? `Sammanställning från ${name.replace(/\.[^.]+$/, '')}` : '')
    setCaption('')
    setShowValueLabels(false)
    setXLabel(x)
    setYLabel(numeric ?? '')
    setError('')
    setActiveTab('chart')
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

  const selectChartType = (nextChartType: ChartType) => {
    setChartType(nextChartType)
    if (!titleCustomized) setTitle(suggestChartTitle(nextChartType, valueColumn, xColumn))
  }

  const analyzedRows = useMemo(() => {
    if (!dataset || !xColumn || !valueColumn) return []
    return aggregateRows(dataset.rows, xColumn, valueColumn, groupColumn, aggregation)
  }, [dataset, xColumn, valueColumn, groupColumn, aggregation])

  const numericColumns = dataset?.columns.filter((column) => columnTypes[column] === 'number') ?? []
  const numericValueOptions = numericColumns.filter((column) => chartType === 'histogram' || chartType === 'box' || column !== xColumn)
  const availableValueOptions = aggregation === 'count' || !numericColumns.length
    ? dataset?.columns ?? []
    : numericValueOptions.length
      ? numericValueOptions
      : numericColumns
  const distinctValueOptions = chartType === 'histogram' || chartType === 'box'
    ? availableValueOptions
    : availableValueOptions.filter((column) => column !== xColumn)
  const valueOptions = distinctValueOptions.length ? distinctValueOptions : availableValueOptions
  const chartRows = chartType === 'histogram' || chartType === 'box'
    ? dataset?.rows ?? EMPTY_ROWS
    : analyzedRows

  const plotData = useMemo(() => {
    if (!chartRows.length || !dataset || !valueColumn) return []
    const palette = [...(palettes[paletteName] ?? palettes.ocean)]
    palette[0] = customColor
    const groups = groupColumn
      ? [...new Set(chartRows.map((row) => labelOf(row[groupColumn])))]
      : ['']

    return groups.map((group, index) => {
      const rows = chartRows.filter((row) => !groupColumn || labelOf(row[groupColumn]) === group)
      const name = group || valueColumn
      const color = palette[index % palette.length]
      const common = { name, marker: { color }, showlegend: Boolean(groupColumn) }

      if (chartType === 'histogram') {
        return {
          ...common,
          type: 'histogram' as const,
          x: rows.map((row) => getNumeric(row[valueColumn])).filter((value): value is number => value !== null),
          opacity: groupColumn ? 0.72 : 0.88,
          marker: { color, line: { color, width: 1 } },
        }
      }
      if (chartType === 'box') {
        return {
          ...common,
          type: 'box' as const,
          y: rows.map((row) => getNumeric(row[valueColumn])).filter((value): value is number => value !== null),
          boxpoints: 'outliers' as const,
          marker: { color, size: 5 },
        }
      }

      const validRows = rows.filter((row) => row[xColumn] !== null && getNumeric(row[valueColumn]) !== null)
      if (chartType === 'bar') {
        const values = validRows.map((row) => getNumeric(row[valueColumn]) as number)
        return {
          ...common,
          type: 'bar' as const,
          x: validRows.map((row) => row[xColumn] as string | number),
          y: values,
          text: showValueLabels ? values.map(String) : undefined,
          textposition: showValueLabels ? ('outside' as const) : undefined,
          cliponaxis: false,
        }
      }
      const values = validRows.map((row) => getNumeric(row[valueColumn]) as number)
      return {
        ...common,
        type: 'scatter' as const,
        mode: chartType === 'line' ? ('lines+markers' as const) : ('markers' as const),
        x: validRows.map((row) => row[xColumn] as string | number),
        y: values,
        text: showValueLabels ? values.map(String) : undefined,
        textposition: showValueLabels ? ('top center' as const) : undefined,
        line: { color, width: 2.5, dash: lineDash },
        marker: { color, size: 8, line: { color: '#ffffff', width: 1.5 } },
      }
    })
  }, [chartRows, dataset, valueColumn, paletteName, customColor, groupColumn, chartType, xColumn, lineDash, showValueLabels])

  const layout = useMemo(() => {
    const annotations = []
    if (subtitle) {
      annotations.push({
          text: safeText(subtitle),
          xref: 'paper' as const,
          yref: 'paper' as const,
          x: 0.02,
          y: 1.03,
          showarrow: false,
          xanchor: 'left' as const,
          font: { family: fontFamily, size: 12, color: '#89938f' },
      })
    }
    if (caption) {
      annotations.push({
        text: safeText(caption),
        xref: 'paper' as const,
        yref: 'paper' as const,
        x: 0,
        y: -0.38,
        showarrow: false,
        xanchor: 'left' as const,
        font: { family: fontFamily, size: 10, color: '#89938f' },
      })
    }

    return {
      autosize: true,
      height: 410,
      paper_bgcolor: 'rgba(0,0,0,0)',
      plot_bgcolor: 'rgba(0,0,0,0)',
      font: { family: fontFamily, color: '#68736f', size: 12 },
      title: {
        text: safeText(title),
        x: 0.02,
        xanchor: 'left' as const,
        y: 0.98,
        font: { family: fontFamily, size: 19, color: '#20322e' },
      },
      annotations,
      xaxis: {
        title: {
          text: safeText(
            chartType === 'histogram'
              ? valueColumn
              : chartType === 'box'
                ? groupColumn || 'Värde'
                : xLabel,
          ),
        },
        showgrid: false,
        zeroline: false,
        linecolor: '#e7ebe8',
        tickfont: { color: '#74807b' },
      },
      yaxis: {
        title: { text: safeText(chartType === 'histogram' ? 'Antal' : yLabel) },
        gridcolor: '#edf0ed',
        zeroline: false,
        linecolor: '#e7ebe8',
        tickfont: { color: '#74807b' },
      },
      legend: { orientation: 'h' as const, y: caption ? -0.28 : -0.22, x: 0 },
      margin: { t: subtitle ? 84 : 66, r: 28, b: caption ? 112 : 76, l: 58 },
      barmode: 'group' as const,
      boxmode: 'group' as const,
      images: logo
        ? [{
          source: logo,
          xref: 'paper' as const,
          yref: 'paper' as const,
          x: 0.99,
          y: 0.99,
          sizex: 0.15,
          sizey: 0.15,
          xanchor: 'right' as const,
          yanchor: 'top' as const,
          sizing: 'contain' as const,
          opacity: 0.9,
          layer: 'above' as const,
        }]
        : [],
    }
  }, [fontFamily, title, subtitle, caption, chartType, valueColumn, xLabel, yLabel, logo, groupColumn])

  const missingCellCount = dataset
    ? dataset.rows.reduce(
        (total, row) => total + dataset.columns.filter((column) => row[column] === null).length,
        0,
      )
    : 0

  const exportChart = async () => {
    if (activeTab !== 'chart') {
      setError('Öppna fliken Visualisera innan du exporterar en figur.')
      return
    }
    if (!chartRef.current) {
      setError('Diagrammet laddas fortfarande. Prova att exportera igen om en liten stund.')
      return
    }
    try {
      const { default: Plotly } = await import('plotly.js-dist-min')
      await Plotly.downloadImage(chartRef.current, {
        format: 'png',
        filename: 'dataanalyzer-diagram',
        width: 1400,
        height: 900,
        scale: 2,
      })
    } catch {
      setError('Diagrammet kunde inte exporteras. Prova att använda diagrammets kameraikon.')
    }
  }

  const exportData = () => {
    if (!dataset) return
    const columns = aggregation === 'none'
      ? dataset.columns
      : [...new Set([xColumn, ...(groupColumn ? [groupColumn] : []), valueColumn])]
    const exportDataset: Dataset = {
      columns,
      rows: aggregation === 'none'
        ? dataset.rows
        : analyzedRows.map((row) =>
            Object.fromEntries(columns.map((column) => [column, row[column] ?? null])) as DataRow,
          ),
    }
    const blob = new Blob([toCsv(exportDataset)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'dataanalyzer-data.csv'
    document.body.append(link)
    link.click()
    window.setTimeout(() => {
      link.remove()
      URL.revokeObjectURL(url)
    }, 1000)
  }

  const saveLogo = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Välj en PNG-, JPG- eller WebP-bild för logotypen.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => setLogo(typeof reader.result === 'string' ? reader.result : null)
    reader.onerror = () => setError('Bilden kunde inte läsas.')
    reader.readAsDataURL(file)
    event.target.value = ''
  }

  const submitManualData = () => {
    try {
      setNewDataset(parseDelimitedText(manualText))
      setManualOpen(false)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Tabellen kunde inte läsas.')
    }
  }

  const rowsForPreview = dataset?.rows.slice(0, 7) ?? []

  return (
    <div className="app-shell">
      <header className="site-header">
        <button className="brand" onClick={() => setScreen('home')} aria-label="DataAnalyzer startsida">
          <span className="brand-mark"><BarChart3 size={19} strokeWidth={2.2} /></span>
          <span>data<span className="brand-light">analyzer</span></span>
        </button>
        <nav className="main-nav" aria-label="Huvudmeny">
          <button className={screen === 'home' ? 'nav-link active' : 'nav-link'} onClick={() => setScreen('home')}>Översikt</button>
          <button className={screen === 'studio' ? 'nav-link active' : 'nav-link'} onClick={() => openStudio()}>Verktyget</button>
        </nav>
        <div className="header-actions">
          <button className="button button-dark header-cta" onClick={() => openStudio()}>
            Öppna verktyget <ArrowRight size={16} />
          </button>
          <button className="icon-button mobile-menu" onClick={() => openStudio()} aria-label="Öppna verktyget"><Menu size={20} /></button>
        </div>
      </header>

      {screen === 'home' ? (
        <main className="home-page">
          <section className="hero-section">
            <div className="hero-copy">
              <div className="eyebrow"><span className="eyebrow-dot" /> ANALYSERA MED TYDLIGHET</div>
              <h1>Från rå data<br />till <span>klara insikter.</span></h1>
              <p className="hero-lead">Gör data begriplig. Importera din tabell, hitta mönstren och skapa diagram som berättar historien — utan att skriva en rad kod.</p>
              <div className="hero-buttons">
                <button className="button button-dark button-large" onClick={() => openStudio()}>
                  Börja analysera <ArrowRight size={17} />
                </button>
                <button className="button button-quiet button-large" onClick={() => openStudio(true)}>
                  Prova med exempeldatan
                </button>
              </div>
              <div className="privacy-note"><Check size={15} /> Dina filer stannar i din webbläsare</div>
            </div>
            <div className="hero-visual">
              <div className="chart-window">
                <div className="window-top">
                  <div className="window-dots"><i /><i /><i /></div>
                  <span>din-analys · diagram</span>
                  <button aria-label="Diagraminställningar"><Settings2 size={15} /></button>
                </div>
                <div className="preview-chart">
                  <div className="preview-title">Nöjdhet över tid <span>↗</span></div>
                  <div className="preview-subtitle">Genomsnittligt resultat per år</div>
                  <svg viewBox="0 0 500 230" role="img" aria-label="Exempel på linjediagram med resultat som ökar över tid">
                    <line x1="42" y1="35" x2="42" y2="188" className="chart-axis" />
                    <line x1="42" y1="188" x2="470" y2="188" className="chart-axis" />
                    <line x1="42" y1="150" x2="470" y2="150" className="chart-grid" />
                    <line x1="42" y1="110" x2="470" y2="110" className="chart-grid" />
                    <line x1="42" y1="70" x2="470" y2="70" className="chart-grid" />
                    <text x="12" y="153">60</text><text x="12" y="113">70</text><text x="12" y="73">80</text>
                    <polyline points="68,130 163,112 258,96 353,79 448,56" className="chart-line chart-line-a" />
                    <polyline points="68,147 163,134 258,119 353,103 448,87" className="chart-line chart-line-b" />
                    <g className="chart-points-a"><circle cx="68" cy="130" r="4" /><circle cx="163" cy="112" r="4" /><circle cx="258" cy="96" r="4" /><circle cx="353" cy="79" r="4" /><circle cx="448" cy="56" r="4" /></g>
                    <g className="chart-points-b"><circle cx="68" cy="147" r="4" /><circle cx="163" cy="134" r="4" /><circle cx="258" cy="119" r="4" /><circle cx="353" cy="103" r="4" /><circle cx="448" cy="87" r="4" /></g>
                    <text x="58" y="209">2020</text><text x="153" y="209">2021</text><text x="248" y="209">2022</text><text x="343" y="209">2023</text><text x="438" y="209">2024</text>
                  </svg>
                  <div className="chart-legend"><span><i className="legend-a" /> Kvinnor</span><span><i className="legend-b" /> Män</span></div>
                </div>
                <div className="floating-stat"><span className="stat-icon"><Sparkles size={16} /></span><span><b>+14%</b><small>förbättring över tid</small></span></div>
                <div className="floating-file"><span className="file-icon"><FileSpreadsheet size={16} /></span><span><b>resultat.xlsx</b><small>10 rader · 4 kolumner</small></span><Check size={15} /></div>
              </div>
              <div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" />
            </div>
          </section>

          <section className="trust-strip">
            <span>ENKLARE ANALYS, STEG FÖR STEG</span>
            <div><FileUp size={16} /> Importera</div><ArrowRight size={14} className="strip-arrow" />
            <div><ListFilter size={16} /> Sammanställ</div><ArrowRight size={14} className="strip-arrow" />
            <div><BarChart3 size={16} /> Visualisera</div><ArrowRight size={14} className="strip-arrow" />
            <div><ArrowDownToLine size={16} /> Exportera</div>
          </section>

          <section className="process-section">
            <div className="section-heading">
              <div><div className="eyebrow">ETT TYDLIGT ARBETSFLÖDE</div><h2>Från första fil till färdig figur.</h2></div>
              <p>Du behöver inte kunna statistik. DataAnalyzer hjälper dig göra rätt saker, i rätt ordning.</p>
            </div>
            <div className="process-grid">
              <article className="process-card"><span className="step-number">01</span><div className="process-icon mint"><Upload size={20} /></div><h3>Ta in din data</h3><p>Importera en Excel- eller CSV-fil, klistra in en tabell eller börja med ett exempel.</p><span className="process-tag">XLSX · CSV · MANUELLT</span></article>
              <article className="process-card"><span className="step-number">02</span><div className="process-icon sand"><ListFilter size={20} /></div><h3>Sammanfatta enkelt</h3><p>Välj vad du vill jämföra och låt verktyget räkna genomsnitt, antal eller andra vanliga mått.</p><span className="process-tag">JÄMFÖR · SAMMANFATTA</span></article>
              <article className="process-card"><span className="step-number">03</span><div className="process-icon blue"><BarChart3 size={20} /></div><h3>Visa det visuellt</h3><p>Välj diagramtyp och finjustera färger, rubriker och etiketter tills det känns rätt.</p><span className="process-tag">DIAGRAM · FORMGE</span></article>
              <article className="process-card"><span className="step-number">04</span><div className="process-icon rose"><ArrowDownToLine size={20} /></div><h3>Dela resultatet</h3><p>Exportera figuren som bild eller hämta den sammanställda datan som CSV.</p><span className="process-tag">PNG · CSV</span></article>
            </div>
          </section>

          <section className="home-cta">
            <div className="cta-pattern" />
            <div className="cta-copy"><div className="eyebrow light-eyebrow">REDO ATT BÖRJA?</div><h2>Din data har något att berätta.</h2><p>Skapa en tydlig figur att spara till din presentation.</p></div>
            <button className="button button-light button-large" onClick={() => openStudio()}>Öppna verktyget <ArrowRight size={17} /></button>
          </section>
          <footer className="site-footer"><button className="brand footer-brand" onClick={() => setScreen('home')}><span className="brand-mark"><BarChart3 size={17} /></span><span>data<span className="brand-light">analyzer</span></span></button><span>En enkel arbetsyta för dina data.</span><span>Byggd för tydlighet <span className="footer-spark">✳</span></span></footer>
        </main>
      ) : (
        <main className="studio-page">
          <div className="studio-topline">
            <button className="back-link" onClick={() => setScreen('home')}><ArrowLeft size={16} /> Till startsidan</button>
            <div className="workspace-title"><span className="workspace-status" /> NY ANALYS <ChevronDown size={14} /></div>
            <div className="topline-spacer" />
            <button className="button button-outline button-small" onClick={exportData} disabled={!dataset}><ArrowDownToLine size={15} /> Exportera data</button>
            <button className="button button-dark button-small" onClick={() => void exportChart()} disabled={!dataset || activeTab !== 'chart'}><ArrowDownToLine size={15} /> Exportera figur</button>
          </div>

          {!dataset ? (
            <section className="empty-workspace">
              <div className="empty-intro"><div className="eyebrow">DIN ANALYS BÖRJAR HÄR</div><h1>Först, din data.</h1><p>Välj en fil att importera eller klistra in en tabell. Datan lämnar aldrig din webbläsare.</p></div>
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
                <button className="alternative-card" onClick={openManualEntry}><span className="alternative-icon"><Plus size={19} /></span><span><b>Klistra in data</b><small>Skriv eller klistra in en tabell</small></span><ArrowRight size={17} /></button>
                <button className="alternative-card" onClick={() => setNewDataset(demoDataset)}><span className="alternative-icon sample"><Sparkles size={18} /></span><span><b>Prova med exempeldatan</b><small>Utforska verktyget med ett exempel</small></span><ArrowRight size={17} /></button>
              </div>
              <p className="local-note"><CircleHelp size={15} /> Dina filer läses lokalt och skickas inte till någon server.</p>
            </section>
          ) : (
            <div className="workspace">
              <aside className="control-panel">
                <div className="panel-heading"><div><div className="eyebrow">ANALYSVERKTYG</div><h2>Bygg din figur</h2></div><button className="icon-button" onClick={() => setDataset(null)} aria-label="Stäng dataset"><X size={17} /></button></div>
                <div className="dataset-chip"><span><Database size={16} /></span><div><b>{dataset.rows.length} rader</b><small>{dataset.columns.length} kolumner · {missingCellCount} saknade värden</small></div><Check size={15} className="chip-check" /></div>
                <div className="step-tabs">
                  <button className={activeTab === 'data' ? 'step-tab active' : 'step-tab'} onClick={() => setActiveTab('data')}><span>1</span> Data</button>
                  <button className={activeTab === 'chart' ? 'step-tab active' : 'step-tab'} onClick={() => setActiveTab('chart')}><span>2</span> Visualisera</button>
                </div>

                {activeTab === 'data' ? (
                  <div className="panel-section">
                    <div className="field-section-title"><span>Variabler</span><span className="muted-count">{dataset.columns.length}</span></div>
                    <p className="field-help">Kontrollera att varje kolumn har rätt typ. Det hjälper oss att föreslå passande diagram.</p>
                    <div className="column-type-list">
                      {dataset.columns.map((column) => (
                        <label className="column-type-row" key={column}>
                          <span className="column-name"><span className={`type-dot ${columnTypes[column]}`} />{column}</span>
                          <select value={columnTypes[column] ?? 'text'} onChange={(event) => updateColumnType(column, event.target.value as ColumnType)} aria-label={`Datatyp för ${column}`}>
                            <option value="text">Text / kategori</option><option value="number">Tal</option><option value="date">Datum</option>
                          </select>
                        </label>
                      ))}
                    </div>
                    <div className="panel-divider" />
                    <button className="button button-outline full-width" onClick={() => fileInput.current?.click()}><FileUp size={16} /> Byt dataset</button>
                  </div>
                ) : (
                  <>
                    <div className="panel-section">
                      <div className="field-section-title"><span>1. Välj diagram</span></div>
                      <div className="chart-type-grid">
                        {chartOptions.map(({ value, label, icon: Icon }) => (
                          <button key={value} className={chartType === value ? 'chart-type active' : 'chart-type'} onClick={() => selectChartType(value)} disabled={(value === 'histogram' || value === 'box') && !numericColumns.length}>
                            <Icon size={17} /><span>{label}</span>
                          </button>
                        ))}
                      </div>
                      <p className="field-help chart-type-help">
                        {chartType === 'line' && 'Bra för att visa hur något förändras över tid.'}
                        {chartType === 'bar' && 'Bra för att jämföra olika grupper eller kategorier.'}
                        {chartType === 'scatter' && 'Visar hur två värden hänger ihop.'}
                        {chartType === 'histogram' && 'Visar hur ofta olika värden förekommer.'}
                        {chartType === 'box' && 'Visar spridningen och mittenvärdet i dina data.'}
                      </p>
                    </div>
                    <div className="panel-divider" />
                    <div className="panel-section">
                      <div className="field-section-title"><span>2. Välj data</span><span className="hint-pill">enkelt</span></div>
                      {chartType !== 'histogram' && chartType !== 'box' && (
                        <label className="field-label">Visa längs den vågräta axeln<select value={xColumn} onChange={(event) => {
                          const nextX = event.target.value
                          setXColumn(nextX)
                          setXLabel(nextX)
                          if (!titleCustomized) setTitle(suggestChartTitle(chartType, valueColumn, nextX))
                          if (nextX === groupColumn) setGroupColumn('')
                          if (nextX === valueColumn && valueOptions.find((column) => column !== nextX)) setValueColumn(valueOptions.find((column) => column !== nextX) ?? valueColumn)
                        }}>{dataset.columns.filter((column) => column !== valueColumn || dataset.columns.length === 1).map((column) => <option key={column} value={column}>{column}</option>)}</select></label>
                      )}
                      <label className="field-label">{chartType === 'histogram' || chartType === 'box' ? 'Värde att visa' : 'Värde att mäta'}<select value={valueColumn} onChange={(event) => {
                        const nextValue = event.target.value
                        setValueColumn(nextValue)
                        setYLabel(nextValue)
                        if (!titleCustomized) setTitle(suggestChartTitle(chartType, nextValue, xColumn))
                        if (nextValue === groupColumn) setGroupColumn('')
                      }}>{valueOptions.map((column) => <option key={column} value={column}>{column}</option>)}</select></label>
                      <label className="field-label">Dela upp efter <span className="optional">valfritt</span><select value={groupColumn} onChange={(event) => setGroupColumn(event.target.value)}><option value="">Ingen uppdelning</option>{dataset.columns.filter((column) => column !== xColumn && column !== valueColumn).map((column) => <option key={column} value={column}>{column}</option>)}</select></label>
                      {chartType !== 'histogram' && chartType !== 'box' && (
                        <label className="field-label">Hur ska värden sammanfattas?<select value={aggregation} onChange={(event) => {
                          const nextAggregation = event.target.value as Aggregation
                          setAggregation(nextAggregation)
                          if (nextAggregation !== 'count' && !numericColumns.includes(valueColumn) && numericColumns[0]) setValueColumn(numericColumns[0])
                        }}>{aggregations.filter((item) => numericColumns.length || item.value === 'none' || item.value === 'count').map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select><small className="field-hint">{aggregationHelp[aggregation]}</small></label>
                      )}
                    </div>
                    <div className="panel-divider" />
                    <details className="advanced-settings">
                      <summary><Settings2 size={15} /> Anpassa utseende <ChevronDown size={15} /></summary>
                      <div className="settings-fields">
                        <label className="field-label">Rubrik<input value={title} onChange={(event) => { setTitle(event.target.value); setTitleCustomized(true) }} /></label>
                        <label className="field-label">Underrubrik<input value={subtitle} onChange={(event) => setSubtitle(event.target.value)} placeholder="Valfri underrubrik" /></label>
                        <label className="field-label">Bildtext<input value={caption} onChange={(event) => setCaption(event.target.value)} placeholder="Valfri bildtext" /></label>
                        <label className="field-label">Etikett för x-axel<input value={xLabel} onChange={(event) => setXLabel(event.target.value)} /></label>
                        <label className="field-label">Etikett för y-axel<input value={yLabel} onChange={(event) => setYLabel(event.target.value)} /></label>
                        <div className="two-fields">
                          <label className="field-label">Färgtema<select value={paletteName} onChange={(event) => { setPaletteName(event.target.value); setCustomColor(palettes[event.target.value][0]) }}><option value="ocean">Hav & salvia</option><option value="blue">Klar kontrast</option><option value="warm">Varma toner</option><option value="mono">Monokrom</option></select></label>
                          <label className="field-label">Detaljfärg<input className="color-input" type="color" value={customColor} onChange={(event) => setCustomColor(event.target.value)} /></label>
                        </div>
                        {(chartType === 'bar' || chartType === 'line' || chartType === 'scatter') && (
                          <label className="check-label">
                            <input type="checkbox" checked={showValueLabels} onChange={(event) => setShowValueLabels(event.target.checked)} />
                            <span>Visa värden i diagrammet</span>
                          </label>
                        )}
                        <div className="two-fields">
                          <label className="field-label">Typsnitt<select value={fontFamily} onChange={(event) => setFontFamily(event.target.value)}><option>Arial</option><option>Georgia</option><option>Verdana</option><option>Courier New</option></select></label>
                          {chartType === 'line' && <label className="field-label">Linje<select value={lineDash} onChange={(event) => setLineDash(event.target.value as typeof lineDash)}><option value="solid">Hel</option><option value="dash">Streckad</option><option value="dot">Prickad</option></select></label>}
                        </div>
                        <div className="logo-row">
                          <div><b><FileImage size={15} /> Logotyp</b><small>{logo ? 'Bild tillagd i diagrammet' : 'Lägg till en bild i figuren'}</small></div>
                          {logo && <button className="remove-logo" onClick={() => setLogo(null)} aria-label="Ta bort logotyp"><X size={14} /></button>}
                          <button className="button button-outline button-tiny" onClick={() => logoInput.current?.click()}>{logo ? 'Byt bild' : 'Lägg till'}</button>
                        </div>
                      </div>
                    </details>
                  </>
                )}
              </aside>

              <section className="results-panel">
                <div className="results-heading">
                  <div><div className="eyebrow">{activeTab === 'chart' ? 'DIN VISUALISERING' : 'FÖRHANDSVISNING'}</div><h1>{activeTab === 'chart' ? title || 'Din visualisering' : 'Granska din data'}</h1></div>
                  <div className="result-actions">
                    <button className="button button-outline button-small" onClick={exportData}><ArrowDownToLine size={15} /> CSV</button>
                    <button className="button button-dark button-small" onClick={() => void exportChart()} disabled={activeTab !== 'chart'}><ArrowDownToLine size={15} /> PNG</button>
                  </div>
                </div>
                {error && <div className="error-banner" role="alert"><CircleHelp size={16} />{error}<button onClick={() => setError('')} aria-label="Stäng felmeddelande"><X size={15} /></button></div>}
                {activeTab === 'chart' ? (
                  <>
                    <div className="chart-card">
                      {plotData.length ? (
                        <Suspense fallback={<div className="chart-loading">Förbereder diagrammet…</div>}>
                          <Plot
                            data={plotData}
                            layout={layout}
                            config={{ responsive: true, displayModeBar: false, displaylogo: false, toImageButtonOptions: { format: 'png', filename: 'dataanalyzer-diagram', width: 1400, height: 900, scale: 2 } }}
                            style={{ width: '100%', height: '410px' }}
                            useResizeHandler
                            onInitialized={(_figure, graphDiv) => { chartRef.current = graphDiv }}
                            onUpdate={(_figure, graphDiv) => { chartRef.current = graphDiv }}
                          />
                        </Suspense>
                      ) : (
                        <div className="chart-empty"><BarChart3 size={26} /><h3>Välj kolumner som passar diagrammet</h3><p>Kontrollera datatyperna och välj ett numeriskt värde att mäta.</p></div>
                      )}
                    </div>
                    <div className="chart-meta"><span><span className="meta-dot" /> Uppdateras när du ändrar inställningar</span><span>{analyzedRows.length} datapunkter</span></div>
                    <div className="insight-tip"><span className="tip-icon"><Sparkles size={16} /></span><p><b>Tips:</b> Välj en grupperingsvariabel för att jämföra flera kategorier i samma diagram.</p><button onClick={() => setActiveTab('data')}>Granska data <ArrowRight size={14} /></button></div>
                  </>
                ) : (
                  <div className="table-card">
                    <div className="table-toolbar"><div><b>Datatabell</b><span>Förhandsvisar {rowsForPreview.length} av {dataset.rows.length} rader</span></div><button className="button button-outline button-small" onClick={openManualEntry}><Plus size={15} /> Klistra in data</button></div>
                    <div className="table-scroll"><table><thead><tr>{dataset.columns.map((column) => <th key={column}>{column}<span className={`type-pill ${columnTypes[column]}`}>{columnTypes[column] === 'number' ? 'tal' : columnTypes[column] === 'date' ? 'datum' : 'text'}</span></th>)}</tr></thead><tbody>{rowsForPreview.map((row, index) => <tr key={index}>{dataset.columns.map((column) => <td key={column}>{row[column] === null ? <span className="missing-cell">—</span> : String(row[column])}</td>)}</tr>)}</tbody></table></div>
                    <div className="table-footer"><span>{dataset.rows.length} rader totalt</span><span>Ändra kolumntyp i panelen till vänster</span></div>
                  </div>
                )}
                <div className="privacy-footer"><Check size={15} /> Bearbetas lokalt i din webbläsare <span>·</span> Ingen inloggning behövs</div>
              </section>
            </div>
          )}
          {error && !dataset && <div className="error-banner empty-error" role="alert"><CircleHelp size={16} />{error}<button onClick={() => setError('')} aria-label="Stäng felmeddelande"><X size={15} /></button></div>}
        </main>
      )}

      <input ref={fileInput} className="visually-hidden" type="file" accept=".csv,.tsv,.txt,.xlsx" onChange={onFileChange} />
      <input ref={logoInput} className="visually-hidden" type="file" accept="image/png,image/jpeg,image/webp" onChange={saveLogo} />

      {manualOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setManualOpen(false) }}>
          <section className="manual-modal" role="dialog" aria-modal="true" aria-labelledby="manual-title">
            <div className="modal-heading"><div><div className="eyebrow">MANUELL INMATNING</div><h2 id="manual-title">Klistra in din tabell</h2></div><button className="icon-button" onClick={() => setManualOpen(false)} aria-label="Stäng"><X size={18} /></button></div>
            <p>Klistra in data från ett kalkylblad. Använd den första raden som kolumnrubriker.</p>
            {error && <div className="error-banner modal-error" role="alert"><CircleHelp size={15} />{error}<button onClick={() => setError('')} aria-label="Stäng felmeddelande"><X size={14} /></button></div>}
            <textarea value={manualText} onChange={(event) => { setManualText(event.target.value); setError('') }} spellCheck={false} aria-label="Tabell att importera" />
            <div className="modal-footer"><span>Komma, semikolon eller tabbavgränsning fungerar.</span><button className="button button-dark" onClick={submitManualData}>Använd tabellen <ArrowRight size={16} /></button></div>
          </section>
        </div>
      )}
    </div>
  )
}

export default App
