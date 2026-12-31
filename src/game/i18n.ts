import { LanguageCode } from './types';

export interface TranslationBundle {
  appName: string;
  tagline: string;
  subtitle: string;
  startDriving: string;
  selectRoute: string;
  gameModes: string;
  routes: string;
  garage: string;
  rewards: string;
  shop: string;
  settings: string;
  lifeMode: string;
  diagnostics: string;
  guide: string;
  pause: string;
  paused: string;
  resume: string;
  restart: string;
  backToTitle: string;
  loadingCity: string;
  refuel: string;
  repair: string;
  cancelFare: string;
  waiting: string;
  dropoff: string;
  pickUpHint: string;
  slowDownHint: string;
  day: string;
  level: string;
  wallet: string;
  score: string;
  runEarned: string;
  trips: string;
  distance: string;
  language: string;
  graphics: string;
  timeOfDay: string;
  cameraView: string;
  resetCareer: string;
  confirmReset: string;
  cancel: string;
  playAgain: string;
  towRecover: string;
  outOfFuel: string;
  wrecked: string;
  timeUp: string;
  runComplete: string;
  greetingMorning: string;
  greetingThanks: string;
  greetingWelcome: string;
  paxRequests: string[];
}

export const LANGUAGE_LABELS: Record<LanguageCode, string> = {
  en: 'English',
  ha: 'Hausa',
  yo: 'Yorùbá',
  ig: 'Igbo',
};

export const I18N: Record<LanguageCode, TranslationBundle> = {
  en: {
    appName: 'Kano Run',
    tagline: 'Rule the streets in an Adaidaita Sahu.',
    subtitle: 'Hustle from Mai Shayi dawn to night rush, manage family upkeep, and own your Keke.',
    startDriving: 'Start Driving',
    selectRoute: 'Select Route',
    gameModes: 'Game Modes',
    routes: 'Routes',
    garage: 'Garage',
    rewards: 'Rewards',
    shop: 'Shop',
    settings: 'Settings',
    lifeMode: 'Life Mode',
    diagnostics: 'Diagnostics',
    guide: 'Guide',
    pause: 'Pause',
    paused: 'Paused',
    resume: 'Resume Driving',
    restart: 'Restart Run',
    backToTitle: 'Back to Title',
    loadingCity: 'Loading City',
    refuel: 'Refuel',
    repair: 'Repair Keke',
    cancelFare: 'Cancel fare',
    waiting: 'Waiting',
    dropoff: 'Drop-off',
    pickUpHint: 'Follow the amber arrow to a waving passenger',
    slowDownHint: 'Slow down inside the golden ring to pick them up.',
    day: 'Day',
    level: 'Lv',
    wallet: 'Wallet',
    score: 'Score',
    runEarned: 'Run Earnings',
    trips: 'Trips',
    distance: 'Distance',
    language: 'Language',
    graphics: 'Graphics Preset',
    timeOfDay: 'Time of Day',
    cameraView: 'Camera View',
    resetCareer: 'Reset Career',
    confirmReset: 'Confirm Reset',
    cancel: 'Cancel',
    playAgain: 'Drive Again',
    towRecover: 'Tow & Refuel',
    outOfFuel: 'Out of Fuel',
    wrecked: 'Keke Needs Towing',
    timeUp: 'Time Up',
    runComplete: 'Run Complete',
    greetingMorning: 'Good morning, driver!',
    greetingThanks: 'Thank you, safe journey!',
    greetingWelcome: 'Welcome to Kano!',
    paxRequests: [
      'Mai Keke! {dest} direct?',
      'Abeg carry me go {dest}!',
      'Oya sharp-sharp, {dest}!',
      'Stop small — {dest}, how much?',
      'Driver, please take me to {dest}!',
      'Boss! {dest} — no delay o!',
    ],
  },
  ha: {
    appName: 'Kano Run',
    tagline: 'Sarrafa titunan Kano da Adaidaita Sahu.',
    subtitle: 'Fara daga Mai Shayi da safe har dare, biya cefanen gida, ka mallaki Kekenka.',
    startDriving: 'Fara Tuƙi',
    selectRoute: 'Zaɓi Hanya',
    gameModes: 'Yanayin Wasa',
    routes: 'Hanyoyi',
    garage: 'Gareji',
    rewards: 'Kyaututtuka',
    shop: 'Shago',
    settings: 'Saituna',
    lifeMode: 'Rayuwar Kano',
    diagnostics: 'Gwajin Tsari',
    guide: 'Jagora',
    pause: 'Dakata',
    paused: 'An Dakata',
    resume: 'Ci gaba da Tuƙi',
    restart: 'Sake Farawa',
    backToTitle: 'Koma Farko',
    loadingCity: 'Ana Buɗe Gari',
    refuel: 'Cika Mai',
    repair: 'Gyara Keke',
    cancelFare: 'Soke Tafiya',
    waiting: 'Suna Jira',
    dropoff: 'Sauke Fasinja',
    pickUpHint: 'Bi kibiya mai rawaya zuwa fasinja mai daga hannu',
    slowDownHint: 'Rage gudu a cikin da’irar zinare don ɗaukarsu.',
    day: 'Rana',
    level: 'Mat',
    wallet: 'Asusu',
    score: 'Maki',
    runEarned: 'Kuɗin Zirga',
    trips: 'Tafiyoyi',
    distance: 'Nisa',
    language: 'Harshe',
    graphics: 'Ingancin Hoto',
    timeOfDay: 'Lokacin Rana',
    cameraView: 'Kallon Kamara',
    resetCareer: 'Share Komai',
    confirmReset: 'Tabbatar da Sharewa',
    cancel: 'Soke',
    playAgain: 'Sake Tuƙi',
    towRecover: 'Jawo & Cika Mai',
    outOfFuel: 'Mai Ya Ƙare',
    wrecked: 'Keke Ya Lalace',
    timeUp: 'Lokaci Ya Cika',
    runComplete: 'An Kammala',
    greetingMorning: 'Barka da safiya, Mai Keke!',
    greetingThanks: 'Nagode sosai, Allah ya kiyaye!',
    greetingWelcome: 'Barka da zuwa Kano!',
    paxRequests: [
      'Mai Adaidaita! Zan tafi {dest}!',
      'Keke! {dest} kai tsaye?',
      'Tsaya don Allah — {dest}, nawa ne?',
      'Yauwa Mai Keke, {dest} ne!',
      'Gaskiya sauri nake, mu tafi {dest}!',
      'Keke na! {dest} ne kawai!',
    ],
  },
  yo: {
    appName: 'Kano Run',
    tagline: 'Ṣàkóso àwọn òpópónà Kano lórí Keke.',
    subtitle: 'Ṣiṣẹ́ láti àárọ̀ Mai Shayi di alẹ́, ṣe ìtọ́jú ilé, kí o sì ni Keke tìrẹ.',
    startDriving: 'Bẹ̀rẹ̀ Wíwà',
    selectRoute: 'Yan Ọ̀nà',
    gameModes: 'Àwọn Irú Eré',
    routes: 'Ọ̀nà',
    garage: 'Gàráàjì',
    rewards: 'Ẹ̀bùn',
    shop: 'Ṣọ́ọ̀bù',
    settings: 'Ètò',
    lifeMode: 'Ìgbésí Ayé',
    diagnostics: 'Àyẹ̀wò Ètò',
    guide: 'Ìtọ́sọ́nà',
    pause: 'Dúró',
    paused: 'Ti Dúró',
    resume: 'Tẹ̀síwájú',
    restart: 'Bẹ̀rẹ̀ Lẹ́ẹ̀kan Sì',
    backToTitle: 'Padà sí Ìbẹ̀rẹ̀',
    loadingCity: 'Ń ṣí Ìlú',
    refuel: 'Ra Epo',
    repair: 'Tún Keke Ṣe',
    cancelFare: 'Fagilé Irìn',
    waiting: 'Ń dúró',
    dropoff: 'Sọ́ kalẹ̀',
    pickUpHint: 'Tẹ̀lé ọfà wúrà lọ sí ọ̀dọ̀ èrò tó ń juwọ́',
    slowDownHint: 'Dín eré kù nínú òrùka wúrà láti gbé wọn.',
    day: 'Ọjọ́',
    level: 'Ìpele',
    wallet: 'Àpò Owó',
    score: 'Àmì',
    runEarned: 'Owó Irìn',
    trips: 'Irìn-àjò',
    distance: 'Ìjìnnà',
    language: 'Èdè',
    graphics: 'Àwòrán',
    timeOfDay: 'Àkókò Ọjọ́',
    cameraView: 'Kámẹ́rà',
    resetCareer: 'Tún Ètò Ṣe',
    confirmReset: 'Jẹ́rìí sí Ìtúnṣe',
    cancel: 'Fagilé',
    playAgain: 'Wà Lẹ́ẹ̀kan Sì',
    towRecover: 'Fa Keke & Epo',
    outOfFuel: 'Epo Ti Tán',
    wrecked: 'Keke Ti Bàjẹ́',
    timeUp: 'Àkókò Ti Pé',
    runComplete: 'Irìn Ti Parí',
    greetingMorning: 'Ẹ kú àárọ̀, ọ̀gá Keke!',
    greetingThanks: 'Ẹ ṣé gan-an, ẹ rìn dáadáa!',
    greetingWelcome: 'Ẹ káàbọ̀ sí Kano!',
    paxRequests: [
      'Ọ̀gá Keke! Ṣé ẹ lọ sí {dest}?',
      'Dúró díẹ̀ — {dest}, èló ni?',
      'Ẹ jọ̀wọ́ gbé mi lọ sí {dest}!',
      'Keke! {dest} kíákíá!',
    ],
  },
  ig: {
    appName: 'Kano Run',
    tagline: 'Chịkwaa okporo ụzọ Kano n’ime Keke.',
    subtitle: 'Rụọ ọrụ site n’ụtụtụ Mai Shayi ruo abalị, lekọta ezinụlọ gị, nwee Keke nke gị.',
    startDriving: 'Malite Ịkwọ',
    selectRoute: 'Họrọ Ụzọ',
    gameModes: 'Ụdị Egwuregwu',
    routes: 'Ụzọ',
    garage: 'Gareji',
    rewards: 'Ụgwọ Ọrụ',
    shop: 'Ụlọ Ahịa',
    settings: 'Ntọala',
    lifeMode: 'Ndụ Kano',
    diagnostics: 'Nnyocha Sistemụ',
    guide: 'Ntuziaka',
    pause: 'Kwụsịtụ',
    paused: 'A Kwụsịrị',
    resume: 'Gaa n’ihu',
    restart: 'Malite Ọzọ',
    backToTitle: 'Laghachi Azụ',
    loadingCity: 'Na-ebudata Obodo',
    refuel: 'Tụnye Mmanụ',
    repair: 'Rụzie Keke',
    cancelFare: 'Kagbuo Njem',
    waiting: 'Na-echere',
    dropoff: 'Wepụta Ndị Njem',
    pickUpHint: 'Soro akụ edo edo gaa ebe onye njem na-efegharị aka',
    slowDownHint: 'Belata ọsọ n’ime mgbanaka ọla edo iji buru ha.',
    day: 'Ụbọchị',
    level: 'Ọkwa',
    wallet: 'Akpa Ego',
    score: 'Akara',
    runEarned: 'Ego Njem',
    trips: 'Njem',
    distance: 'Anya',
    language: 'Asụsụ',
    graphics: 'Ogo Ihe Nlere',
    timeOfDay: 'Oge Ụbọchị',
    cameraView: 'Igwefoto',
    resetCareer: 'Hichapụ Nke Mbụ',
    confirmReset: 'Kwenye Nhichapụ',
    cancel: 'Kagbuo',
    playAgain: 'Kwọọ Ọzọ',
    towRecover: 'Dọrọ & Mmanụ',
    outOfFuel: 'Mmanụ Agwụla',
    wrecked: 'Keke Emebiela',
    timeUp: 'Oge Agwụla',
    runComplete: 'Njem Emechaala',
    greetingMorning: 'Ụtụtụ ọma, ọkwa Keke!',
    greetingThanks: 'Daalụ nke ukwuu, njem ọma!',
    greetingWelcome: 'Nnọọ na Kano!',
    paxRequests: [
      'Oga Keke! Ị na-aga {dest}?',
      'Kwụsị ntakịrị — {dest}, ego ole?',
      'Biko buru m gaa {dest}!',
      'Keke! {dest} ngwa ngwa!',
    ],
  },
};

export function getTranslations(lang: LanguageCode | undefined): TranslationBundle {
  return I18N[lang || 'en'] || I18N.en;
}

export function formatPaxHoller(lang: LanguageCode | undefined, dest: string, seed = 0): string {
  const list = getTranslations(lang).paxRequests;
  const tpl = list[Math.abs(seed) % list.length] || list[0];
  return tpl.replace('{dest}', dest);
}
