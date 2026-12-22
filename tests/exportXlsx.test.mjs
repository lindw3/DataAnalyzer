import test from 'node:test'
import assert from 'node:assert/strict'
import readXlsxFile from 'read-excel-file/node'
import { createXlsx } from '../src/exportXlsx.ts'

test('skapar en Excel-arbetsbok med rubriker, numeriska värden, tomma celler och text', async () => {
  const file = Buffer.from(createXlsx({
    columns: ['Kön', 'Resultat', 'Kommentar'],
    rows: [
      { Kön: 'Kvinna & man', Resultat: 12.5, Kommentar: 'Svar <öppet>' },
      { Kön: 'Man', Resultat: null, Kommentar: null },
    ],
  }))

  const [sheet] = await readXlsxFile(file)
  assert.equal(sheet.sheet, 'Sammanställd data')
  assert.deepEqual(sheet.data, [
    ['Kön', 'Resultat', 'Kommentar'],
    ['Kvinna & man', 12.5, 'Svar <öppet>'],
    ['Man', null, null],
  ])
})
