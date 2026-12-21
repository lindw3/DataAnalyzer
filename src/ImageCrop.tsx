import { useState } from 'react'

export type Crop = { left: number; right: number; top: number; bottom: number }
interface ImageCropProps {
  source: string
  crop: Crop
  onApply: (source: string, width: number, height: number, crop: Crop) => void
  onCancel: () => void
}

export default function ImageCrop({ source, crop, onApply, onCancel }: ImageCropProps) {
  const [values, setValues] = useState(() => ({
    left: String(crop.left), right: String(crop.right), top: String(crop.top), bottom: String(crop.bottom),
  }))
  const [error, setError] = useState('')
  const apply = () => {
    const next = { left: Number(values.left), right: Number(values.right), top: Number(values.top), bottom: Number(values.bottom) }
    if (Object.values(values).some((value) => value.trim() === '')
      || Object.values(next).some((value) => !Number.isFinite(value) || value < 0 || value >= 100)
      || next.left + next.right >= 100 || next.top + next.bottom >= 100) {
      setError('Beskärningen måste lämna kvar en del av bilden.')
      return
    }
    const image = new Image()
    image.onerror = () => setError('Bilden kunde inte läsas för beskärning.')
    image.onload = () => {
      const x = Math.round(image.naturalWidth * next.left / 100)
      const y = Math.round(image.naturalHeight * next.top / 100)
      const width = Math.round(image.naturalWidth * (100 - next.right) / 100) - x
      const height = Math.round(image.naturalHeight * (100 - next.bottom) / 100) - y
      if (width < 1 || height < 1) {
        setError('Beskärningen måste lämna kvar minst en pixel.')
        return
      }
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const context = canvas.getContext('2d')
      if (!context) {
        setError('Bilden kunde inte beskäras i den här webbläsaren.')
        return
      }
      try {
        context.drawImage(image, x, y, width, height, 0, 0, width, height)
        const result = canvas.toDataURL('image/png')
        if (result === 'data:,') {
          setError('Bilden är för stor för att beskäras i den här webbläsaren.')
          return
        }
        onApply(result, width, height, next)
      } catch {
        setError('Bilden kunde inte beskäras. Försök med en mindre bild.')
      }
    }
    image.src = source
  }
  return (
    <div className="crop-editor">
      <p className="field-help">Ange hur mycket av originalbilden som ska klippas bort från varje sida.</p>
      <div className="crop-preview">
        <img src={source} alt="Förhandsvisning av beskärning" style={{ clipPath: `inset(${values.top}% ${values.right}% ${values.bottom}% ${values.left}%)` }} />
      </div>
      <div className="two-fields">
        {([['left', 'Vänster'], ['right', 'Höger'], ['top', 'Överkant'], ['bottom', 'Underkant']] as const).map(([key, label]) => (
          <label className="field-label" key={key}>{label} (%)<input type="number" min="0" max="99" value={values[key]} onChange={(event) => { setValues({ ...values, [key]: event.target.value }); setError('') }} /></label>
        ))}
      </div>
      {error && <p className="color-error" role="alert">{error}</p>}
      <div className="crop-actions">
        <button className="button button-outline button-small" onClick={() => setValues({ left: '0', right: '0', top: '0', bottom: '0' })}>Återställ</button>
        <button className="button button-outline button-small" onClick={onCancel}>Avbryt</button>
        <button className="button button-dark button-small" onClick={apply}>Tillämpa</button>
      </div>
    </div>
  )
}
