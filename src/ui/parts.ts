import { AREA_RATIO, EXIT_MACH, EXIT_TEMP_C, THROAT_DIAMETER_M } from '../physics/engine'
import type { EngineState, PartId } from '../types'
import { fmt } from './format'

export type Source = 'published' | 'test' | 'general' | 'goal' | 'brief' | 'calculated' | 'estimate'

export const SOURCES: Record<Source, { short: string; long: string }> = {
  published: { short: 'zveřejněno', long: 'údaj SpaceX převzatý z veřejných zdrojů' },
  test: { short: 'test 2023', long: 'plný výkon tu odpovídá 350\u00a0bar z testu v květnu 2023, není to potvrzený provozní údaj' },
  general: { short: 'obecně Raptor', long: 'údaj pro motory Raptor obecně, ne přímo pro Raptor 3' },
  goal: { short: 'cíl', long: 'budoucí cíl, který uvedl Elon Musk, ne dosažená hodnota' },
  brief: { short: 'model', long: 'hodnota zvolená pro tento model' },
  calculated: { short: 'výpočet', long: 'spočítal zjednodušený model této stránky' },
  estimate: { short: 'odhad', long: 'řádový odhad, SpaceX přesné číslo neuvádí' },
}

export interface Fact {
  label: string
  /** A function when the value depends on throttle */
  value: string | ((s: EngineState) => string)
  source: Source
}

export interface PartContent {
  name: string
  en: string
  what: string
  physics: string[]
  facts: Fact[]
  vsRaptor2: string
}

// Estimated pressures as multiples of chamber pressure: each stage upstream must be higher to push the flow on.
const PREBURNER_RATIO = 2
const PUMP_RATIO = 2.3

/** Shaft power = mass flow * pressure rise / (density * efficiency), in MW. */
const pumpPowerMW = (flowKgS: number, chamberBar: number, density: number) =>
  (flowKgS * chamberBar * PUMP_RATIO * 1e5) / (density * 0.75) / 1e6

const roundTo = (value: number, step: number) => fmt(Math.round(value / step) * step)

export const PARTS: Record<PartId, PartContent> = {
  inlets: {
    name: 'Vstupy paliva a okysličovadla',
    en: 'Propellant inlets',
    what: 'Dvě hrdla, kterými do motoru přitéká kapalný metan (palivo) a kapalný kyslík (okysličovadlo). Raketa si kyslík veze s sebou, protože ve vesmíru žádný vzduch není.',
    physics: [
      'Obě látky jsou kapalné jen proto, že jsou velmi studené. Kapalina zabere mnohem méně místa než plyn, takže se jí do nádrží vejde víc.',
      'Do motoru přitékají pod mírným tlakem z nádrží. Kdyby byl tlak příliš nízký, začaly by se v čerpadle tvořit bubliny páry a jejich zánik by poškozoval lopatky. Tomu se říká kavitace.',
    ],
    facts: [
      { label: 'Průtok kyslíku', value: (s) => `${fmt(s.loxFlowKgS)}\u00a0kg/s`, source: 'calculated' },
      { label: 'Průtok metanu', value: (s) => `${fmt(s.ch4FlowKgS)}\u00a0kg/s`, source: 'calculated' },
      { label: 'Poměr kyslík : metan', value: 'asi 3,6 : 1 (hmotnostně)', source: 'general' },
      { label: 'Teplota kapalin', value: 'asi −180\u00a0°C a méně', source: 'estimate' },
    ],
    vsRaptor2: 'Konkrétní změny samotných vstupů SpaceX nepopsal. Celý motor ale zlehkl z 1\u00a0630\u00a0kg na 1\u00a0525\u00a0kg.',
  },
  fuelPump: {
    name: 'Palivové turbočerpadlo',
    en: 'Fuel turbopump',
    what: 'Čerpadlo a turbína na společné hřídeli. Turbínu roztáčí horký plyn z palivového předspalovače a čerpadlo díky tomu stlačuje kapalný metan.',
    physics: [
      'Palivo musí vtéct do míst, kde už je obrovský tlak. Čerpadlo ho proto musí stlačit výrazně víc, než kolik je v hlavní spalovací komoře.',
      'Na obou stranách hřídele je palivo: v čerpadle kapalný metan, v turbíně plyn s přebytkem metanu. Kdyby těsnění trochu propouštělo, nesetká se palivo s kyslíkem. To je velká výhoda tohoto cyklu.',
    ],
    facts: [
      { label: 'Průtok metanu', value: (s) => `${fmt(s.ch4FlowKgS)}\u00a0kg/s`, source: 'calculated' },
      { label: 'Tlak za čerpadlem', value: (s) => `asi ${roundTo(s.chamberBar * PUMP_RATIO, 10)}\u00a0bar`, source: 'estimate' },
      { label: 'Výkon na hřídeli', value: (s) => `asi ${roundTo(pumpPowerMW(s.ch4FlowKgS, s.chamberBar, 423), 1)}\u00a0MW`, source: 'estimate' },
    ],
    vsRaptor2: 'Část vedlejších potrubí, která u Raptoru 2 vedla po povrchu, je u Raptoru 3 ukrytá přímo v tělesech dílů. Kolem čerpadla je tak méně spojů, které by mohly netěsnit.',
  },
  loxPump: {
    name: 'Kyslíkové turbočerpadlo',
    en: 'LOX turbopump',
    what: 'Druhé, samostatné turbočerpadlo motoru. Stlačuje kapalný kyslík a pohání ho plyn z kyslíkového předspalovače.',
    physics: [
      'Kyslíku protéká 3,6krát víc než metanu (podle hmotnosti). Je ale také hustší, takže obě čerpadla potřebují zhruba podobný výkon.',
      'Turbínou proudí horký plyn s velkým přebytkem kyslíku. V takovém prostředí začne hořet i řada běžných kovů, proto musí být díly z odolných slitin.',
    ],
    facts: [
      { label: 'Průtok kyslíku', value: (s) => `${fmt(s.loxFlowKgS)}\u00a0kg/s`, source: 'calculated' },
      { label: 'Tlak za čerpadlem', value: (s) => `asi ${roundTo(s.chamberBar * PUMP_RATIO, 10)}\u00a0bar`, source: 'estimate' },
      { label: 'Výkon na hřídeli', value: (s) => `asi ${roundTo(pumpPowerMW(s.loxFlowKgS, s.chamberBar, 1141), 1)}\u00a0MW`, source: 'estimate' },
    ],
    vsRaptor2: 'Princip zůstal stejný. Změnila se hlavně zástavba: vedlejší kanály jsou součástí těles a odkryté díly mají vlastní chlazení, takže nepotřebují vnější kryt.',
  },
  fuelPreburner: {
    name: 'Palivový předspalovač',
    en: 'Fuel-rich preburner',
    what: 'Malá spalovací komora, která vyrábí plyn pro pohon palivového turbočerpadla. Protéká jí téměř všechen metan, ale jen malá část kyslíku.',
    physics: [
      'Kyslíku je tu tak málo, že shoří jen zlomek metanu. Vznikne plyn dost horký na pohon turbíny, ale zároveň dost chladný, aby ji neroztavil.',
      'Nespálený metan se neztrácí. Za turbínou pokračuje do hlavní komory, kde dohoří. Proto se cyklus jmenuje full-flow, tedy s plným průtokem: turbínami projde téměř všechno, co motor spotřebuje.',
    ],
    facts: [
      { label: 'Tlak', value: (s) => `asi ${roundTo(s.chamberBar * PREBURNER_RATIO, 10)}\u00a0bar`, source: 'estimate' },
      { label: 'Teplota plynu', value: 'asi 500\u00a0°C', source: 'estimate' },
      { label: 'Směs', value: 'velký přebytek metanu', source: 'published' },
    ],
    vsRaptor2: 'Oba motory používají stejný cyklus s dvojicí předspalovačů. Raptor 3 má navíc vedlejší rozvody zabudované do dílů a chlazení i tam, kde Raptor 2 spoléhal na tepelný štít.',
  },
  oxPreburner: {
    name: 'Kyslíkový předspalovač',
    en: 'Oxygen-rich preburner',
    what: 'Protějšek palivového předspalovače. Protéká jím téměř všechen kyslík a jen malá část metanu. Vzniklý plyn roztáčí kyslíkové turbočerpadlo.',
    physics: [
      'Metanu je tu jen tolik, aby se kyslík ohřál a změnil v plyn. Většina kyslíku projde bez hoření a využije se až v hlavní komoře.',
      'Protože turbínami proudí celá spotřeba motoru, stačí na stejný výkon nižší teplota plynu. Turbíny jsou méně namáhané, a to je důležité pro opakované použití.',
    ],
    facts: [
      { label: 'Tlak', value: (s) => `asi ${roundTo(s.chamberBar * PREBURNER_RATIO, 10)}\u00a0bar`, source: 'estimate' },
      { label: 'Teplota plynu', value: 'asi 400\u00a0°C', source: 'estimate' },
      { label: 'Směs', value: 'velký přebytek kyslíku', source: 'published' },
    ],
    vsRaptor2: 'Funkce je stejná jako u Raptoru 2. Rozdíl je v provedení: méně vnějších trubek a chlazení odkrytých částí místo samostatného štítu.',
  },
  mainChamber: {
    name: 'Hlavní spalovací komora',
    en: 'Main combustion chamber',
    what: 'Místo, kde se potká plyn bohatý na metan s plynem bohatým na kyslík a obojí dohoří. Tady vzniká energie, která raketu pohání.',
    physics: [
      'Obě látky přicházejí už jako horké plyny, takže se velmi rychle promíchají a dobře shoří. Teplota plynu je vyšší než teplota tání stěn, které proto musí neustále chladit metan.',
      'Čím vyšší je tlak v komoře, tím víc tahu dá stejně velký motor. V této simulaci tlak roste přímo úměrně s průtokem. Při tahu 250\u00a0tf je skutečný tlak podle nezávislých odhadů spíš kolem 330\u00a0bar.',
      'Specifický impuls říká, jak hospodárně motor pracuje. Model používá 350\u00a0s z karty SpaceX z roku 2024, která neuvádí, zda platí pro hladinu moře, nebo pro vakuum; nezávislé odhady u hladiny moře jsou blíž 330\u00a0s.',
    ],
    facts: [
      { label: 'Tlak v komoře', value: (s) => `${fmt(s.chamberBar)}\u00a0bar`, source: 'test' },
      { label: 'Teplota plynu', value: (s) => `asi ${fmt(s.chamberTempC)}\u00a0°C`, source: 'brief' },
      { label: 'Tah při zvoleném výkonu', value: (s) => `${fmt(s.thrustTf)}\u00a0tf (${fmt(s.thrustKN)}\u00a0kN)`, source: 'calculated' },
      { label: 'Plný tah u hladiny moře', value: '250\u00a0tf (2\u00a0452\u00a0kN)', source: 'published' },
      { label: 'Plný tah vakuové verze RVac', value: '275\u00a0tf (2\u00a0697\u00a0kN)', source: 'published' },
      { label: 'Specifický impuls', value: (s) => `${fmt(s.ispS)}\u00a0s`, source: 'published' },
      { label: 'Specifický impuls RVac', value: 'asi 380\u00a0s', source: 'goal' },
      { label: 'Celkový průtok', value: (s) => `${fmt(s.massFlowKgS)}\u00a0kg/s`, source: 'calculated' },
    ],
    vsRaptor2: 'Tah u hladiny moře vzrostl z 230\u00a0tf na 250\u00a0tf. Starší karta SpaceX ze srpna 2024 uváděla pro Raptor 3 dokonce 280\u00a0tf, tady používáme novější údaj z května 2026.',
  },
  cooling: {
    name: 'Regenerativní chlazení',
    en: 'Regenerative cooling channels',
    what: 'Síť tenkých kanálků ve stěně komory a trysky. Proudí jimi studený metan a odvádí teplo dřív, než se stěna stihne přehřát.',
    physics: [
      'Na jedné straně tenké stěny je plyn o teplotě přes 3\u00a0000\u00a0°C, na druhé studený metan pod vysokým tlakem. Slitina mědi vede teplo tak dobře, že sama zůstane hluboko pod teplotou tání.',
      'Teplo se nevyhodí. Ohřátý metan ho odnese do palivového předspalovače a motor ho využije. Proto se chlazení říká regenerativní.',
    ],
    facts: [
      { label: 'Chladivo', value: 'kapalný metan', source: 'published' },
      { label: 'Metan v motoru celkem', value: (s) => `${fmt(s.ch4FlowKgS)}\u00a0kg/s`, source: 'calculated' },
      { label: 'Vnitřní povrch stěny', value: 'asi 500\u00a0°C', source: 'estimate' },
      { label: 'Plyn u stěny komory', value: (s) => `až ${fmt(s.chamberTempC)}\u00a0°C`, source: 'brief' },
    ],
    vsRaptor2: 'Tady je změna největší. Raptor 3 má regenerativní chlazení i na odkrytých dílech mimo komoru a trysku. Samostatný kryt kolem každého motoru proto není potřeba.',
  },
  nozzle: {
    name: 'Tryska',
    en: 'De Laval nozzle',
    what: 'Zvon, který mění tlak a teplo plynu na rychlost. Nejužší místo se jmenuje hrdlo. Za ním se tryska rozšiřuje a plyn dál zrychluje.',
    physics: [
      'V hrdle plyn dosáhne rychlosti zvuku. V rozšiřující se části se rozpíná, chladne a zrychluje na několikanásobek rychlosti zvuku. Raketu tlačí vpřed reakce na tento proud.',
      'Když se tlak na konci trysky liší od okolního vzduchu, vznikají v plameni rázové vlny. Jejich pravidelný vzor vidíme jako zářící Machovy diamanty.',
    ],
    facts: [
      { label: 'Rychlost výtoku (v modelu stálá)', value: (s) => `${fmt(s.exhaustVelocityMS)}\u00a0m/s`, source: 'calculated' },
      { label: 'Tlak na výstupu', value: (s) => `${fmt(s.exitPressureBar, 2)}\u00a0bar`, source: 'calculated' },
      { label: 'Teplota na výstupu', value: `asi ${roundTo(EXIT_TEMP_C, 50)}\u00a0°C`, source: 'calculated' },
      { label: 'Machovo číslo na výstupu', value: fmt(EXIT_MACH, 1), source: 'calculated' },
      { label: 'Průměr výstupu', value: '1,3\u00a0m', source: 'published' },
      { label: 'Průměr hrdla', value: `asi ${fmt(THROAT_DIAMETER_M * 100)} cm`, source: 'calculated' },
      { label: 'Poměr ploch výstupu a hrdla', value: `asi ${fmt(AREA_RATIO)} : 1`, source: 'general' },
    ],
    vsRaptor2: 'Základní tvar zůstal podobný. Tryska Raptoru 3 je na pohled čistší, protože kolem ní nevede tolik vnějších rozvodů a motor nemá samostatný tepelný štít.',
  },
  manifolds: {
    name: 'Integrované ventily a rozvody',
    en: 'Integrated valves and manifolds',
    what: 'Kanály a ventily, které rozvádějí metan, kyslík a horké plyny mezi částmi motoru. U Raptoru 3 jich je velká část přímo uvnitř kovových těles, mimo jiné díky 3D tisku.',
    physics: [
      'Každý ohyb a zúžení ubírá tlak, který pak čerpadla musí znovu dodat. Plynule tvarovaný kanál uvnitř dílu má menší ztráty než potrubí složené z kolen a přírub.',
      'Ventily řídí start, vypnutí i výkon. Při startu musí obě látky dorazit do předspalovačů ve správném pořadí a množství, jinak by se motor mohl poškodit.',
    ],
    facts: [
      { label: 'Celkový průtok', value: (s) => `${fmt(s.massFlowKgS)}\u00a0kg/s`, source: 'calculated' },
      { label: 'Hmotnost motoru', value: '1\u00a0525\u00a0kg', source: 'published' },
      { label: 'Hmotnost Raptoru 2', value: '1\u00a0630\u00a0kg', source: 'published' },
      { label: 'Úspora na celé raketě', value: 'asi 1\u00a0t na motor', source: 'published' },
    ],
    vsRaptor2: 'Raptor 2 měl po povrchu řadu trubek, kabelů a přírub. Raptor 3 vedlejší rozvody integruje do dílů a senzory i řídicí jednotky schovává pod vlastní tepelnou ochranu. Sám motor je o 105\u00a0kg lehčí. Na úrovni rakety se podle SpaceX ušetří asi tuna na motor, protože odpadly samostatné kryty.',
  },
}
