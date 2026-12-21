# Appöversikt

## Syfte

DataAnalyzer riktar sig främst till lekmän som vill presentera resultat från exempelvis en enkät eller webbplatsdata. Appen hjälper användaren gå från en rå datatabell till en enkel sammanställning och en tydlig figur som går att använda i en presentation. Målet är inte att ersätta avancerade analysverktyg eller erbjuda komplex statistisk modellering.

Arbetsflödet är:

1. Importera en CSV- eller Excel-fil, eller mata in data manuellt.
2. Granska kolumner och ändra datatyper vid behov.
3. Välja vad som ska jämföras och hur värden ska sammanfattas.
4. Anpassa diagrammets utseende och texter.
5. Exportera diagrammet och/eller den bearbetade datan.

## Teknisk inriktning

- **React + TypeScript + Vite** för användargränssnitt och byggsystem.
- **Plotly** för diagram och bildexport.
- Filinläsning och databehandling ska i första hand ske lokalt i webbläsaren.
- Ingen backend, projektlagring eller uppladdning av dataset ingår i den första versionen.
- Appen ska kunna byggas som statiska filer och publiceras på GitHub Pages.

## Avsedd kodstruktur

| Plats | Ansvar |
| --- | --- |
| `src/App.tsx` | Startsida, analysverktyg, diagraminställningar och export |
| `src/data.ts` | Fil- och textimport, typinferens, konvertering, aggregering och CSV-export |
| `src/App.css`, `src/index.css` | Komponent- respektive global styling |
| `.github/workflows/` | Automatisk byggning och publicering till GitHub Pages |

Om gränssnittet växer bör komponenter och datafunktioner delas upp efter ansvar, utan att skapa onödig komplexitet.

## Dataflöde

Importerade eller manuellt angivna värden omvandlas till ett gemensamt tabellformat med kolumnnamn och rader. Analysen arbetar på det formatet och producerar en sammanställd tabell. Diagraminställningar hålls åtskilda från datan, så att samma resultat kan visas med olika diagramtyper och utseenden.

Import, analys och diagram bör hållas separerade. Sammanställningar ska vara begripliga och beskrivas med vardagliga ord i gränssnittet. Lägg i första hand till vanliga beskrivande mått och jämförelser, inte avancerade statistiska test.

## Första versionens gränser

- CSV och XLSX är de prioriterade filformaten.
- SAV/SPSS-import ingår inte förrän ett lämpligt webbläsarbaserat stöd har utvärderats.
- Analysfunktioner ska ha tydliga val och begripliga etiketter, inte kräva att användaren skriver kod eller kan statistisk terminologi.
- Prioritera lättlästa figurer med bra exportkvalitet för presentationer.
- Excel-import läser det första kalkylbladet; CSV kan också anges eller klistras in manuellt.
- Bild i diagram stöder PNG, JPG och WebP. Figuren exporteras som PNG och tabellen som CSV.
- Dataset är tillfälliga och försvinner när användaren lämnar eller uppdaterar sidan.
