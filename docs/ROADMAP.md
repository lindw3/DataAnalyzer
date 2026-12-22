# Fortsatt utveckling

Målgruppen är personer som vill visa resultat från exempelvis enkäter eller webbplatsdata utan avancerad statistikkunskap. Prioritera tydligt språk, vägledning och presentationsklara figurer. Appen ska fokusera på vanliga sammanställningar och inte växa till ett verktyg för komplex statistisk modellering.

Den här listan beskriver produktarbete efter och utöver den första körbara prototypen. Markera punkter som klara när de har implementerats och verifierats.

## Grundflöde

- [x] Startsida med tydlig introduktion och väg in i verktyget.
- [x] Importera CSV och XLSX samt visa en förhandsvisning av tabellen.
- [x] Mata in eller klistra in data i ett cellrutnät.
- [x] Visa antal rader, kolumner och saknade värden.
- [x] Ändra kolumntyp mellan text, kategori, tal och datum.
- [x] Gruppera data och beräkna antal, summa, medelvärde och median.
- [x] Filtrera rader med sökbara värdelistor per kolumn; filtren påverkar analys, diagram och export.
- [x] Skapa, byt namn på och duplicera flera diagramflikar med separata konfigurationer.

## Diagram och export

- [x] Stapel-, histogram-, box-, punkt- och linjediagram.
- [x] Användarvänlig koppling av kolumner till diagrammets axlar och grupper.
- [x] Anpassa färger, typsnitt, rubrik, underrubrik, värdeetiketter och axeltexter.
- [x] Välj en diagramgrupp genom att klicka i figuren och ändra gruppens utseende.
- [x] Anpassa grupper i en ruta vid diagrammet och formatera värdeetiketter som tal eller procent.
- [x] Lägg till en logotyp eller annan bild i diagrammets layout.
- [x] Lägg till och placera bilder och textrutor samt ändra figurens bakgrundsfärg.
- [x] Flytta och storleksändra bilder i figuren, beskära dem och redigera textrutor direkt.
- [x] Placera värdeetiketter automatiskt och visa alla även när det är trångt.
- [x] Exportera diagram som PNG och sammanställd data som Excel-arbetsbok.
- [x] Bygga PNG-filnamnet från det aktiva diagramfliknamnet.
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
