<div align="center">

<img src="docs/readme-header.svg" alt="Raptor 3 // Interaktivní 3D telemetrie, neoficiální fanouškovský projekt" width="100%">

<br>

<kbd> <a href="https://lotshaus.github.io/raptor-3-3d-interactive/"><b>SPUSTIT ŽIVÉ DEMO</b></a> </kbd>
<kbd> <a href="#ověřené-technické-specifikace-raptor-3-2026">SPECIFIKACE</a> </kbd>
<kbd> <a href="#online-průzkum-kde-všude-se-čerpaly-informace">ZDROJE</a> </kbd>
<kbd> <a href="#telemetrie-vývoje">TELEMETRIE</a> </kbd>

<br><br>

<table>
<tr>
<td align="center"><b>250 tf</b><br><sub>tah na hladině moře</sub></td>
<td align="center"><b>350 bar</b><br><sub>tlak v komoře, test 2023</sub></td>
<td align="center"><b>350 s</b><br><sub>měrný impuls</sub></td>
<td align="center"><b>1 525 kg</b><br><sub>hmotnost motoru</sub></td>
<td align="center"><b>CH₄ / LOX</b><br><sub>palivo a okysličovadlo</sub></td>
</tr>
</table>

<img src="docs/preview.png" alt="Náhled aplikace s modelem motoru a telemetrií" width="100%">

</div>

Raptor 3 vypadá skoro podezřele jednoduše. Kde měl první Raptor džungli trubek, zbylo hladké kovové tělo a většina zajímavého se odehrává uvnitř. Tahle aplikace ho rozebere na díly, prosvítí rentgenem a nechá zažehnout přímo v prohlížeči.

Celý motor kreslí kód v Three.js, žádné stažené modely ani textury.

## Co aplikace umí

| Funkce | Popis |
| :--- | :--- |
| **Devět částí motoru** | Klikni na díl, kamera k němu přiletí a zbytek motoru zprůhlední. Vedle se dočteš, k čemu slouží a co se v něm děje. |
| **Tři režimy zobrazení** | Kov, rentgen s proudícím metanem a kyslíkem a teplotní mapa. Od kapalného kyslíku při −180 °C je to k plameni s 3 300 °C jen pár desítek centimetrů. |
| **Posuvník tahu 20–100 %** | Uber nebo přidej a sleduj, co to udělá s tlakem, průtokem, plamenem a Machovými diamanty. |
| **Testovací zážeh** | Odpočet od T−10, roztočení turbočerpadel, zážeh. Grafy běží živě a zvuk stojí za sluchátka. |
| **Pohled z rampy (1:1)** | Postav se vedle motoru. Kamera klesne do výšky očí, 1,65 m nad beton, a figura vysoká 1,75 m ukáže, jak velký Raptor doopravdy je. |
| **Raptor 3 na Starshipu** | Jak si motor vedl při letech v roce 2026. |

<img src="docs/ramp.png" alt="Pohled z rampy: figura vysoká 1,75 m vedle motoru vysokého 3,10 m" width="100%">

## Ovládání

| Akce | Myš a dotyk | Klávesnice |
| :--- | :--- | :--- |
| Otočit motor | Tažení | – |
| Přiblížit | Kolečko nebo gesto dvěma prsty | – |
| Vybrat díl | Klik na model nebo na seznam | <kbd>Tab</kbd> a <kbd>Enter</kbd> |
| Zpět na celý motor | Tlačítko v panelu | <kbd>Esc</kbd> |
| Změnit tah | Posuvník | <kbd>←</kbd> <kbd>→</kbd> |

## Spuštění na počítači

```bash
npm install && npm run dev
```

Testy spustí `npm test`, produkční sestavení `npm run build`.

## Co je přesné a co zjednodušené

Tah, hmotnost a měrný impuls vycházejí ze zveřejněných čísel. Průtok SpaceX neuvádí, ale z tahu a měrného impulsu se dá snadno dopočítat: vychází zhruba 714 kg pohonných látek za sekundu. Poměry v předspalovačích a sekundy při startu motoru veřejné nejsou, takže tam aplikace pracuje s rozumným odhadem a u hodnot to přizná.

## Ověřené technické specifikace Raptor 3 (2026)

| Parametr | Hodnota | Odkud to víme |
| :--- | :--- | :--- |
| Tah na hladině moře | 250 tf (2 452 kN) | SpaceX, květen 2026, přes Wikipedii a SatNews |
| Tah verze RVac ve vakuu | 275 tf (2 697 kN) | SpaceX, květen 2026, přes Wikipedii a SatNews |
| Starší údaj o tahu | 280 tf | SpaceX ho ukázalo v srpnu 2024. Letová verze má podle novějších údajů 250 tf. |
| Tlak v komoře | 350 bar | Rekord z testu v květnu 2023, pochlubil se jím Elon Musk. Za letu to bude nejspíš o něco méně, simulátor BYT počítá s 330 bar. |
| Měrný impuls | 350 s | SpaceX, srpen 2024. Simulátor BYT ho bere jako hodnotu ve vakuu a u hladiny moře počítá s 330 s. |
| Měrný impuls RVac | asi 380 s | Uvádí Wikipedie, Musk o něm v roce 2024 mluvil jako o cíli |
| Hmotnost motoru | 1 525 kg | SpaceX. Raptor 2 vážil 1 630 kg. |
| Úspora na úrovni rakety | asi 1 t na motor | SatNews a Wikipedie |
| Tepelná ochrana | Bez samostatných krytů motorů | SatNews a Wikipedie. Senzory i řídicí jednotky se schovaly dovnitř motoru. |
| Směšovací poměr O/F | asi 3,6 : 1 | Obecná hodnota pro Raptory |

### Starship v roce 2026

| Let | Datum (UTC) | Výsledek |
| :--- | :---: | :--- |
| 12 | 22. 5. 2026 | První let generace V3 a motorů Raptor 3. Loď ztratila jeden motor RVac, přesto dosedla v Indickém oceánu. Booster nedokončil návratový manévr a byl zničen. |
| 13 | 24. 7. 2026 | Loď dosedla na hladinu neporušená. Booster dopadl do moře vysokou rychlostí. |
| 14 | 28. 9. 2026 | První let na oběžnou dráhu a první vypuštění nákladu. Jeden motor lodi se vypnul předčasně. |
| 15 | 13. 11. 2026 | Věž poprvé zachytila loď po návratu z oběžné dráhy. Booster byl ztracen. |
| 16 | 21. 12. 2026 | Věž poprvé zachytila oba stupně při jedné misi. |

#### Co přijde v roce 2027

Po prosincovém dvojitém zachycení se pozornost přesouvá na Floridu. Booster 24 už má za sebou první zkušební tankování na historické rampě LC-39A. Teď se vrací do haly pro motory a od poloviny do konce ledna má na rampě poprvé zažehnout všech 33 Raptorů 3 najednou. Pak přijde na řadu první floridský start, zatím označovaný jako Flight 17, nejdřív koncem ledna nebo v únoru.

Musk by chtěl v první polovině roku 2027 létat zhruba jednou týdně a ke konci roku dvakrát týdně i častěji. Je to cíl, ne letový řád, ale po letošním roce už nezní úplně bláznivě.

## Online průzkum: Kde všude se čerpaly informace

Čísla jsou z konce prosince 2026. Kde se zdroje rozcházejí, dostal přednost ten novější.

<details open>
<summary><b>Všechny dotazy a zdroje</b></summary>

| # | Nástroj | Dotaz / název zdroje | URL | Co se z něj ověřilo |
| ---: | :--- | :--- | :--- | :--- |
| 1 | WebSearch | SpaceX Raptor 3 specifications thrust 280 tf chamber pressure 350 bar mass 1525 kg specific impulse mass flow | – | Údaje z roku 2024: 280 tf, 350 s, 1 525 kg |
| 2 | WebSearch | Raptor 3 sea level engine 250 tf thrust RVac 275 tf SpaceX official Starship V3 engine mass savings per engine heat shield | – | 250 tf a 275 tf jako novější údaje |
| 3 | WebSearch | Starship Flight 12 Raptor 3 first flight May 2026 result | – | Datum a průběh letu 12 |
| 4 | WebSearch | Starship latest flight December 2026 Raptor 3 Flight 13 Flight 14 Flight 15 outcome | – | Lety 13, 14 a 16 |
| 5 | WebSearch | Raptor 3 specific impulse 350 s sea level 380 s vacuum RVac chamber pressure 350 bar 2026 | – | Rozpory u Isp, 350 bar jako výsledek testu |
| 6 | WebSearch | Starship Flight 15 November 2026 ship catch orbits result Raptor | – | Zachycení lodi a ztráta boosteru při letu 15 |
| 7 | WebSearch | Claude Code 5-hour limit doubled promotion until January 4 2027 | – | Platnost 2× limitu (jen pro telemetrii vývoje) |
| 8 | WebFetch | Wikipedia: SpaceX Raptor | https://en.wikipedia.org/wiki/SpaceX_Raptor | 250 / 275 tf, hmotnosti, údaje Raptoru 2, první let v květnu 2026, O/F 3,6 |
| 9 | WebFetch | Wikipedia: List of Starship launches | https://en.wikipedia.org/wiki/List_of_Starship_launches | Data a výsledky letů 12 až 16 |
| 10 | WebFetch | Wikipedia: Starship flight test 12 | https://en.wikipedia.org/wiki/Starship_flight_test_12 | Čas startu, výpadky motorů, konec boosteru a lodi |
| 11 | WebFetch | SatNews: SpaceX Debuts Starship V3 | https://satnews.com/2026/05/14/spacex-debuts-starship-v3-redefining-heavy-lift-launch-capability/ | 250 / 275 tf, 1 525 kg, úspora asi 1 t na motor, konec krytů motorů |
| 12 | WebFetch | New Space Economy: Raptor 3 Engines | https://newspaceeconomy.ca/2026/04/16/spacex-raptor-3-engines-and-the-next-step-in-starship-propulsion.md | 350 bar při testu v květnu 2023, karta z roku 2024, odstranění tepelných štítů |
| 13 | WebFetch | SlashGear: Raptor 3 Engine | https://www.slashgear.com/1658725/space-x-raptor-3-engine-details-everything-we-know | 280 tf, 350 s, 1 525 kg, cíl Isp 380 s pro vakuovou verzi |
| 14 | WebFetch | BYT Engine Sims: How Raptor 3 Works | https://esim.byt.tools/raptor/how-it-works/ | Odhady 330 bar a 330 s, první let motoru na letu 12 |
| 15 | WebFetch | SpaceX: Starship | https://www.spacex.com/vehicles/starship/ | Stránka se nenačetla |
| 16 | WebFetch | SpaceX: Flight 13 | https://www.spacex.com/launches/starship-flight-13 | Stránka se nenačetla, datum letu 24. 7. 2026 je z náhledu ve vyhledávači |
| 17 | WebFetch | Quartz: How Starship went from SN8 | https://qz.com/how-starship-went-from-sn8s-explosion-to-catching-both-stages | Stránka se nenačetla |
| 18 | WebSearch (náhled) | AIAA: SpaceX achieves first Starship tower catch | https://aerospaceamerica.aiaa.org/spacex-achieves-first-starship-tower-catch/ | Zachycení lodi při letu 15 |
| 19 | WebSearch (náhled) | SpaceQ: Starship Flight 12 | https://spaceq.ca/starship-flight-12-validates-v3-reentry-systems-despite-early-booster-termination/ | Selhání boosteru při letu 12 |
| 20 | WebSearch (náhled) | Astronomy: Starship double catch | https://astronomy.com/whats-launching-this-week/vega-c-opens-launch-week-after-starship-double-catch | Zachycení obou stupňů při letu 16 |
| 21 | WebSearch | Booster 24 LC-39A static fire 33 Raptor 3 engines January 2027 Starship Flight 17 Florida | – | Plán statického zážehu a prvního startu z Floridy |
| 22 | WebSearch | Musk Starship launch cadence weekly first half 2027 multiple launches per week end of 2027 | – | Cíl týdenních startů |
| 23 | WebSearch (náhled) | Particle: Booster 24 na rampě LC-39A | https://particle.news/story/spacex-mounts-super-heavy-booster-24-on-lc-39a-and-completes-first-partial-tanking | Zkušební tankování, montáž motorů, zážeh v lednu |
| 24 | WebSearch (náhled) | Teslarati: Booster 24 | https://www.teslarati.com/spacex-starship-booster-24-florida-39a/ | Převoz boosteru na LC-39A |
| 25 | WebSearch (náhled) | New Space Economy: Weekly Flights in 2027 | https://newspaceeconomy.ca/2026/12/16/spacex-starship-weekly-flights-2027-florida-turnaround/ | Kadence startů v roce 2027 |
| 26 | Dokumentace | Anthropic: Pricing | https://platform.claude.com/docs/en/about-claude/pricing | Ceny tokenů pro telemetrii vývoje |

</details>

## Telemetrie vývoje

<!-- tm:snapshot -->
Snímek logů: T+65:18 (01:06 SEČ).
<!-- /tm -->

Kolik času, tokenů a peněz stojí postavit raketový motor v prohlížeči? Všechno se měřilo od první vteřiny.

<sub>Časy a tokeny jsou přímo z logů Claude Code, ceny podle veřejného ceníku Anthropic. Projekt vznikl v předplatném Pro, takže jde o přepočet, ne o účet. Procenta z 5hodinového limitu jsou přibližná a poslední odeslání na GitHub už v číslech není. Pracoval na tom Claude Opus 5.6 se středním úsilím (medium effort), zdroje četl levnější Claude Haiku 5.5.</sub>

### Tabulka 1: Časová osa a výkon agentů

<!-- tm:status -->
| Fáze / agent | Popis úkolu | Doba (s) | Doba (min) | Stav |
| :--- | :--- | ---: | ---: | :--- |
| Orchestrátor | Návrh rozhraní, řízení agentů, spojení, opravy, nasazení a závěrečný test | 1 144 | 19,1 | Hotovo |
| Agent 1 – Architektura a GitHub | Vite, React a Three.js, repozitář, automatické nasazení | 211 | 3,5 | Hotovo |
| Agent 2 – 3D a materiály | Model motoru, kovové materiály, proudění a plamen | 1 782 | 29,7 | Hotovo |
| Agent 3 – HUD a fyzika | Rozhraní, výpočty motoru, texty a panely | 1 536 | 25,6 | Hotovo |
| Agent 4 – QA | Test celé aplikace v prohlížeči bez okna | 536 | 8,9 | Hotovo |
| Rešerše | Čtení zdrojů o Raptoru 3 a letech Starshipu | 102 | 1,7 | Hotovo |
| Návrh vylepšení a zážeh | Výběr nápadů, testovací zážeh a zvuk motoru | 62 | 1,0 | Hotovo |
| Pohled z rampy | Rampa, figura 1,75 m, výškové kóty a kamera v úrovni očí | 400 | 6,7 | Hotovo |
| Telemetrie a README | Měření, grafy, tabulky a texty README | 656 | 10,9 | Hotovo |
| **CELKEM** | Od startu do snímku | **3 918** | **65,3** | **Hotovo** |
<!-- /tm -->

### Tabulka 2: Spotřeba tokenů a API cena

<!-- tm:price -->
| Model | Typ tokenů | Počet tokenů | Cena za 1M tokenů | Cena |
| :--- | :--- | ---: | ---: | ---: |
| claude-opus-5-6 | Vstup | 515 130 | $4 | $2.0605 |
| claude-opus-5-6 | Výstup | 354 092 | $20 | $7.0818 |
| claude-opus-5-6 | Zápis do cache (5 min) | 684 028 | $5 | $3.4201 |
| claude-opus-5-6 | Zápis do cache (1 h) | 467 804 | $8 | $3.7424 |
| claude-opus-5-6 | Čtení z cache | 28 579 142 | $0.2 | $5.7158 |
| claude-haiku-5-5 | Vstup | 8 | $0.1 | $0.0000 |
| claude-haiku-5-5 | Výstup | 14 156 | $0.5 | $0.0071 |
| claude-haiku-5-5 | Zápis do cache (5 min) | 116 897 | $0.125 | $0.0146 |
| claude-haiku-5-5 | Čtení z cache | 16 397 | $0.01 | $0.0002 |
| **CELKEM** | | **30 747 654** | | **$22.0426** |
<!-- /tm -->

### Rozpad po agentech

Agenti pracovali naráz, takže se jejich časy do celku nesčítají. Celkový řádek ukazuje, kolik uběhlo na hodinách, včetně tříminutové pauzy před zadáním pohledu z rampy.

<!-- tm:agents -->
| Agent / fáze | Doba (s) | Doba (min) | Vstup | Výstup | Zápis do cache | Čtení z cache | Součet | API cena | Podíl na 5h limitu (2×) |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Orchestrátor | 1 144 | 19,1 | 203 229 | 45 843 | 273 882 | 7 209 770 | 7 732 724 | $5.36 | ~7,4 % |
| Agent 1 – Architektura a GitHub | 211 | 3,5 | 106 896 | 8 793 | 102 497 | 469 810 | 687 996 | $1.21 | ~1,7 % |
| Agent 2 – 3D a materiály | 1 782 | 29,7 | 103 270 | 128 913 | 237 456 | 5 276 513 | 5 746 152 | $5.23 | ~7,3 % |
| Agent 3 – HUD a fyzika | 1 536 | 25,6 | 101 631 | 64 535 | 178 682 | 3 139 337 | 3 484 185 | $3.22 | ~4,5 % |
| Agent 4 – QA | 536 | 8,9 | 24 | 17 697 | 165 393 | 1 274 541 | 1 457 655 | $1.44 | ~2,0 % |
| Rešerše | 102 | 1,7 | 8 | 14 156 | 116 897 | 16 397 | 147 458 | $0.02 | ~0,0 % |
| Návrh vylepšení a zážeh | 62 | 1,0 | 2 | 8 353 | 1 168 | 248 663 | 258 186 | $0.23 | ~0,3 % |
| Pohled z rampy | 400 | 6,7 | 18 | 26 565 | 57 576 | 2 663 673 | 2 747 832 | $1.52 | ~2,1 % |
| Telemetrie a README | 656 | 10,9 | 60 | 53 393 | 135 178 | 8 296 835 | 8 485 466 | $3.81 | ~5,3 % |
| **CELKEM** | **3 918** | **65,3** | **515 138** | **368 248** | **1 268 729** | **28 595 539** | **30 747 654** | **$22.04** | **~30,6 %** |
<!-- /tm -->

### Kontextové okno

Do kontextového okna se vejde 400 000 tokenů. V řádku CELKEM je nejvyšší dosažená hodnota.

<!-- tm:context -->
| Agent / fáze | Požadavků | Maximum kontextu | Zaplnění (ze 400k) | Průměr na požadavek | Automatické kompakce |
| :--- | ---: | ---: | ---: | ---: | ---: |
| Orchestrátor | 30 | 365k | 91,1 % | 243k | 1 |
| Agent 1 – Architektura a GitHub | 5 | 103k | 25,8 % | 94,1k | 0 |
| Agent 2 – 3D a materiály | 28 | 271k | 67,7 % | 193k | 0 |
| Agent 3 – HUD a fyzika | 20 | 212k | 52,9 % | 161k | 0 |
| Agent 4 – QA | 10 | 197k | 49,2 % | 144k | 0 |
| Rešerše | 4 | 69,1k | 17,3 % | 33,3k | 0 |
| Návrh vylepšení a zážeh | 1 | 250k | 62,5 % | 250k | 0 |
| Pohled z rampy | 9 | 327k | 81,7 % | 302k | 0 |
| Telemetrie a README | 29 | 363k | 90,8 % | 291k | 0 |
| **CELKEM** | **136** | **365k** | **91,1 %** | **216k** | **1** |
<!-- /tm -->

### 5hodinový limit (2× bonus do 4. 1. 2027)

<!-- tm:limit -->
| Ukazatel | 2× limit (do 4. 1. 2027) | Standardní 1× limit |
| :--- | ---: | ---: |
| Spotřeba tohoto běhu | ~30,6 % | ~61,2 % |
| Celkové čerpání okna při měření (včetně jiné práce) | 34 % | 68 % |
| Zbývající kapacita okna | 66 % | 32 % |
| Čas do resetu | 2 h 14 min (reset 03:20) | stejný |
<!-- /tm -->

### Předpoklad a skutečnost: čas

<!-- tm:time -->
| Fáze / Agent | Předpoklad | Skutečný čas | Rozdíl |
| :--- | :---: | :---: | :---: |
| Orchestrátor + Agent 1 (architektura a GitHub) | 1 – 2 min (90 s) | 1 355 s (22,6 min) | +1 265 s |
| Agent 2 (3D geometrie a materiály) | 2 – 4 min (180 s) | 1 782 s (29,7 min) | +1 602 s |
| Agent 3 (HUD a fyzika) | 2 – 3 min (150 s) | 1 536 s (25,6 min) | +1 386 s |
| Agent 4 (QA a test v prohlížeči) | 1,5 – 2,5 min (120 s) | 536 s (8,9 min) | +416 s |
| Doplňující telemetrie, grafy a snímek | 1,5 – 2,5 min (120 s) | 656 s (10,9 min) | +536 s |
| Rešerše, testovací zážeh a pohled z rampy (přidáno během práce) | bez odhadu | 564 s (9,4 min) | – |
| **CELKEM (od startu do snímku)** | **8 – 14 min (660 s)** | **3 918 s (65,3 min)** | **+3 258 s** |
<!-- /tm -->

### Předpoklad a skutečnost: tokeny a cena

<!-- tm:tokens -->
| Fáze / Agent | Předpoklad tokenů (vstup / výstup / cache) | Skutečné tokeny (vstup / výstup / cache) | Předpoklad ceny | Skutečná cena | Rozdíl |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Orchestrátor + Agent 1 (architektura a GitHub) | ~120k (15k / 8k / 97k) | 8 421k (310k / 54,6k / 8 056k) | ~$0.45 | $6.57 | +$6.12 |
| Agent 2 (3D geometrie a materiály) | ~260k (25k / 18k / 217k) | 5 746k (103k / 129k / 5 514k) | ~$1.05 | $5.23 | +$4.18 |
| Agent 3 (HUD a fyzika) | ~240k (22k / 16k / 202k) | 3 484k (102k / 64,5k / 3 318k) | ~$0.95 | $3.22 | +$2.27 |
| Agent 4 (QA a test v prohlížeči) | ~150k (18k / 7k / 125k) | 1 458k (0,0k / 17,7k / 1 440k) | ~$0.45 | $1.44 | +$0.99 |
| Doplňující telemetrie, grafy a snímek | ~130k (15k / 9k / 106k) | 8 485k (0,1k / 53,4k / 8 432k) | ~$0.50 | $3.81 | +$3.31 |
| Rešerše, testovací zážeh a pohled z rampy (přidáno během práce) | bez odhadu | 3 153k (0,0k / 49,1k / 3 104k) | – | $1.77 | – |
| **CELKEM** | **~900k** | **30 748k (515k / 368k / 29 864k)** | **~$3.40 ($2.50 – $4.80)** | **$22.04** | **+$18.64** |
<!-- /tm -->

![Čas: předpoklad a skutečnost](docs/chart-time.svg)

![Tokeny, API cena a 5h limit](docs/chart-tokens-cost.svg)

![Telemetrie agentů a 5h limit](docs/telemetry-chart.svg)

<details>
<summary><b>Stejná data jako diagramy Mermaid</b></summary>

<!-- tm:mtime -->
```mermaid
xychart-beta
    title "Čas: sloupec = skutečnost, čára = předpoklad"
    x-axis ["Orch. + Agent 1", "Agent 2", "Agent 3", "Agent 4", "Telemetrie"]
    y-axis "sekundy"
    bar [1355, 1782, 1536, 536, 656]
    line [90, 180, 150, 120, 120]
```
<!-- /tm -->

<!-- tm:mcost -->
```mermaid
xychart-beta
    title "API cena: sloupec = skutečnost, čára = předpoklad"
    x-axis ["Orch. + Agent 1", "Agent 2", "Agent 3", "Agent 4", "Telemetrie"]
    y-axis "USD"
    bar [6.57, 5.23, 3.22, 1.44, 3.81]
    line [0.45, 1.05, 0.95, 0.45, 0.5]
```
<!-- /tm -->

<!-- tm:mpie -->
```mermaid
pie showData
    title Podíl na API ceně (USD)
    "Orchestrátor" : 5.36
    "Agent 1" : 1.21
    "Agent 2" : 5.23
    "Agent 3" : 3.22
    "Agent 4" : 1.44
    "Rešerše" : 0.02
    "Návrh" : 0.23
    "Pohled z rampy" : 1.52
    "Telemetrie" : 3.81
```
<!-- /tm -->

<!-- tm:mctx -->
```mermaid
xychart-beta
    title "Kontext orchestrátora po minutách (tis. tokenů, limit 400)"
    x-axis "minuta" 0 --> 65
    y-axis "tis. tokenů" 0 --> 400
    line [202, 202, 207, 223, 223, 226, 226, 228, 228, 229, 229, 231, 249, 250, 266, 283, 291, 299, 314, 315, 315, 315, 315, 315, 319, 328, 328, 328, 331, 333, 333, 333, 344, 355, 363, 363, 363, 363, 363, 363, 171, 178, 193, 202, 212, 221, 221, 226, 249, 253, 260, 263, 266, 266, 266, 270, 291, 304, 304, 309, 312, 320, 320, 320, 330, 330]
```
<!-- /tm -->

</details>

### Průběh vývoje po minutách (T+00:00 – Konec)

<!-- tm:gantt -->
```mermaid
gantt
    title Průběh od T+00:00 (HH:MM:SS)
    dateFormat HH:mm:ss
    axisFormat %H:%M
    section Orchestrátor
    Orchestrátor 1 :00:00:04, 00:03:47
    Orchestrátor 2 :00:05:58, 00:13:01
    Orchestrátor 3 :00:25:57, 00:26:02
    Orchestrátor 4 :00:28:49, 00:29:00
    Orchestrátor 5 :00:32:34, 00:33:47
    Orchestrátor 6 :00:40:36, 00:47:30
    section Agent 1
    Agent 1 1 :00:02:27, 00:05:58
    section Agent 2
    Agent 2 1 :00:02:53, 00:32:35
    section Agent 3
    Agent 3 1 :00:03:13, 00:28:49
    section Agent 4
    Agent 4 1 :00:33:35, 00:42:31
    section Rešerše
    Rešerše 1 :00:11:12, 00:12:54
    section Návrh
    Návrh 1 :00:13:10, 00:14:12
    section Pohled z rampy
    Pohled z rampy 1 :00:55:22, 01:01:59
    Pohled z rampy 2 :01:04:20, 01:04:25
    section Telemetrie
    Telemetrie 1 :00:14:14, 00:19:04
    Telemetrie 2 :00:24:06, 00:25:08
    Telemetrie 3 :00:33:51, 00:34:28
    Telemetrie 4 :00:48:11, 00:52:09
    Telemetrie 5 :01:04:28, 01:04:56
```
<!-- /tm -->

<details>
<summary><b>Zobrazit celý minutový log</b></summary>

<!-- tm:minutes -->
| Čas od začátku | Hodiny | Aktivní agenti | Co probíhalo | Kumulativní tokeny | Kumulativní cena | Kontext orchestrátora |
| :--- | :---: | :--- | :--- | ---: | ---: | ---: |
| T+00:00 | 00:01 | Orchestrátor | Start, kontrola prostředí, ceník a první údaje o motoru | 781k | $0.46 | 202k / 50 % |
| T+01:00 | 00:02 | Orchestrátor | Vlastní git repozitář, sdílené typy a stav aplikace | 989k | $1.37 | 202k / 50 % |
| T+02:00 | 00:03 | Orchestrátor, Agent 1 – Architektura a GitHub, Agent 2 – 3D a materiály | Start Agenta 1 a Agenta 2 | 1 356k | $2.25 | 207k / 52 % |
| T+03:00 | 00:04 | Orchestrátor, Agent 1 – Architektura a GitHub, Agent 2 – 3D a materiály, Agent 3 – HUD a fyzika | Start Agenta 3, počítadlo tokenů, první odečet 5h limitu, instalace balíčků | 2 628k | $3.61 | 223k / 56 % |
| T+04:00 | 00:05 | Agent 1 – Architektura a GitHub, Agent 2 – 3D a materiály, Agent 3 – HUD a fyzika | Ověření čisté instalace a sestavení, první kód fyziky a geometrie | 2 727k | $3.67 | 223k / 56 % |
| T+05:00 | 00:06 | Orchestrátor, Agent 1 – Architektura a GitHub, Agent 2 – 3D a materiály, Agent 3 – HUD a fyzika | Založení repozitáře na GitHubu, zapnutí GitHub Pages, Agent 1 hotov | 3 484k | $4.83 | 226k / 56 % |
| T+06:00 | 00:07 | Orchestrátor, Agent 2 – 3D a materiály, Agent 3 – HUD a fyzika | Rozměry motoru, základ geometrie, rozhraní HUDu | 3 847k | $5.33 | 226k / 56 % |
| T+07:00 | 00:08 | Orchestrátor, Agent 2 – 3D a materiály, Agent 3 – HUD a fyzika | HUD a testy fyziky, spojité tvary odlitků | 4 309k | $6.12 | 228k / 57 % |
| T+08:00 | 00:09 | Agent 2 – 3D a materiály, Agent 3 – HUD a fyzika | První snímky HUDu v pěti velikostech okna | 4 438k | $6.22 | 228k / 57 % |
| T+09:00 | 00:10 | Orchestrátor, Agent 2 – 3D a materiály, Agent 3 – HUD a fyzika | Opravy rozložení HUDu, díly motoru | 5 340k | $7.39 | 229k / 57 % |
| T+10:00 | 00:11 | Agent 2 – 3D a materiály, Agent 3 – HUD a fyzika | Tvorba 3D dílů | 5 340k | $7.39 | 229k / 57 % |
| T+11:00 | 00:12 | Orchestrátor, Agent 2 – 3D a materiály, Agent 3 – HUD a fyzika, Rešerše | Průzkum zdrojů o Raptoru 3 a letech Starshipu | 5 814k | $7.78 | 231k / 58 % |
| T+12:00 | 00:13 | Orchestrátor, Agent 2 – 3D a materiály, Agent 3 – HUD a fyzika, Rešerše | Ověření tahu, Isp a výsledků letů, předání dat do HUDu | 6 367k | $8.06 | 249k / 62 % |
| T+13:00 | 00:14 | Orchestrátor, Agent 2 – 3D a materiály, Agent 3 – HUD a fyzika, Návrh vylepšení a zážeh | Ověřené hodnoty v panelech dílů | 6 935k | $8.61 | 250k / 62 % |
| T+14:00 | 00:15 | Agent 2 – 3D a materiály, Agent 3 – HUD a fyzika, Návrh vylepšení a zážeh, Telemetrie a README | Výběr vylepšení, testovací zážeh, zvuk motoru | 8 287k | $9.54 | 266k / 66 % |
| T+15:00 | 00:16 | Agent 2 – 3D a materiály, Agent 3 – HUD a fyzika, Telemetrie a README | Generátor telemetrie, styl panelu zážehu | 9 028k | $10.05 | 283k / 71 % |
| T+16:00 | 00:17 | Agent 2 – 3D a materiály, Agent 3 – HUD a fyzika, Telemetrie a README | Oprava počítání kontextu a cen podle modelu, materiály | 9 804k | $10.80 | 291k / 73 % |
| T+17:00 | 00:18 | Agent 2 – 3D a materiály, Agent 3 – HUD a fyzika, Telemetrie a README | První verze README, Agent 2 skládá scénu | 10 780k | $11.36 | 299k / 75 % |
| T+18:00 | 00:19 | Agent 2 – 3D a materiály, Agent 3 – HUD a fyzika, Telemetrie a README | Logo SpaceX, banner README, plamen, proudění a kamera | 12 213k | $11.89 | 314k / 78 % |
| T+19:00 | 00:20 | Agent 2 – 3D a materiály, Agent 3 – HUD a fyzika, Telemetrie a README | Nová barevná paleta HUDu, první běh celé scény | 12 723k | $12.03 | 315k / 79 % |
| T+20:00 | 00:21 | Agent 2 – 3D a materiály, Agent 3 – HUD a fyzika | Ladění 3D scény | 12 723k | $12.03 | 315k / 79 % |
| T+21:00 | 00:22 | Agent 2 – 3D a materiály, Agent 3 – HUD a fyzika | HUD poprvé nad skutečným 3D modelem | 13 504k | $12.42 | 315k / 79 % |
| T+22:00 | 00:23 | Agent 2 – 3D a materiály, Agent 3 – HUD a fyzika | Úpravy tvaru dílů | 13 709k | $12.54 | 315k / 79 % |
| T+23:00 | 00:24 | Agent 2 – 3D a materiály, Agent 3 – HUD a fyzika | První kontrola vzhledu motoru, úprava geometrie | 14 528k | $12.77 | 315k / 79 % |
| T+24:00 | 00:25 | Agent 2 – 3D a materiály, Agent 3 – HUD a fyzika, Telemetrie a README | Výhled na rok 2027, přirozenější texty README | 15 393k | $13.28 | 319k / 80 % |
| T+25:00 | 00:26 | Orchestrátor, Agent 2 – 3D a materiály, Agent 3 – HUD a fyzika, Telemetrie a README | Druhé kolo geometrie, kontrola HUDu | 15 921k | $13.49 | 328k / 82 % |
| T+26:00 | 00:27 | Agent 2 – 3D a materiály, Agent 3 – HUD a fyzika | Ladění kovových materiálů | 16 155k | $13.67 | 328k / 82 % |
| T+27:00 | 00:28 | Agent 2 – 3D a materiály, Agent 3 – HUD a fyzika | Kontrola HUDu na šířku telefonu, další kolo materiálů | 16 609k | $13.92 | 328k / 82 % |
| T+28:00 | 00:29 | Orchestrátor, Agent 2 – 3D a materiály, Agent 3 – HUD a fyzika | Agent 3 hotov, posun kamery při zážehu | 17 402k | $14.21 | 331k / 83 % |
| T+29:00 | 00:30 | Orchestrátor, Agent 2 – 3D a materiály | Rentgen, teplotní mapa, izolace dílů | 18 497k | $14.56 | 333k / 83 % |
| T+30:00 | 00:31 | Agent 2 – 3D a materiály | Závěrečné ladění 3D scény | 18 497k | $14.56 | 333k / 83 % |
| T+31:00 | 00:32 | Agent 2 – 3D a materiály | Měření plynulosti, poslední snímky | 19 026k | $14.77 | 333k / 83 % |
| T+32:00 | 00:33 | Orchestrátor, Agent 2 – 3D a materiály | Agent 2 hotov, spojení, typy, sestavení a testy z čistého klonu | 19 980k | $15.13 | 344k / 86 % |
| T+33:00 | 00:34 | Orchestrátor, Agent 4 – QA, Telemetrie a README | První push na GitHub, nasazení, start QA | 21 322k | $16.06 | 355k / 89 % |
| T+34:00 | 00:35 | Agent 4 – QA, Telemetrie a README | QA: načtení, výběr dílů, první snímky | 22 182k | $16.43 | 363k / 91 % |
| T+35:00 | 00:36 | Agent 4 – QA | QA: všech devět dílů a kontrola panelů | 22 322k | $16.55 | 363k / 91 % |
| T+36:00 | 00:37 | Agent 4 – QA | QA: tah, režimy, testovací zážeh a zvuk | 22 322k | $16.55 | 363k / 91 % |
| T+37:00 | 00:38 | Agent 4 – QA | QA: vyhodnocení snímků a zážehu | 22 636k | $16.81 | 363k / 91 % |
| T+38:00 | 00:39 | Agent 4 – QA | QA: čtyři velikosti okna a ovládání klávesnicí | 22 636k | $16.81 | 363k / 91 % |
| T+39:00 | 00:40 | Agent 4 – QA | QA: doplňkové testy plamene | 22 636k | $16.81 | 363k / 91 % |
| T+40:00 | 00:41 | Orchestrátor, Agent 4 – QA | Zadání: ostré částice a masivní lopatky | 23 361k | $18.07 | 171k / 43 % |
| T+41:00 | 00:42 | Orchestrátor, Agent 4 – QA | Nová geometrie lopatek a shader částic, test objemu lopatky | 23 742k | $18.41 | 178k / 45 % |
| T+42:00 | 00:43 | Orchestrátor, Agent 4 – QA | Agent 4 hotov (devět drobností), záběry zblízka | 24 324k | $18.74 | 193k / 48 % |
| T+43:00 | 00:44 | Orchestrátor | Opravy nálezů z QA | 24 529k | $18.91 | 202k / 51 % |
| T+44:00 | 00:45 | Orchestrátor | Kontrola horkých částic v předspalovačích a komoře | 24 743k | $19.07 | 212k / 53 % |
| T+45:00 | 00:46 | Orchestrátor | Čisté sestavení, testy a druhý push | 25 188k | $19.31 | 221k / 55 % |
| T+46:00 | 00:47 | – | Nasazení na GitHub Pages | 25 188k | $19.31 | 221k / 55 % |
| T+47:00 | 00:48 | Orchestrátor | Test všech funkcí na živém webu | 25 414k | $19.41 | 226k / 56 % |
| T+48:00 | 00:49 | Telemetrie a README | Živý web prošel, odečet limitu a tabulky | 26 364k | $19.86 | 249k / 62 % |
| T+49:00 | 00:50 | Telemetrie a README | První úplné README, kontrola součtů | 26 618k | $19.96 | 253k / 63 % |
| T+50:00 | 00:51 | Telemetrie a README | Kontrola vykreslení na GitHubu, třetí nasazení | 27 134k | $20.14 | 260k / 65 % |
| T+51:00 | 00:52 | Telemetrie a README | Druhý test všech funkcí na živém webu | 27 398k | $20.23 | 263k / 66 % |
| T+52:00 | 00:53 | Telemetrie a README | Hotová první verze | 27 667k | $20.37 | 266k / 67 % |
| T+53:00 | 00:54 | – | Pauza před dalším zadáním | 27 667k | $20.37 | 266k / 67 % |
| T+54:00 | 00:55 | – | Pauza před dalším zadáním | 27 667k | $20.37 | 266k / 67 % |
| T+55:00 | 00:56 | Pohled z rampy | Zadání pohledu z rampy, příprava scény a kamery | 27 939k | $20.46 | 270k / 68 % |
| T+56:00 | 00:57 | Pohled z rampy | Změření motoru, návrh figury a rampy | 28 525k | $21.04 | 291k / 73 % |
| T+57:00 | 00:58 | Pohled z rampy | Rampa, figura, stupnice a kóty | 28 831k | $21.24 | 304k / 76 % |
| T+58:00 | 00:59 | Pohled z rampy | První snímky pohledu z rampy | 28 831k | $21.24 | 304k / 76 % |
| T+59:00 | 01:00 | Pohled z rampy | Druhé kolo snímků na čerstvém serveru | 29 450k | $21.43 | 309k / 77 % |
| T+60:00 | 01:01 | Pohled z rampy | Zjemnění figury a rámování kamery | 29 765k | $21.58 | 312k / 78 % |
| T+61:00 | 01:02 | Pohled z rampy | Úpravy pro telefon a tablet | 30 088k | $21.76 | 320k / 80 % |
| T+62:00 | 01:03 | – | Test rampy, otáčení a návratu | 30 088k | $21.76 | 320k / 80 % |
| T+63:00 | 01:04 | – | Čisté sestavení a test všech funkcí | 30 088k | $21.76 | 320k / 80 % |
| T+64:00 | 01:05 | Pohled z rampy, Telemetrie a README | Nasazení pohledu z rampy | 30 748k | $22.04 | 330k / 82 % |
| T+65:00 | 01:06 | – | Konec měření, odeslání README | 30 748k | $22.04 | 330k / 82 % |
<!-- /tm -->

</details>

## Plán dalšího vývoje (Roadmap)

| Funkce | Co přinese | Náročnost | Stav |
| :--- | :--- | :--- | :--- |
| Testovací zážeh od T−10 | Celý start motoru krok za krokem, s živými grafy | 5–8 min, ~$1.20 | **Hotovo** |
| Zvuk motoru | Hukot, který reaguje na tah a vzniká přímo v prohlížeči | 2–4 min, ~$0.50 | **Hotovo** |
| Raptor 2 vedle Raptoru 3 | Na první pohled ukáže, kolik trubek zmizelo | 15–25 min, ~$3–4 | Plánováno |
| Posuvný řez turbočerpadly | Pohled na rotory a hřídele za chodu | 6–10 min, ~$1.30 | Plánováno |
| Pohled z rampy | Motor v měřítku člověka | 10–15 min, ~$2.50 | **Hotovo** |

## Licence

Kód je pod licencí MIT. Název a logo SpaceX patří společnosti SpaceX a licence se na ně nevztahuje.

## Upozornění

> „Neoficiální fanouškovský a edukační projekt – není spojeno se společností SpaceX. Všechny 3D modely, fyzikální zjednodušení a kód této aplikace byly vytvořeny pomocí umělé inteligence (AI).“
