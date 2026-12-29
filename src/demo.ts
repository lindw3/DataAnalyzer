import type { Dataset } from './data'

// Olika stora avdelningar med olika nivåer och trender gör att alla diagramtyper visar tydliga skillnader.
const departments = [
  { name: 'Vård', size: 35, satisfaction: 58, growth: 1.5, hours: 14, hourGrowth: 3 },
  { name: 'Administration', size: 25, satisfaction: 64, growth: 2, hours: 10, hourGrowth: 1.5 },
  { name: 'IT', size: 20, satisfaction: 66, growth: 4.5, hours: 16, hourGrowth: 5 },
  { name: 'Ekonomi', size: 12, satisfaction: 70, growth: -1, hours: 8, hourGrowth: 1 },
  { name: 'HR', size: 8, satisfaction: 62, growth: 3.5, hours: 20, hourGrowth: 2 },
]
const personDepartments = departments.flatMap((department) => Array.from({ length: department.size }, () => department))

// Deterministiskt brus mellan -0,5 och 0,5 så att exempeldatan alltid blir densamma.
const noise = (seed: number) => {
  const value = Math.sin(seed * 12.9898) * 43758.5453
  return value - Math.floor(value) - 0.5
}

export const demoDataset: Dataset = {
  columns: ['År', 'Arbetstrivsel', 'Stress', 'Utbildningstimmar', 'Kön', 'Åldersgrupp', 'Avdelning', 'Person'],
  rows: Array.from({ length: 100 }, (_, personIndex) =>
    Array.from({ length: 5 }, (_, year) => {
      const index = personIndex * 5 + year
      const gender = personIndex % 2
      const department = personDepartments[(personIndex * 37) % 100]
      const spread = (noise(index + 1) + noise(index + 701) + noise(index + 1409)) * 13
      const satisfaction = Math.max(20, Math.min(98, Math.round(department.satisfaction + year * department.growth + gender * 4 + spread)))
      const stress = Math.max(0, Math.min(100, Math.round(50 + (68 - satisfaction) * 2 + noise(index + 2111) * 60)))
      const hours = department.hours + year * department.hourGrowth + noise(index + 2803) * 12 + (index % 47 === 0 ? 30 : 0)
      return {
        År: 2020 + year,
        Arbetstrivsel: satisfaction,
        Stress: stress,
        Utbildningstimmar: Math.max(0, Math.round(hours)),
        Kön: gender ? 'Kvinnor' : 'Män',
        Åldersgrupp: ['18–34 år', '35–54 år', '55 år eller äldre'][Math.floor(personIndex / 2) % 3],
        Avdelning: department.name,
        Person: `Person ${String(personIndex + 1).padStart(3, '0')}`,
      }
    }),
  ).flat(),
}
