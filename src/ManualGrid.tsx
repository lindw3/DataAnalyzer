import { useState, type ClipboardEvent } from 'react'
import Papa from 'papaparse'
import { Plus, X } from 'lucide-react'
import { rowsFromMatrix, type Dataset } from './data'

interface ManualGridProps {
  onCancel: () => void
  onSubmit: (dataset: Dataset) => void
}

const emptyGrid = () => Array.from({ length: 9 }, () => Array<string>(4).fill(''))

export default function ManualGrid({ onCancel, onSubmit }: ManualGridProps) {
  const [cells, setCells] = useState(emptyGrid)
  const [error, setError] = useState('')

  const updateCells = (rowIndex: number, columnIndex: number, values: string[][]) => {
    setCells((current) => {
      const width = Math.max(current[0].length, columnIndex + Math.max(...values.map((row) => row.length)))
      const height = Math.max(current.length, rowIndex + values.length)
      return Array.from({ length: height }, (_, row) =>
        Array.from({ length: width }, (_, column) => {
          const pasted = values[row - rowIndex]?.[column - columnIndex]
          return pasted === undefined ? current[row]?.[column] ?? '' : pasted
        }),
      )
    })
    setError('')
  }

  const paste = (event: ClipboardEvent<HTMLInputElement>, row: number, column: number) => {
    const text = event.clipboardData.getData('text')
    if (!text.includes('\t') && !text.includes('\n') && !text.includes('\r')) return
    event.preventDefault()
    const result = Papa.parse<string[]>(text, { delimiter: '\t', skipEmptyLines: false })
    if (result.errors.length) {
      setError(`Kunde inte klistra in tabellen: ${result.errors[0].message}`)
      return
    }
    const values = result.data
    if (values.length > 1 && values[values.length - 1].every((value) => value === '')) values.pop()
    if (values.length) updateCells(row, column, values)
  }

  const submit = () => {
    const activeColumns = cells[0].map((header, index) => ({
      header: header.trim(),
      index,
      hasData: cells.slice(1).some((row) => row[index].trim() !== ''),
    })).filter(({ header, hasData }) => header || hasData)
    if (!activeColumns.length || activeColumns.some(({ header }) => !header)) {
      setError('Ange en rubrik för varje kolumn som innehåller data.')
      return
    }
    if (new Set(activeColumns.map(({ header }) => header)).size !== activeColumns.length) {
      setError('Varje kolumn måste ha en unik rubrik.')
      return
    }
    try {
      const matrix = [
        activeColumns.map(({ header }) => header),
        ...cells.slice(1).map((row) => activeColumns.map(({ index }) => row[index].trim() ? row[index] : null)),
      ]
      onSubmit(rowsFromMatrix(matrix))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Tabellen kunde inte läsas.')
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onCancel() }}>
      <section className="manual-modal" role="dialog" aria-modal="true" aria-labelledby="manual-title">
        <div className="modal-heading">
          <div><div className="eyebrow">MANUELL INMATNING</div><h2 id="manual-title">Ange din data</h2></div>
          <button className="icon-button" onClick={onCancel} aria-label="Stäng"><X size={18} /></button>
        </div>
        <p>Skriv kolumnrubriker och värden i cellerna. Du kan också klistra in flera celler från ett kalkylblad.</p>
        {error && <div className="error-banner" role="alert">{error}</div>}
        <div className="manual-grid-scroll">
          <table className="manual-grid">
            <thead><tr><th scope="col">Rad</th>{cells[0].map((_, column) => <th scope="col" key={column}>Kolumn {column + 1}</th>)}</tr></thead>
            <tbody>{cells.map((row, rowIndex) => (
              <tr key={rowIndex}>
                <th scope="row">{rowIndex === 0 ? 'Rubrik' : rowIndex}</th>
                {row.map((value, columnIndex) => (
                  <td key={columnIndex}>
                    <input
                      aria-label={rowIndex === 0 ? `Rubrik kolumn ${columnIndex + 1}` : `Rad ${rowIndex}, kolumn ${columnIndex + 1}`}
                      value={value}
                      placeholder={rowIndex === 0 ? 'Kolumnnamn' : ''}
                      onChange={(event) => updateCells(rowIndex, columnIndex, [[event.target.value]])}
                      onPaste={(event) => paste(event, rowIndex, columnIndex)}
                    />
                  </td>
                ))}
              </tr>
            ))}</tbody>
          </table>
        </div>
        <div className="manual-grid-actions">
          <button className="button button-outline button-small" onClick={() => setCells((current) => [...current, Array<string>(current[0].length).fill('')])}><Plus size={14} /> Lägg till rad</button>
          <button className="button button-outline button-small" onClick={() => setCells((current) => current.map((row) => [...row, '']))}><Plus size={14} /> Lägg till kolumn</button>
        </div>
        <div className="modal-footer"><span>Tomma rader och kolumner utelämnas.</span><button className="button button-dark" onClick={submit}>Använd tabellen</button></div>
      </section>
    </div>
  )
}
