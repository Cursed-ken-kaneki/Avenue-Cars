# Avenue Cars — automüügikuulutuste koondportaal

**Avenue Cars** on diplomitööks loodud RU/ET veebirakendus viie avaliku autokuulutuste allikaga. Kasutaja saab autosid otsida, võrrelda ja salvestada, vaadata varustuse tõendusastet ning jälgida täheldatud hinnamuutusi. Õpperežiimis saab kinnitada **simuleeritud makse**: süsteem peidab kuulutuse oma kataloogist ja loob projekti kausta tekstikviitungi. Raha ei liigu; algne kuulutus jääb müüja saidile.

> **Kiire kontroll Windowsis:** paigalda Node.js 22.13+; paki ZIP lahti ja käivita `ЗАПУСТИТЬ-ДЛЯ-ПРОВЕРКИ.cmd`. Esimesel käivitusel on `npm ci` jaoks vaja internetti. Brauseris avaneb [http://localhost:3000](http://localhost:3000). Täpne juhend RU/ET: [START-HERE.md](START-HERE.md).

## Tehnoloogiapinu

| Kiht | Lahendus |
| --- | --- |
| Kasutajaliides | HTML5, CSS3, JavaScript ES modules, RU/ET, hele/tume teema |
| Server | Node.js 22.13+, Express 5 |
| Andmed | SQLite vaikimisi; valikuline MySQL (`MYSQL_URL`); avalike kuulutuste JSON-vahemälu |
| Allikad | SS.com, NP Autod, Autoportaal, Autoplius, Autoke |
| Kirjelduste tõlge | Salvestatud RU/ET tõlked ning valikuline LibreTranslate |
| Maksete katsetus | Õpperežiimi tekstikviitung; Stripe Checkout on eraldi ja vaikimisi välja lülitatud |
| Kontroll | `node --test` ja juhendi käsitsi kasutajateekond |

## Süsteeminõuded ja käivitamine

1. Paigalda [Node.js](https://nodejs.org/) versioon 22.13 või uuem. Kontrolli `node -v` ja `npm -v`.
2. Klooni hoidla või paki ZIP lahti. Windowsis käivita `ЗАПУСТИТЬ-ДЛЯ-ПРОВЕРКИ.cmd`; mujal käivita `npm ci` ja `npm run demo`.
3. Hoia terminal avatuna ning ava `http://localhost:3000`. Peatamiseks vajuta Ctrl+C.

**Tavaline režiim:** `npm ci` ja `npm start`. Server kontrollib allikate vahemälu ligikaudu iga 30 minuti järel ning kataloogi iga minuti järel. Väliste saitide vead jätavad viimase salvestatud vahemälu alles. Internet on vajalik uute kuulutuste, väliste fotode ja pakettide paigalduse jaoks.

**Õpperežiim (`DEMO_MODE=1`)** kasutab komplektis olevaid 165 salvestatud päris kuulutust, ei tee serverist päringuid välistele automüügiportaalidele ning kasutab kohalikku SQLite'i. Kuulutuste kuupäevad võivad olla vananenud. Varem salvestatud tõlked on saadaval; tundmatu teksti korral kuvatakse algne kirjeldus. MySQLi, Dockerit, Stripe'i ega administraatorikontot pole vaja.

## Kasutajarollid

| Roll | Õigused |
| --- | --- |
| Külaline | Kataloog, auto üksikasjad, filtrid, võrdlus ja kohalikud lemmikud |
| Registreeritud kasutaja | Kontoga seotud lemmikud, ajalugu, salvestatud otsingud ja õpperežiimis testmakse |
| Haldaja | `ADMIN_KEY` kaudu kataloogi käsitsi värskendamine; avalikku vaikimisi parooli pole |

## Funktsioonid ja kontroll õpetajale

1. **Kataloog:** mark, mudel, keretüüp, hind, läbisõit, aasta, kütus, käigukast, varustus ja lemmikud. Igal kuulutusel on algallika link.
2. **Auto detailvaade:** galerii, avaldatud andmed, varustuse tõendusaste, kirjelduse automaatne tõlge, laenukalkulaator, turuhinnang ja alates esimesest vaatlusest salvestatud hinnaajalugu.
3. **Konto:** registreerimine, sisselogimine, lemmikud, kuni nelja auto võrdlus, vaatamiste ajalugu ja salvestatud otsingud. Vaikimisi salvestab SQLite andmed faili `data/avenue.sqlite`.
4. **Õppemakse:** loo testkonto, ava hinnaga auto ja vajuta „Kinnita testmakse”. Ainult Avenue Carsi kataloogist peidetud auto ja tekstikviitung `data/demo-payments/<kuulutuse-id>.txt` säilivad pärast taaskäivitamist. Teine kinnitus samale autole tagastab 409. See ei ole päris makse ega edasta raha müüjale. Uue katse jaoks paki ZIP uude kausta.
5. **Keeled ja kujundus:** vene/eesti keele lüliti, hele/tume teema, mobiilivaade.

## Tarkvaranõuded ja jälgitavus

[REQUIREMENTS_ISO_29148.md](REQUIREMENTS_ISO_29148.md) kirjeldab eesmärki, piire, huvirühmi, funktsionaalseid ja kvaliteedinõudeid, vastuvõtukriteeriume ning jälgitavust koodi ja testideni. Struktuur järgib **ISO/IEC/IEEE 29148:2018 põhimõtteid** ning [kino_stop README](https://github.com/rewazi/kino_stop) õppematerjali ülesehitust. See ei ole ametlik standardivastavuse sertifikaat ega väide mõõtmata testikatte kohta.

| Nõue | Rakendus | Kontroll |
| --- | --- | --- |
| FR-01: avalike kuulutuste import | `src/routes/aggregator.js`, `src/providers/` | `test/aggregator.test.js`, allikate testid |
| FR-05: konto ja püsivad kasutajaandmed | `src/routes/accounts.js`, `src/routes/profile-db.js` | `test/accounts.test.js`, `test/profile-page.test.js` |
| FR-09: testmakse ja kviitung | `src/routes/demo-checkout.js` | `test/demo-checkout.test.js` |
| FR-10: müüdud auto peitmine | `src/routes/aggregator.js` | `test/demo-checkout.test.js` |
| NFR-03: korratav õpetaja käivitus | `scripts/demo-launch.js`, Windows `.cmd` | `npm run demo`, käsitsi kontroll Windowsis |

## Testimine

```bash
npm test
```

Testid kontrollivad importi, normaliseerimist, varustust, tõlget, kontot, hinnalugu, Stripe webhook'i testmudelit ja õppemakse kviitungit, peitmist ning säilimist pärast taaskäivitamist. Testide arv on näha käsu lõpus; brauseri visuaalkontroll Windowsis tuleb teha eraldi. Päris Stripe makset, MySQL serverit ja väliste saitide tulevast saadavust ei kinnita kohalikud testid.

GitHub Actions käivitab `npm ci` ja `npm test` Ubuntu ning Windowsi keskkonnas iga PR-i puhul. Tulemused on nähtavad hoidla **Actions** vaates; rohelise käivituse olemasolu tuleb kontrollida enne kaitsmist.

## Seadistamine ja piirangud

Näidis [`.env.example`](.env.example) sisaldab valikulisi muutujaid. `.env`, `data/avenue.sqlite*` ja `data/demo-payments/` on Gitist välja jäetud. Näidiskonto ega salajast administraatoriparooli pole. MySQLi puhul loo kasutaja ja baas, määra `MYSQL_URL` ning kasuta vana SQLite andmete teisaldamiseks `npm run db:migrate:mysql`. Õpperežiim valib alati SQLite'i. JSON-vahemälud hoiavad viimati nähtud kuulutusi ja hinnavaatlust, neid ei tule versiooniuuendusel kustutada.

Stripe'i eraldi aruandemoodul nõuab `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `PUBLIC_ORIGIN` ja selgesõnalist `REPORT_STANDALONE=1`. Vaikimisi on see välja lülitatud, sest lepinguline VIN-ajaloo pakkuja pole ühendatud. Auto tegelik ost müüjalt vajab kinnitatud müüjaid, Stripe Connecti, tehingureegleid ja tagasimaksete käsitlust. Õppemakse neid ei asenda.

## Failistruktuur

```text
public/                HTML, CSS, JS ja staatilised varad
src/providers/         päris kuulutuste import ja rikastamine
src/routes/            Express API, kontod, maksed, kataloog
data/*-cache.json      salvestatud kuulutused ja hinnaajalugu
data/avenue.sqlite     kohalikud kontod ja testmüügid (Gitist väljas)
data/demo-payments/    õppemakse tekstikviitungid (Gitist väljas)
scripts/               käivitus ja kataloogi hooldus
test/                  automaattestid
```

## Кратко по-русски

Для защиты установите Node.js 22.13+, распакуйте архив и запустите `ЗАПУСТИТЬ-ДЛЯ-ПРОВЕРКИ.cmd`. Подробный порядок проверки есть в [START-HERE.md](START-HERE.md). Тестовая «оплата» создаёт текстовый чек и скрывает объявление **только в Avenue Cars**; реальных денег и подтверждённой покупки машины нет.
