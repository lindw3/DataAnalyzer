# Appöversikt

## Syfte

DataAnalyzer riktar sig främst till lekmän som vill presentera resultat från exempelvis en enkät eller webbplatsdata. Appen hjälper användaren gå från en rå datatabell till en enkel sammanställning och en tydlig figur som går att använda i en presentation. Målet är inte att ersätta avancerade analysverktyg eller erbjuda komplex statistisk modellering.

Arbetsflödet är:

1. Importera en CSV- eller Excel-fil, eller mata in data manuellt.
2. Granska kolumner och ändra datatyper vid behov.
3. Välja vilka variabler som ska analyseras och hur värden ska sammanfattas.
4. Välja en rekommenderad diagramtyp och anpassa dess utseende.
5. Exportera diagrammet och/eller den bearbetade datan som Excel-fil.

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
| `src/data.ts` | Fil- och textimport, typinferens, konvertering och aggregering |
| `src/exportXlsx.ts` | Skapande av Excel-arbetsbok för exporterad data |
| `src/ManualGrid.tsx` | Manuell inmatning i celler och inklistring från kalkylblad |
| `src/demo.ts` | Påhittade exempeldata på individnivå |
| `src/chartFormatting.ts` | Formatering av värdeetiketter och validering av axelgränser |
| `src/chartLabels.ts`, `src/measureChartLabels.ts` | Automatisk placering av värdeetiketter |
| `src/layoutHelpers.ts` | Stödlinjer, snäppning och gruppering av text |
| `src/ImageCrop.tsx` | Beskärning av uppladdade bilder |
| `src/App.css`, `src/index.css` | Komponent- respektive global styling |
| `.github/workflows/` | Automatisk byggning och publicering till GitHub Pages |

Om gränssnittet växer bör komponenter och datafunktioner delas upp efter ansvar, utan att skapa onödig komplexitet.

## Dataflöde

Importerade eller manuellt angivna värden omvandlas till ett gemensamt tabellformat med kolumnnamn och rader. Kolumnrubrikerna i datatabellen har sökbara värdefilter som påverkar både förhandsvisningen, analysen, diagrammen och Excel-exporten. Analysen arbetar på den filtrerade datan och producerar en sammanställd tabell. Diagraminställningar hålls åtskilda från datan, så att samma resultat kan visas med olika diagramtyper och utseenden.

Import, analys och diagram bör hållas separerade. Välj analysvariabler och sammanfattningsmetod innan diagramtyp. Rekommendera figurer efter variabeltyper och visa tydligt när en typ inte fungerar med valen. Sammanställningar ska vara begripliga och beskrivas med vardagliga ord i gränssnittet. Lägg i första hand till vanliga beskrivande mått och jämförelser, inte avancerade statistiska test.

## Första versionens gränser

- CSV och XLSX är de prioriterade filformaten.
- SAV/SPSS-import ingår inte förrän ett lämpligt webbläsarbaserat stöd har utvärderats.
- Analysfunktioner ska ha tydliga val och begripliga etiketter, inte kräva att användaren skriver kod eller kan statistisk terminologi.
- Förhandsgranskning och datatypskontroll finns på en egen dataflik. Diagramfliken visar variabel- och sammanfattningsval följt av kategoriserade diagramalternativ till vänster, figuren i mitten och utseendeinställningar till höger. Rekommendationer och tillgängliga diagram uppdateras direkt efter analysvalen; datatyper kan ändras från tabellens kolumnrubriker. Sammanfattning kan väljas både med och utan uppdelningsvariabel och beräknas för varje axelvärde samt eventuell uppdelning. Stapeldiagram kräver en sammanfattning om flera plottbara rader har samma axelvärde inom en grupp; annars skulle stapelhöjden kunna bli missvisande.
- Kolumner med årsliknande namn, exempelvis År eller Year, och enbart giltiga fyrsiffriga årtal identifieras som text/kategori. Övriga fyrsiffriga tal förblir numeriska. Datatypen kan ändras manuellt.
- Staplade ytor visar sammanfattade icke-negativa värden per x-värde och grupp. Alla grupper måste ha exakt ett värde för varje x-värde; saknade eller upprepade värden medför en varning i stället för att tolkas som noll. Cirkeldiagram visar andelen rader per ifylld kategori efter filtrering, inte summan av ett valt mått.
- Under Samband mellan variabler finns både Punkter och Punkter med regressionslinje. Regressionslinjen beräknas per grupp utifrån de visade punkterna och kräver en numerisk x-variabel samt minst två giltiga punkter med olika x-värden i gruppen.
- Knappen Automatisk layout ovanför diagrammet väljer ett blått färgtema och en ljusblå bakgrund. Rubriken centreras och blir fet med storlek 24, och underrubriken centreras med storlek 16. Värdeetiketter visas bara i mindre diagram för att undvika överlappning; den automatiska etikettinställningen döljer dem även om användaren sedan väljer ett diagram med många punkter. Etiketter kan alltid slås på manuellt. Analysverktygen och anpassningspanelen kan minimeras och öppnas igen i diagramvyn; analysverktygen är alltid synliga i datavyn. Anpassningspanelen har sökbara inställningar och utfällbara avsnitt även under Grupper.
- Diagrammets axelrubriker, teckenförklaringen och värdeetiketter kan flyttas genom att dra dem. Teckenförklaringen flyttas som en helhet. En klickad värdeetikett öppnar gruppinställningarna; dra etiketten för att flytta den. Flyttade element följer med vid PNG-export och kan återställas med knappen ovanför diagrammet. Popup-rutor placeras om så att de ryms i visningsfönstret.
- Datatabellen har sökbara filter per kolumn med val för att markera eller avmarkera alla synliga sökträffar. Filtren delas av figurflikarna och påverkar all analys och export.
- Under analysalternativen visas datakvalitetsvarningar för de rader som återstår efter filtrering. En kolumn får en täckningsvarning när minst 20 % av värdena saknas. För numeriska kolumner med minst fyra giltiga värden identifieras möjliga extremvärden utanför Q1 − 1,5 × IQR och Q3 + 1,5 × IQR; kvartilerna beräknas genom linjär interpolation. Andelen avser giltiga numeriska värden. Användaren kan välja att exkludera extremvärdena som ett vanligt kolumnfilter och kan ändra eller ta bort filtret i datatabellen. Varningarna räknas om när filtreringen ändras.
- Prioritera lättlästa figurer med bra exportkvalitet för presentationer.
- Excel-import läser det första kalkylbladet; CSV-filer kan också importeras.
- Manuell inmatning sker i ett cellrutnät med kolumnrubriker. Exempeldatan innehåller 100 påhittade personer över fem år, totalt 500 rader och åtta kolumner, inklusive år, arbetstrivsel, stress, utbildningstimmar och kategoriska grupper. Startsidan visar tre automatiskt växlande diagramexempel: linje, punktdiagram med regressionslinje och staplad yta; pilarna låter användaren byta exempel manuellt. Arbetstrivsel och stress ligger på skalan 0–100 med en måttlig negativ korrelation.
- Figurens utseende justeras i flikarna Översikt, Grupper och Element. Översikt har utfällbara avsnitt för rubriker, etiketter, värdeetiketter, axelgränser och utseende. Värdeetiketternas synlighet, färg, format och decimaler är globala standardvärden. Inställningar för linjepunkter, linjetyp och linjetjocklek finns också i Översikt. Rubrik och underrubrik kan formateras, flyttas i figuren och återställas var för sig. Ett klick öppnar rubrikens formatval och ett dubbelklick låter användaren redigera texten i figuren. Färgerna på axelrubriker och axelvärden kan anpassas. Axelgränserna tillämpas med Enter eller när ett inmatningsfält lämnas. Färger kan anges med färgväljare eller HEX-kod.
- Ett klick på en diagramgrupp öppnar en ruta där gruppens utseende kan ändras.
- Värdeetiketter kan visa tal, procentvärden eller andelar omräknade till procent med valfritt antal decimaler.
- Grupper visar endast inställningarna för vald grupp. Gruppens färg, linjetyp, linjetjocklek och värdeetiketter kan åsidosätta de globala standardvärdena; övriga grupper behåller sina standardvärden. Gruppens åsidosättningar kan återställas.
- Värdeetiketter placeras automatiskt för att undvika varandra och figurens staplar och linjer. För två närliggande linjer placeras etiketter helst på linjernas utsidor. Om utrymmet inte räcker visas alla etiketter ändå och de kan överlappa.
- Under Element kan bilder (PNG, JPG och WebP) och textrutor läggas till och tas bort. Bilder kan dras, storleksändras med kanterna och beskäras; beskärningen kan återställas. Textrutor kan dras, få en egen färg och redigeras med dubbelklick. Bakgrundsfärgen kan ändras. Figuren exporteras som PNG och tabellen som Excel-arbetsbok.
- Rubrik, underrubrik, textrutor och bilder markeras i figuren. Ett klick öppnar en ruta med centrering; en separat vågrätt centrerad rubrik eller underrubrik förblir centrerad när texten ändras. Ctrl-klick (Cmd-klick på Mac) markerar flera objekt som kan grupperas eller delas upp. En grupp flyttas och centreras som en enhet. Stödlinjer och snäppning hjälper vid flytt och kan stängas av i objektrutan eller tillfälligt kringgås med Alt. Stödlinjerna ingår inte i PNG-exporten.
- Knappen intill figuren byter plats på x- och y-axeln för alla diagramtyper. Axelrubriker, värdeetiketter och inställda gränser följer respektive axel. Inställningen bevaras per figurflik och vid duplicering.
- Flera namngivna figurer kan hanteras som flikar i samma session. Varje flik behåller sin egen analys- och layoutkonfiguration, kan dupliceras, tas bort och döpas om genom dubbelklick; PNG-filnamnet utgår från fliknamnet. Om den sista figuren tas bort skapas en ny standardfigur.
- En layoutmall kan laddas ned som JSON och importeras till den aktiva figuren. Den innehåller generell formatering, etikettinställningarna för den valda gruppen, bilder och textrutor inklusive deras text, men inte dataset, rubriktext, axeltexter, axelgränser eller gruppspecifika inställningar. Vid import används etikettinställningarna för alla grupper och den befintliga layouten ersätts. Mallar versionsmärks och valideras innan de tillämpas.
- Diagrammet visar inga informationsrutor vid hovring och kan inte zoomas med mus eller pekskärm.
- Dataset är tillfälliga och försvinner när användaren lämnar eller uppdaterar sidan.
- Kör `npm test` för de automatiserade datatesterna.
