# DataAnalyzer

DataAnalyzer är en webbaserad tjänst för dig som enkelt vill förstå och visa dina data — till exempel enkätresultat eller klick på en webbplats — utan att kunna statistik eller skriva kod.

Importera eller klistra in en tabell, gör en enkel sammanställning, skapa en tydlig figur och exportera den till exempelvis en presentation. Appen byggs med React, TypeScript och Plotly och bearbetar dataset lokalt i webbläsaren.

## Kom igång

Kräver Node.js och npm.

```bash
npm install
npm run dev
```

Bygg och kontrollera produktionsversionen:

```bash
npm run build
npm run preview
```

## Publicera på GitHub Pages

Arbetsflödet i `.github/workflows/deploy.yml` bygger och publicerar appen när kod skickas till grenen `main`. I repositoryts **Settings → Pages** väljer du **GitHub Actions** som publiceringskälla.

## Dokumentation

- [Appöversikt och struktur](docs/APP_OVERVIEW.md)
- [Fortsatt utveckling](docs/ROADMAP.md)

## Integritet

Filer som användaren importerar är avsedda att läsas och bearbetas lokalt i webbläsaren. Appen har ingen backend eller beständig lagring i den första versionen. Kontrollera alltid detta antagande om funktioner för delning, konton eller serverbaserad analys läggs till.
