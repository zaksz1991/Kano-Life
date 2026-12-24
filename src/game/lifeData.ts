import { LifeScenario } from './types';

export interface StreetFoodItem {
  id: string;
  name: string;
  place: string;
  cost: number;
  energyGain: number;
  moodGain: number;
  description: string;
}

export const STREET_FOOD_MENU: StreetFoodItem[] = [
  {
    id: 'mai-shayi',
    name: 'Tea, Bread & Egg',
    place: 'Mai Shayi Stand',
    cost: 250,
    energyGain: 28,
    moodGain: 8,
    description: 'Hot spiced shayi with indomie or toasted bread to kick off morning rush.',
  },
  {
    id: 'masa',
    name: 'Masa & Miyar Taushe',
    place: 'Kofar Nassarawa',
    cost: 400,
    energyGain: 45,
    moodGain: 14,
    description: 'Soft golden rice cakes with rich pumpkin stew for long afternoon shifts.',
  },
  {
    id: 'tuwo',
    name: 'Tuwo Shinkafa',
    place: 'Kurmi Bukka',
    cost: 600,
    energyGain: 68,
    moodGain: 18,
    description: 'Proper home-style Kano meal that restores full hustle stamina.',
  },
  {
    id: 'suya',
    name: 'Tsire & Kunu',
    place: 'Sabon Gari Evening',
    cost: 500,
    energyGain: 40,
    moodGain: 26,
    description: 'Smoky evening suya skewers paired with chilled millet kunu for morale.',
  },
  {
    id: 'park-rest',
    name: 'Shade Rest under Neem',
    place: 'Motor Park',
    cost: 0,
    energyGain: 20,
    moodGain: 10,
    description: 'Park quietly for 20 minutes between trips and catch your breath for free.',
  },
];

export const DAILY_OBLIGATIONS = {
  familyCefane: 750,
  adashiContribution: 1000,
  adashiTargetDays: 5,
  adashiBonus: 1200,
  hirePurchaseInstallment: 1500,
  starterKekeTotal: 18000,
  karotaPermitCost: 2200,
};

export const CAREER_TITLES = [
  { minLevel: 1, title: 'Yaron Gari (Apprentice)', perk: 'Learning the Kano routes' },
  { minLevel: 2, title: 'Street Hustler', perk: 'Faster local word-of-mouth fares' },
  { minLevel: 4, title: 'Trusted Mai Keke', perk: 'Steady Sabon Gari & GRA regulars' },
  { minLevel: 6, title: 'Union Senior', perk: 'Higher tip respect across Kano' },
  { minLevel: 9, title: 'Fleet Boss (Alhaji)', perk: 'Respected transport entrepreneur' },
];

export function getCareerTitle(level: number): { title: string; perk: string } {
  let current = CAREER_TITLES[0];
  for (const item of CAREER_TITLES) {
    if (level >= item.minLevel) current = item;
  }
  return current;
}

export const KANO_LIFE_SCENARIOS: LifeScenario[] = [
  {
    id: 'karota-check',
    category: 'KAROTA',
    hausaTag: 'Tsaida Mota',
    title: 'KAROTA Checkpoint Ahead',
    description: 'Officers wave your Keke over near Kofar Nassarawa to inspect your route permit, vest, and papers.',
    choices: [
      {
        id: 'show-permit',
        label: 'Show Official Permit',
        hint: 'Requires road permit',
        requiresPermit: true,
        effect: { respect: 10, mood: 8, xp: 35 },
        outcomeText: 'Your papers are clean! Officers smile and wave you straight through.',
      },
      {
        id: 'pay-fine',
        label: 'Pay On-Spot Fine',
        hint: '−₦600 · −5 Mood',
        requiresCash: 600,
        effect: { cash: -600, mood: -5, expenseKey: 'fines' },
        outcomeText: 'Receipt issued. Time to get that road permit inside Life & Hustle.',
      },
      {
        id: 'plead',
        label: 'Politely Explain Hustle',
        hint: 'Risk warning or −₦350',
        effect: { cash: -350, respect: 2, mood: -8, expenseKey: 'fines' },
        outcomeText: 'They let you go with a stern reminder and a reduced settlement.',
      },
    ],
  },
  {
    id: 'ciniki-kurmi',
    category: 'Passenger',
    hausaTag: 'Ciniki',
    title: 'Market Haggling at Kurmi',
    description: 'A fabric trader carrying two heavy bags offers ₦250 instead of ₦450 and promises to call you for weekly deliveries.',
    choices: [
      {
        id: 'accept-deal',
        label: 'Accept Friendly Price',
        hint: '+₦250 · +12 Respect · +40 XP',
        effect: { cash: 250, respect: 12, mood: 6, xp: 40 },
        outcomeText: 'She blesses your hustle and hands you her phone number for steady trips.',
      },
      {
        id: 'counter-offer',
        label: 'Meet in the Middle',
        hint: '+₦380 · +4 Respect',
        effect: { cash: 380, respect: 4, xp: 25 },
        outcomeText: 'Fair Kano bargaining—both of you smile and load the bags.',
      },
      {
        id: 'decline',
        label: 'Pass for Better Fare',
        hint: '+5 Energy · −2 Respect',
        effect: { energy: 5, respect: -2 },
        outcomeText: 'You save your tank for the next rush-hour passenger.',
      },
    ],
  },
  {
    id: 'fuel-scarcity',
    category: 'Economy',
    hausaTag: 'Karancin Mai',
    title: 'Sudden Fuel Queue!',
    description: 'Rumors of a delayed tanker have caused long lines at the station. A roadside vendor offers jerrycan fuel (*Bakar Kasuwa*).',
    choices: [
      {
        id: 'buy-jerrycan',
        label: 'Buy Black-Market Jerrycan',
        hint: '−₦950 · +32% Fuel',
        requiresCash: 950,
        effect: { cash: -950, fuel: 32, expenseKey: 'fuel', mood: -4 },
        outcomeText: 'Painful price, but you stay on the road earning while others queue!',
      },
      {
        id: 'wait-queue',
        label: 'Wait in Station Line',
        hint: '−₦450 · −16 Energy · +28% Fuel',
        requiresCash: 450,
        effect: { cash: -450, energy: -16, fuel: 28, expenseKey: 'fuel' },
        outcomeText: 'Two sweaty hours later, you finally get fair pump fuel.',
      },
      {
        id: 'stretch-tank',
        label: 'Drive Gently on Reserve',
        hint: 'Save cash · −6 Mood',
        effect: { mood: -6 },
        outcomeText: 'You keep one nervous eye on the needle and coast down hills.',
      },
    ],
  },
  {
    id: 'puncture-vulcanizer',
    category: 'Street',
    hausaTag: 'Batu / Puncture',
    title: 'Rear Tire Goes Flat!',
    description: 'A sharp bolt near Bompai catches your rear wheel. A friendly *Mai Vulcanizer* waves from under a tree.',
    choices: [
      {
        id: 'quick-patch',
        label: 'Full Tube Patch & Check',
        hint: '−₦500 · +18% Body · +20 XP',
        requiresCash: 500,
        effect: { cash: -500, health: 18, xp: 20, expenseKey: 'repairs' },
        outcomeText: 'Back on three sturdy wheels in ten minutes flat.',
      },
      {
        id: 'cheap-plug',
        label: 'Quick Roadside Plug',
        hint: '−₦250 · −5 Energy',
        requiresCash: 250,
        effect: { cash: -250, health: 6, energy: -5, expenseKey: 'repairs' },
        outcomeText: 'It holds for now, though you should visit Mai Gyara soon.',
      },
      {
        id: 'push-limp',
        label: 'Fix It Yourself Slowly',
        hint: '−22 Energy · −8% Body',
        effect: { energy: -22, health: -8, mood: -6 },
        outcomeText: 'Exhausting work in the Sahel sun, but you kept your cash intact.',
      },
    ],
  },
  {
    id: 'family-call',
    category: 'Family',
    hausaTag: 'Kiran Gida',
    title: 'Phone Call from Home',
    description: "Your younger brother calls: Mama needs extra *Cefane* for dinner and a school textbook before tomorrow's class.",
    choices: [
      {
        id: 'send-full',
        label: 'Send ₦900 via Transfer',
        hint: '−₦900 · +20 Mood · +14 Respect',
        requiresCash: 900,
        effect: { cash: -900, mood: 20, respect: 14, xp: 45, expenseKey: 'family' },
        outcomeText: "Mama's prayer (*Addu'a*) warms your heart for the rest of the shift.",
      },
      {
        id: 'send-half',
        label: 'Send ₦450 Now',
        hint: '−₦450 · +8 Mood · +5 Respect',
        requiresCash: 450,
        effect: { cash: -450, mood: 8, respect: 5, expenseKey: 'family' },
        outcomeText: 'You promise to bring the rest after evening rush hour.',
      },
      {
        id: 'promise-later',
        label: 'Promise After Tonight',
        hint: '−10 Mood',
        effect: { mood: -10 },
        outcomeText: 'You tighten your grip on the handlebar and push harder for fares.',
      },
    ],
  },
  {
    id: 'kindness-elder',
    category: 'Community',
    hausaTag: 'Taimako',
    title: 'Baba Forgot His Wallet',
    description: 'An elderly man outside the Emirate Mosque realizes he left his fare money at home before Jumu’ah prayers.',
    choices: [
      {
        id: 'free-ride',
        label: 'Give Free Ride with Respect',
        hint: '+22 Respect · +18 Mood · +60 XP',
        effect: { respect: 22, mood: 18, energy: -4, xp: 60 },
        outcomeText: 'He places a hand on your shoulder and prays for your protection on Kano roads.',
      },
      {
        id: 'drop-nearby',
        label: 'Drop Him Halfway',
        hint: '+6 Respect · +5 Mood',
        effect: { respect: 6, mood: 5, xp: 20 },
        outcomeText: 'He thanks you kindly for helping him closer to home.',
      },
    ],
  },
  {
    id: 'biki-wedding',
    category: 'Community',
    hausaTag: 'Biki / Sunan',
    title: "Neighbor's Naming Ceremony",
    description: "Your friend's baby naming (*Suna*) is happening this evening. Contributing *Gudunmawa* keeps your community bond strong.",
    choices: [
      {
        id: 'contribute-big',
        label: 'Contribute ₦700 & Stop By',
        hint: '−₦700 · +22 Mood · +15 Respect',
        requiresCash: 700,
        effect: { cash: -700, mood: 22, respect: 15, xp: 40, expenseKey: 'family' },
        outcomeText: 'Everyone cheers your success and introduces you to new regular riders.',
      },
      {
        id: 'send-greeting',
        label: 'Send ₦300 with a Rider',
        hint: '−₦300 · +8 Mood · +6 Respect',
        requiresCash: 300,
        effect: { cash: -300, mood: 8, respect: 6, expenseKey: 'family' },
        outcomeText: 'Thoughtful gesture while you keep chasing your daily target.',
      },
      {
        id: 'skip-work',
        label: 'Stay on the Road',
        hint: '−5 Respect · −4 Mood',
        effect: { respect: -5, mood: -4 },
        outcomeText: 'Hard work pays the bills, even when it feels lonely.',
      },
    ],
  },
  {
    id: 'adashi-call',
    category: 'Economy',
    hausaTag: 'Adashi / Esusu',
    title: 'Adashi Secretary Calls',
    description: 'The weekly Keke drivers cooperative (*Adashi*) is collecting today’s ₦1,000 share toward your big lump-sum payout.',
    choices: [
      {
        id: 'pay-adashi',
        label: 'Deposit ₦1,000 Share',
        hint: '−₦1,000 · +1 Adashi Day',
        requiresCash: 1000,
        effect: { cash: -1000, mood: 10, respect: 8, xp: 30, payAdashi: true, expenseKey: 'savings' },
        outcomeText: 'Logged in the cooperative ledger! Stay steady for your payout bonus.',
      },
      {
        id: 'skip-round',
        label: 'Skip Until Tomorrow',
        hint: 'Keep cash handy',
        effect: { mood: -2 },
        outcomeText: 'You can always pay your Adashi share inside the Life & Hustle panel.',
      },
    ],
  },
  {
    id: 'harmattan-surge',
    category: 'Street',
    hausaTag: 'Hazin Harmattan',
    title: 'Evening Harmattan Rush!',
    description: 'Golden dust sweeps down Zoo Road and office workers are paying extra to get home quickly out of the breeze.',
    choices: [
      {
        id: 'take-charter',
        label: 'Grab Express Charter',
        hint: '+₦850 · −12 Energy · −6% Fuel',
        effect: { cash: 850, energy: -12, fuel: -6, xp: 55 },
        outcomeText: 'Clean VIP drop-off! The passengers even tip you extra.',
      },
      {
        id: 'pace-self',
        label: 'Stick to Short Local Drops',
        hint: '+₦400 · −4 Energy',
        effect: { cash: 400, energy: -4, mood: 4, xp: 25 },
        outcomeText: 'Safe, steady earnings without burning your reserves.',
      },
    ],
  },
  {
    id: 'student-fare',
    category: 'Passenger',
    hausaTag: 'Dalibi',
    title: 'University Student Running Late',
    description: 'A Bayero University student waves frantically—exam starts in 15 minutes and they promise a generous bonus if you make it.',
    choices: [
      {
        id: 'rush-exam',
        label: 'Weave Fast Through Traffic',
        hint: '+₦700 · −10 Energy · −4% Body',
        effect: { cash: 700, energy: -10, health: -4, respect: 10, xp: 50 },
        outcomeText: 'You drop them right at the gate with 3 minutes to spare! Huge relief.',
      },
      {
        id: 'steady-drive',
        label: 'Take Safe Route',
        hint: '+₦420 · +6 Mood',
        effect: { cash: 420, mood: 6, xp: 30 },
        outcomeText: 'Smooth and safe delivery—zero scratches on your keke.',
      },
    ],
  },
];
