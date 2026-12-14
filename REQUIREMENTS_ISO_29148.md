# Tarkvara nõuete spetsifikatsioon (SRS) — Avenue Cars

**Versioon:** 3.0 · **Staatus:** diplomitöö rakenduse kontrollitav nõuete alus. Dokument on koostatud ISO/IEC/IEEE 29148:2018 põhimõtete järgi; see ei ole ametlik standardi sertifikaat.

## 1. Sissejuhatus

### 1.1 Eesmärk ja sihtrühm

Dokument annab arendajale, testijale ja hindajale üheselt kontrollitavad Avenue Carsi nõuded ning seob need lähtekoodi ja kontrollmeetoditega.

### 1.2 Käsitlusala

Avenue Cars on viie avaliku autokuulutuste allika koondportaal. See ei ole autode omanik ega müüja. Kasutaja saab sirvida, filtreerida, võrrelda ja salvestada kuulutusi. Õpperežiim võimaldab simuleeritud ostukinnitust koos kohaliku tekstikviitungiga. Päris makse, müüjaga sõlmitud leping, VIN-ajaloo API ja ametlik auto tehnilise seisukorra kinnitus jäävad selle versiooni ulatusest välja.

### 1.3 Mõisted

| Mõiste | Tähendus |
| --- | --- |
| SRS | Tarkvara nõuete spetsifikatsioon |
| FR / NFR | Funktsionaalne / kvaliteedinõue |
| Õppemakse | Raha liikumiseta kasutajateekonna simulatsioon |
| Kviitung | Kohalik `.txt`-fail, mis kirjeldab õppemakse toimingut |
| Vaatlus | Kuulutuse hinna ja aja salvestamine allika uuendamisel |
| Kinnitatud varustus | Kuulutuse konkreetsest väljast leitud auto varustuse tõend; tehase üldinfo on eraldi |

### 1.4 Viited

- [ISO/IEC/IEEE 29148:2018 — standardi kirjeldus](https://www.iso.org/standard/72089.html).
- [kino_stop — dokumentatsiooni ülesehituse näide](https://github.com/rewazi/kino_stop). Selle projekti koodi ega kinoteemalisi nõudeid ei ole kopeeritud.
- [README.md](README.md) ja [START-HERE.md](START-HERE.md).

## 2. Süsteemi üldkirjeldus

### 2.1 Arhitektuur ja piirid

Brauseri HTML/CSS/JavaScript liides kasutab Express REST API-t. Server normaliseerib ja vahemällu salvestab viie allika avalikke kuulutusi. SQLite hoiab kontosid, profiiliseisundit ja õppemakseid; `MYSQL_URL` korral saab kontosid ja profiili hoida MySQLis, kuid õpperežiim kasutab SQLite'i. Tekstikviitungid salvestatakse serveri failisüsteemis ning neid ei serveerita avaliku staatilise kataloogina. Avalike saitide fotod laaditakse nende originaal-URL-idelt.

### 2.2 Kasutajad ja keskkond

Külaline sirvib kataloogi, registreeritud kasutaja salvestab kontoga seotud andmeid ja saab õpperežiimis testmakset kinnitada. Haldaja võib `ADMIN_KEY` olemasolul kataloogi käsitsi värskendada. Rakendus vajab Node.js 22.13+; esmakordne `npm ci` vajab internetti. Külalise jaoks ei looda vaikimisi administraatorikontot. RU/ET valik ja hele/tume teema on liideses.

### 2.3 Eeldused ja välised sõltuvused

Allikate HTML, kättesaadavus, piltide URL-id ja välised tõlketeenused võivad muutuda. Salvestatud vahemälu sisaldab päris, ent potentsiaalselt vananenud kuulutusi. Hinnaajalugu algab esimesest vaatlusest; varasemaid muutusi ei saa taastada. Turu hind on piiratud kataloogivalimi hinnang. Tehase varustus ei kinnita üksiku auto olemasolevaid lisasid.

## 3. Nõuete sõnastamise põhimõtted

Igal allpool oleval nõudel on püsiv ID, üks kontrollitav käitumine ja konkreetne vastuvõtukriteerium. „Süsteem peab...” väljendab nõuet. Kontrollmeetodiks võib olla automaattest või kirjeldatud käsitsi kontroll; automaattestide arvu ei esitata koodikatte protsendina.

## 4. Funktsionaalsed nõuded

| ID | Nõue („Süsteem peab...”) | Vastuvõtukriteerium |
| --- | --- | --- |
| FR-01 | importima viie allika avalikud kuulutused ühtsesse mudelisse | API `/api/listings` tagastab kehtiva ID, originaal-URL-i ja allika; sobimatu URL lükatakse tagasi |
| FR-02 | säilitama viimase eduka allikasalvestuse, kui väline sait ei vasta | varem salvestatud kataloog jääb API-sse ja allikas märgitakse aegunuks |
| FR-03 | filtreerima autosid valitud margi, mudeli, hinna, aasta, läbisõidu, kütuse, käigukasti, kere ja kinnitatud varustuse alusel | sobimatud autod ei jää nähtavale; teadmata varustust ei näidata kinnitatuna |
| FR-04 | kuvama auto detailid ja eristama üksiku auto ning tehase varustuse tõendusallikat | detaili API ja liides näitavad teadmata väärtuse puhul „Не указано” / vastavat tõlget |
| FR-05 | registreerima kasutaja, kontrollima parooli ning hoidma profiiliseisundi kontos | sama e-post saab 409, vale parool 401; lemmik jääb alles pärast uuesti sisselogimist |
| FR-06 | piirama võrdluse nelja autoga | viienda lisamisel kuvatakse piirangu teade |
| FR-07 | kasutama automaatselt saadaolevat RU/ET kirjelduse tõlget | talletatud tõlge ilmub valitud keeles; selle puudumisel säilib algtekst |
| FR-08 | kuvama turu võrdlushinnangu vaid piisava võrreldavate autode valimi korral ning hoidma täheldatud hinnaajalugu | alla kahe sobiva auto korral hinnangut ei esitata; muutus lisab uue hinna ja kuupäeva |
| FR-09 | looma sisseloginud kasutaja õppemakse kinnitamisel tekstikviitungi | `.txt` sisaldab auto ID, nime, hinda, algallikat, kasutajat, UTC aega ja märget raha mitteliikumise kohta |
| FR-10 | peitma kinnitatud õppemakse auto Avenue Carsi loendist ja detailist | loend ei sisalda ID-d, detail tagastab 404 ning korduskinnitus 409 ka pärast taaskäivitamist |
| FR-11 | lubama õppemakse API kasutamist ainult õpperežiimis ja sisseloginult | tavalises režiimis marsruut puudub; anonüümne päring saab 401 |
| FR-12 | pakkuma venekeelset ja eestikeelset kasutajaliidest koos teema lülitiga | käsitsi kontroll: navigeerimine, filtrid ja testmakse teade valitud keeles |
| FR-13 | võimaldama kasutajal lemmikuid, ajalugu ja otsinguid talletada | salvestatud andmed taastuvad pärast uuesti sisselogimist |
| FR-14 | käivitama avaliku allikakontrolli tavarežiimis perioodiliselt | võrguga töötavas keskkonnas uuendatakse aegunud vahemälu taustal; õpperežiim teeb serveris ainult kohalikke päringuid |

## 5. Kvaliteedi- ja piirangunõuded

| ID | Nõue | Kontroll |
| --- | --- | --- |
| NFR-01 | Süsteem peab hoidma paroolidest ainult soolatud scrypt räsi ning panema seansiküpsisele `HttpOnly` ja `SameSite` atribuudid | `test/accounts.test.js` |
| NFR-02 | Süsteem peab keelama sama õppemakse korduskinnituse ja vältima mitut kviitungit | `test/demo-checkout.test.js`; ID on SQLite primaarvõti |
| NFR-03 | Süsteem peab käivituma õpetaja arvutis ilma MySQLi, Dockerita ja Stripe'i võtmeteta | Windows `.cmd` käsitsi; mujal `npm ci` + `npm run demo` |
| NFR-04 | Süsteem peab jätma kontod, keskkonnasaladused ja õppemakse kviitungid versioonihaldusest välja | `.gitignore` ja väljastus-ZIP-i kontroll |
| NFR-05 | Süsteem peab vältima väidet, et simulatsioon on tegelik rahaline tehing | liidese kinnitus ning `.txt` märgivad simulatsiooni ja raha mitteliikumist |
| NFR-06 | Süsteem peab esitama välise info puudumise ja piiratud turuvalimi selgelt | liides, `test/market-tools.test.js` või asjakohane olemasolev test; käsitsi kontroll |

## 6. Jälgitavus ja verifitseerimine

| Nõue | Koodikomponent | Tõend / meetod |
| --- | --- | --- |
| FR-01, FR-02, FR-14 | `src/routes/aggregator.js`, `src/providers/catalog-cache.js` | `test/aggregator.test.js`, `test/baltic-catalogs.test.js`, `test/ss-public.test.js` |
| FR-03, FR-04 | `public/js/listings.js`, `src/providers/listing-equipment.js` | `test/catalog-controls.test.js`, `test/equipment-evidence.test.js` |
| FR-05, FR-13, NFR-01 | `src/routes/accounts.js`, `src/routes/profile-db.js` | `test/accounts.test.js`, `test/profile-page.test.js` |
| FR-06 | `public/js/market-tools.js` | `test/market-tools.test.js` või `test/selection-pages.test.js`, käsitsi |
| FR-07 | `src/providers/translation.js`, `public/js/seller-description.js` | `test/seller-description.test.js` |
| FR-08 | `public/js/market-tools.js`, `src/providers/catalog-cache.js` | `test/market-tools.test.js`, `test/price-history.test.js` |
| FR-09, FR-10, FR-11, NFR-02, NFR-05 | `src/routes/demo-checkout.js`, `src/routes/aggregator.js`, `public/js/listings.js` | `test/demo-checkout.test.js`; liidese käsitsi kontroll |
| FR-12 | `public/js/i18n.js`, `public/js/et-extra.js`, `public/js/theme.js` | `test/catalog-controls.test.js`; käsitsi RU/ET ja teema kontroll |
| NFR-03 | `scripts/demo-launch.js`, `ЗАПУСТИТЬ-ДЛЯ-ПРОВЕРКИ.cmd` | `npm run demo`; Windowsi käsitsi kontroll veel vajalik |
| NFR-04 | `.gitignore`, ZIP-pakend | kontrollida, et salajasi faile pole hoidlas ega ZIP-is |
| NFR-06 | `public/js/market-tools.js`, `public/js/listings.js` | `test/market-tools.test.js`; käsitsi vaade |

Tabelis nimetatud testifailid on projektis olemas; jooksva testi tulemuse saab käsuga `npm test`. Väline allikavõrk, brauseripildid, tegelik MySQL server ja Stripe'i rahalised toimingud ei kuulu praeguse kohaliku testi tõendite hulka.

## 7. Vastuvõtt ja avatud tööd

Õppemakse läbimisel peab hindaja suutma avada ühe hinnaga auto, vajutada kinnitust, lugeda kviitungit, näha auto kadumist, taaskäivitada serveri ning näha sama tulemust. Ebaõnnestunud või korduv kinnitamine ei tohi tekitada teist kviitungit. Tegeliku autotehingu jaoks tuleb tulevikus kinnitada müüja õigus, ühendada väljamaksed ja lahendada tühistamise ning tagastamise reeglid. VIN-ajaloo väiteid ei lisata enne andmepakkuja lepingut.
