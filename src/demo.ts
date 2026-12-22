import type { Dataset } from './data'

export const demoDataset: Dataset = {
  columns: ['År', 'Arbetstrivsel', 'Stress', 'Kön', 'Åldersgrupp', 'Person'],
  rows: Array.from({ length: 100 }, (_, personIndex) =>
    Array.from({ length: 5 }, (_, year) => {
      const index = personIndex * 5 + year
      const gender = personIndex % 2
      const satisfaction = 57 + year * 3 + gender * 4 + ((index * 7) % 17)
      const stressNoise = ((personIndex * 13 + year * 11) % 71) - 35
      const stress = Math.max(0, Math.min(100, Math.round((100 - satisfaction) * 2 + stressNoise)))
      return {
        År: 2020 + year,
        Arbetstrivsel: satisfaction,
        Stress: stress,
        Kön: gender ? 'Kvinnor' : 'Män',
        Åldersgrupp: ['18–34 år', '35–54 år', '55 år eller äldre'][Math.floor(personIndex / 2) % 3],
        Person: `Person ${String(personIndex + 1).padStart(3, '0')}`,
      }
    }),
  ).flat(),
}
