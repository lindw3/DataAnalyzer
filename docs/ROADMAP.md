# Fortsatt utveckling

Målgruppen är personer som vill visa resultat från exempelvis enkäter eller webbplatsdata utan avancerad statistikkunskap. Prioritera tydligt språk, vägledning och presentationsklara figurer. Appen ska fokusera på vanliga sammanställningar och inte växa till ett verktyg för komplex statistisk modellering.

Den här listan beskriver produktarbete efter och utöver den första körbara prototypen. Markera punkter som klara när de har implementerats och verifierats.

## Grundflöde

- [x] Startsida med tydlig introduktion och väg in i verktyget.
- [x] Importera CSV och XLSX samt visa en förhandsvisning av tabellen.
- [x] Mata in eller klistra in en tabell manuellt.
- [x] Visa antal rader, kolumner och saknade värden.
- [x] Ändra kolumntyp mellan text, kategori, tal och datum.
- [x] Gruppera data och beräkna antal, summa, medelvärde och median.
- [ ] Filtrera rader och hantera saknade eller ogiltiga värden begripligt.

## Diagram och export

- [x] Stapel-, histogram-, box-, punkt- och linjediagram.
- [x] Användarvänlig koppling av kolumner till diagrammets axlar och grupper.
- [x] Anpassa färger, typsnitt, rubrik, underrubrik, bildtext, värdeetiketter och axeltexter.
- [x] Lägg till en logotyp eller annan bild i diagrammets layout.
- [x] Exportera diagram som PNG och sammanställd data som CSV.
- [ ] Säkerställ att exporten motsvarar diagrammets förhandsvisning.

## Tillgänglighet och kvalitet

- [ ] Testa arbetsflödet med användare utan statistisk bakgrund.
- [ ] Säkerställ tangentbordsstöd, tydlig fokusmarkering och tillräcklig kontrast.
- [ ] Lägg till automatiserade tester för import, aggregering och export.
- [ ] Testa felaktiga filer, tomma dataset, saknade värden och stora dataset.
- [x] Verifiera responsiv layout för mobil och mindre skärmar.

## Publicering och förvaltning

- [x] Konfigurera Vite för GitHub Pages projektadress.
- [x] Lägg till GitHub Actions för byggning och publicering från vald gren.
- [x] Dokumentera hur publicering aktiveras i repositoryts GitHub Pages-inställningar.
- [ ] Utvärdera webbläsarbaserad SAV/SPSS-import och dess begränsningar.
- [ ] Fastställ och dokumentera eventuella gränser för filstorlek och antal rader.

## Senare, utanför första versionen

- Sparade projekt, konton och delning (utanför nuvarande integritetsmodell).
- Serverbaserad analys eller lagring (endast om ett tydligt behov uppstår).
- Fler indataformat och rapportexport.
- SVG-export av diagram.
