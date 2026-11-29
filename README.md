# Adél lány karakterei · Karaktertár

A Beacon Falls-i multifandom RP lány karaktereinek tára, konzolos „choose your character” kiadásban:
Embervilág, Varázsvilág, Könyvtár, Foglalt FC-k, Csere-tőzsde, Tárak (csillagjegyek) és születésnap-naptár.
Billentyűzettel, egérrel, telefonon és Xbox/PlayStation kontrollerrel is irányítható.

## Bekapcsolás (egyszer kell)

1. A repó oldalán: **Settings → Pages**.
2. **Source: Deploy from a branch**, **Branch: `main`**, mappa: **`/ (root)`**, majd **Save**.
3. Pár perc múlva itt lesz az oldal: `https://szechenyiadel-dotcom.github.io/adel_lanykarakterei/`
   Ezt a linket teheted ki a Wixre (gombként vagy menüpontként).

## Szerkesztés (csak neked)

- Az oldalon a **lakat** gombbal lépsz be a jelszavaddal. Ekkor megjelenik a **Tervező** és a **Szerkesztő** menüpont,
  az adatlapokon pedig a **Szerkesztés** gomb.
- Amit módosítasz, előbb a böngésződben lévő vázlatba kerül. A **Szerkesztő → Feltöltés a GitHubra** gomb teszi fel mindenkinek.
- A feltöltéshez egyszer kell egy GitHub-kulcs (fine-grained token). A pontos lépéseket a Szerkesztő **GitHub-kapcsolat** fülén találod.
  A kulcs csak a te böngésződben van, a repóba nem kerül bele. Nélküle senki nem tud írni a repóba.
- A Tervező adatai (ki kihez megy, kinek nincs még karakterlapja, privát jegyzetek) titkosítva vannak a fájlban:
  a repó nyilvános, de ezeket csak a jelszóval lehet elolvasni. A jelszót a Szerkesztő **Jelszó és mentések** fülén cserélheted.

## Fájlok

| Fájl | Mi van benne |
|---|---|
| `index.html` | az oldal váza |
| `assets/app.css` | a kinézet |
| `assets/app.js` | a lap motorja (világok, adatlap, READY, kereső, sorsoló, kontroller) |
| `assets/szerkeszto.js` | a szerkesztő, a titkosítás és a GitHubra mentés |
| `assets/zene-choose-your-character.mp3` | háttérzene (a jobb felső hangjegy gombbal kapcsolható) |
| `data/karakterek.js` | az összes adat: lányok, foglalt FC-k, könyvek, és a titkosított tervező |

Az `archiv/v84-wix.html` a régi, Wixre szánt V84-es oldal változatlanul, biztonsági másolatként.

A `data/karakterek.js` kézzel is szerkeszthető a GitHubon, de egyszerűbb az oldal saját szerkesztőjével.
