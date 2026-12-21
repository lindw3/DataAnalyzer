import type { Dataset } from './data'

export const demoDataset: Dataset = {
  columns: ['År', 'Nöjdhet', 'Kön', 'Åldersgrupp', 'Person'],
  rows: Array.from({ length: 100 }, (_, index) => {
    const year = index % 5
    const gender = Math.floor(index / 5) % 2
    return {
      År: 2020 + year,
      Nöjdhet: 57 + year * 3 + gender * 4 + ((index * 7) % 17),
      Kön: gender ? 'Kvinnor' : 'Män',
      Åldersgrupp: ['18–34 år', '35–54 år', '55 år eller äldre'][Math.floor(index / 10) % 3],
      Person: `Person ${String(index + 1).padStart(3, '0')}`,
    }
  }),
}
