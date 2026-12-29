import { useEffect, useState } from 'react'
import { BarChart3, ChevronLeft, ChevronRight } from 'lucide-react'

const years = [2020, 2021, 2022, 2023, 2024]
const xPositions = [68, 163, 258, 353, 448]
const points = (values: number[]) => values.map((y, index) => `${xPositions[index]},${y}`).join(' ')

function Axes({ yTicks, xTicks }: { yTicks: [string, string, string]; xTicks: Array<[number, string | number]> }) {
  return <>
    <line x1="42" y1="35" x2="42" y2="188" className="chart-axis" />
    <line x1="42" y1="188" x2="470" y2="188" className="chart-axis" />
    {[150, 110, 70].map((y, index) => <g key={y}>
      <line x1="42" y1={y} x2="470" y2={y} className="chart-grid" />
      <text x="12" y={y + 3}>{yTicks[index]}</text>
    </g>)}
    {xTicks.map(([x, label]) => <text key={x} x={x - 10} y="209">{label}</text>)}
  </>
}

const yearTicks: Array<[number, number]> = years.map((year, index) => [xPositions[index], year])

function LinePreview() {
  return <svg viewBox="0 0 500 230" role="img" aria-label="Exempel på linjediagram med resultat som ökar över tid">
    <Axes yTicks={['60', '70', '80']} xTicks={yearTicks} />
    <polyline points={points([130, 110, 94, 78, 54])} className="chart-line chart-line-a" />
    <polyline points={points([146, 134, 118, 102, 86])} className="chart-line chart-line-b" />
    <g className="chart-points-a">{[130, 110, 94, 78, 54].map((y, index) => <circle key={y} cx={xPositions[index]} cy={y} r="4" />)}</g>
    <g className="chart-points-b">{[146, 134, 118, 102, 86].map((y, index) => <circle key={y} cx={xPositions[index]} cy={y} r="4" />)}</g>
    <g className="preview-labels preview-labels-a" textAnchor="middle">{[[120, 65], [100, 70], [84, 74], [68, 78], [44, 84]].map(([y, value], index) => <text key={y} x={xPositions[index]} y={y}>{value}</text>)}</g>
    <g className="preview-labels preview-labels-b" textAnchor="middle">{[[162, 61], [150, 64], [134, 68], [118, 72], [102, 76]].map(([y, value], index) => <text key={y} x={xPositions[index]} y={y}>{value}</text>)}</g>
  </svg>
}

// Punkterna sprids kring en linje med negativt samband, som i exempeldatan.
const scatterPoints: Array<[number, number]> = [
  [62, 58], [80, 82], [91, 54], [108, 90], [124, 70], [139, 101], [151, 76], [168, 112], [183, 88], [196, 121],
  [214, 96], [229, 118], [243, 98], [258, 134], [272, 105], [289, 141], [304, 119], [318, 147], [337, 126], [352, 158],
  [369, 133], [386, 164], [401, 143], [419, 170], [437, 151], [455, 176],
]

function ScatterPreview() {
  return <svg viewBox="0 0 500 230" role="img" aria-label="Exempel på punktdiagram med regressionslinje som visar lägre trivsel vid högre stress">
    <Axes yTicks={['40', '60', '80']} xTicks={[[68, '10'], [163, '30'], [258, '50'], [353, '70'], [448, '90']]} />
    <g className="chart-points-a">{scatterPoints.map(([x, y]) => <circle key={x} cx={x} cy={y} r="4" />)}</g>
    <line x1="55" y1="62" x2="462" y2="173" className="chart-line chart-regression" />
  </svg>
}

const stackLayers = [
  { className: 'stack-a', values: [146, 138, 128, 120, 108] },
  { className: 'stack-b', values: [116, 104, 92, 80, 66] },
  { className: 'stack-c', values: [98, 82, 68, 52, 36] },
]

function StackPreview() {
  return <svg viewBox="0 0 500 230" role="img" aria-label="Exempel på staplat ytdiagram med utbildningstimmar per avdelning">
    <Axes yTicks={['500', '1 000', '1 500']} xTicks={yearTicks} />
    {stackLayers.map((layer, index) => {
      const floor = stackLayers[index - 1]?.values ?? [188, 188, 188, 188, 188]
      const bottom = [...floor].map((y, position) => `${xPositions[position]},${y}`).reverse().join(' ')
      return <polygon key={layer.className} points={`${points(layer.values)} ${bottom}`} className={layer.className} />
    })}
  </svg>
}

const slides = [
  { title: 'Arbetstrivsel över tid', subtitle: 'Genomsnitt per år, skala 0–100', legend: [['legend-a', 'Kvinnor'], ['legend-b', 'Män']], Chart: LinePreview },
  { title: 'Arbetstrivsel och stress', subtitle: 'Punktdiagram med regressionslinje', legend: [['legend-a', 'Medarbetare'], ['legend-regression', 'Regressionslinje']], Chart: ScatterPreview },
  { title: 'Utbildningstimmar per år', subtitle: 'Staplat per avdelning', legend: [['legend-a', 'Vård'], ['legend-b', 'IT'], ['legend-c', 'Ekonomi']], Chart: StackPreview },
]

export default function HeroCarousel() {
  const [index, setIndex] = useState(0)
  const [hovered, setHovered] = useState(false)
  const { title, subtitle, legend, Chart } = slides[index]
  const show = (offset: number) => setIndex((current) => (current + offset + slides.length) % slides.length)

  useEffect(() => {
    if (hovered) return
    const timer = window.setTimeout(() => setIndex((current) => (current + 1) % slides.length), 3000)
    return () => window.clearTimeout(timer)
  }, [index, hovered])

  return <div className="preview-chart" role="region" aria-roledescription="bildspel" aria-label="Exempeldiagram" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
    <div className="preview-heading">
      <div><div className="preview-title">{title}</div><div className="preview-subtitle">{subtitle}</div></div>
      <div className="brand preview-logo" aria-label="DataAnalyzer"><span className="brand-mark"><BarChart3 size={15} strokeWidth={2.2} /></span><span>data<span className="brand-light">analyzer</span></span></div>
    </div>
    <Chart />
    <div className="chart-legend">{legend.map(([className, label]) => <span key={label}><i className={className} /> {label}</span>)}</div>
    <div className="preview-controls">
      <button type="button" aria-label="Föregående diagram" onClick={() => show(-1)}><ChevronLeft size={15} /></button>
      <span>{index + 1} / {slides.length}</span>
      <button type="button" aria-label="Nästa diagram" onClick={() => show(1)}><ChevronRight size={15} /></button>
    </div>
  </div>
}
