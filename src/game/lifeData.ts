import {
  DriverTraitId,
  EverydayInteraction,
  HealthStatus,
  LifeScenario,
  SocialStory,
} from './types';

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
    id: 'pure-water',
    name: 'Pure Water Sachet',
    place: 'Traffic Hawker',
    cost: 50,
    energyGain: 8,
    moodGain: 4,
    description: 'Ice-cold sachet of water right through the window during midday Sahel heat.',
  },
  {
    id: 'zobo-dates',
    name: 'Chilled Zobo & Dates',
    place: 'Sabon Gari Corner',
    cost: 150,
    energyGain: 16,
    moodGain: 10,
    description: 'Refreshing hibiscus drink with sweet Dabino dates for quick afternoon fuel.',
  },
  {
    id: 'awara-kuli',
    name: 'Awara & Kuli-Kuli',
    place: 'Kurmi Roadside',
    cost: 200,
    energyGain: 22,
    moodGain: 9,
    description: 'Crispy fried tofu with spiced groundnut cake to keep you sharp on tight routes.',
  },
  {
    id: 'rufaidah-fura',
    name: 'Rufaidah Yoghurt & Fura',
    place: 'Rufaidah Depot',
    cost: 350,
    energyGain: 34,
    moodGain: 18,
    description: 'Famous Kano chilled fura da nono — cools the head and restores hustle energy.',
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

export interface DriveSnackItem {
  id: string;
  name: string;
  hausa: string;
  cost: number;
  energyGain: number;
  moodGain: number;
  coolBonus: number;
}

export const DRIVE_SNACKS: DriveSnackItem[] = [
  { id: 'pure-water', name: 'Pure Water', hausa: 'Ruwan Leda', cost: 50, energyGain: 10, moodGain: 5, coolBonus: 4 },
  { id: 'sugarcane', name: 'Sugarcane', hausa: 'Rake', cost: 150, energyGain: 18, moodGain: 10, coolBonus: 6 },
  { id: 'groundnuts', name: 'Groundnuts', hausa: 'Gyaɗa', cost: 100, energyGain: 16, moodGain: 7, coolBonus: 0 },
  { id: 'roasted-corn', name: 'Roasted Corn', hausa: 'Masara', cost: 200, energyGain: 24, moodGain: 12, coolBonus: 0 },
  { id: 'biscuit', name: 'Biscuit', hausa: 'Biskit', cost: 100, energyGain: 14, moodGain: 6, coolBonus: 0 },
  { id: 'chewing-gum', name: 'Chewing Gum', hausa: 'Cingam', cost: 50, energyGain: 8, moodGain: 9, coolBonus: 2 },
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
    id: 'short-change-500',
    category: 'Passenger',
    hausaTag: 'Canji ₦500',
    title: 'The ₦500 Short-Change Dispute',
    description: 'In heavy gridlock a passenger hands over a torn ₦500 note claiming it is fine. Arguing blocks the lane and draws KAROTA eyes.',
    choices: [
      {
        id: 'absorb-loss',
        label: 'Absorb Loss & Move On',
        hint: '−₦500 · +10 Respect · +30 XP',
        effect: { cash: -500, respect: 10, mood: -4, xp: 30 },
        outcomeText: 'Lane stays clear and surrounding riders applaud your maturity.',
      },
      {
        id: 'polite-split',
        label: 'Split Half Calmly',
        hint: '−₦250 · +5 Respect',
        effect: { cash: -250, respect: 5, xp: 20 },
        outcomeText: 'Fair compromise! No traffic jam, no enforcement whistle.',
      },
      {
        id: 'argue-lane',
        label: 'Argue for Full Note',
        hint: 'Save cash · −10 Mood · −4 Respect',
        effect: { mood: -10, respect: -4, energy: -8 },
        outcomeText: 'Horn blasts erupt behind you and stress spikes before they swap the note.',
      },
    ],
  },
  {
    id: 'levy-receipt-check',
    category: 'Taskforce',
    hausaTag: 'Takardar Biya',
    title: 'Receipt / Park Levy Check',
    description: 'A union desk officer flags your Keke demanding proof of today’s clearance receipt before entering the market park.',
    choices: [
      {
        id: 'show-clearance',
        label: 'Verify Official Receipt',
        hint: 'Requires road permit · +12 Respect',
        requiresPermit: true,
        effect: { respect: 12, mood: 8, xp: 40 },
        outcomeText: 'Clean paperwork! They wave you straight into the front queue.',
      },
      {
        id: 'contest-calmly',
        label: 'Contest Invalid Demand',
        hint: '−₦200 settlement · +6 Respect',
        effect: { cash: -200, respect: 6, xp: 25, expenseKey: 'fines' },
        outcomeText: 'Firm and polite tone wins a proper printed ticket at the lower rate.',
      },
      {
        id: 'pay-levy',
        label: 'Pay Park Levy Now',
        hint: '−₦450 · Saves time',
        requiresCash: 450,
        effect: { cash: -450, expenseKey: 'fines', energy: 4 },
        outcomeText: 'Paid and moving quickly while the rush queue still pays high.',
      },
    ],
  },
  {
    id: 'medical-dash',
    category: 'Passenger',
    hausaTag: 'Gaggawa',
    title: 'Passenger Medical Dash',
    description: 'A worried mother needs to reach the clinic before traffic locks up near Zoo Road. High urgency, zero room for reckless crashes.',
    choices: [
      {
        id: 'smooth-urgent',
        label: 'Clean Urgent Run',
        hint: '+₦900 · −12 Energy · +14 Respect',
        effect: { cash: 900, energy: -12, respect: 14, mood: 12, xp: 55 },
        outcomeText: 'You weave smoothly through legal lanes and reach the clinic gate in time!',
      },
      {
        id: 'free-mercy',
        label: 'Take Her Free of Charge',
        hint: '+22 Respect · +18 Mood · +60 XP',
        effect: { respect: 22, mood: 18, energy: -10, xp: 60 },
        outcomeText: 'She prays deeply for your family and nearby riders remember your kindness.',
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
  {
    id: 'yoruba-owambe',
    category: 'Passenger',
    hausaTag: 'Owambe · Ẹ Káàbọ̀',
    title: 'Weekend Owambe Charter',
    description: 'A stylish Yoruba family dressed in matching Aso-Ebi needs an urgent smooth ride to a wedding reception in Nassarawa GRA.',
    choices: [
      {
        id: 'vip-care',
        label: 'Drive Smooth & Steady',
        hint: '+₦900 · +16 Mood · +50 XP',
        effect: { cash: 900, mood: 16, respect: 10, energy: -6, xp: 50 },
        outcomeText: 'Oṣé gan! They spray your dashboard with extra cash tips for keeping their lace spotless.',
      },
      {
        id: 'express-dash',
        label: 'Take Shortcut Fast',
        hint: '+₦650 · −10 Energy · −4% Body',
        effect: { cash: 650, energy: -10, health: -4, xp: 35 },
        outcomeText: 'You make it right as the talking drums kick off!',
      },
    ],
  },
  {
    id: 'igbo-trader-cargo',
    category: 'Economy',
    hausaTag: 'Nnọọ · Ahia',
    title: 'Sabon Gari Spare-Parts Run',
    description: 'An Igbo shop owner near Sabon Gari offers a lucrative double-trip delivering motorcycle spare parts before shops close.',
    choices: [
      {
        id: 'full-delivery',
        label: 'Load Heavy Carton & Go',
        hint: '+₦1,050 · −14 Energy · −7% Fuel',
        effect: { cash: 1050, energy: -14, fuel: -7, respect: 12, xp: 60 },
        outcomeText: 'Daalụ nwanne! Paid instant transfer and invited back for tomorrow’s morning restock.',
      },
      {
        id: 'single-drop',
        label: 'Take Light Half-Load',
        hint: '+₦550 · −5 Energy',
        effect: { cash: 550, energy: -5, xp: 30 },
        outcomeText: 'Easy extra earnings without stressing your rear suspension.',
      },
    ],
  },
  {
    id: 'phone-snatchers-stop',
    category: 'Security',
    hausaTag: 'Yan Kwacen Waya',
    title: 'Phone Snatchers at Traffic Stop!',
    description: 'Traffic slows to a crawl at a red light near Sabon Gari. Two boys rush toward your open side frame eyeing your passenger’s phone!',
    choices: [
      {
        id: 'honk-and-pull',
        label: 'Blast Horn & Pull Forward Safely',
        hint: '+₦450 Tip · +18 Respect · +55 XP',
        effect: { cash: 450, respect: 18, energy: -8, mood: 8, xp: 55 },
        outcomeText: 'Your loud horn turns every head on the street and sends them running! Passenger blesses you with a huge tip.',
      },
      {
        id: 'alert-marshals',
        label: 'Flag Anti-Snatching Marshals',
        hint: '+₦300 · +22 Respect · +60 XP',
        effect: { cash: 300, respect: 22, mood: 12, xp: 60 },
        outcomeText: 'Nearby Kano security marshals step in fast and secure the junction.',
      },
      {
        id: 'shield-pax',
        label: 'Warn Passenger to Hide Phone',
        hint: '−5 Mood · +10 Respect',
        effect: { respect: 10, mood: -5, xp: 30 },
        outcomeText: 'Close call! Your passenger slips the phone deep into their bag before the light turns green.',
      },
    ],
  },
  {
    id: 'hisbah-advisory',
    category: 'Hisbah',
    hausaTag: 'Hukumar Hisbah',
    title: 'Hisbah Evening Patrol Check',
    description: 'Hisbah Board officials politely wave your Keke down near Kofar Nassarawa during dusk patrol, checking community order and assisting a stranded traveler.',
    choices: [
      {
        id: 'respectful-help',
        label: 'Greet Politely & Offer Lift to Traveler',
        hint: '+24 Respect · +15 Mood · +60 XP',
        effect: { respect: 24, mood: 15, energy: -6, xp: 60 },
        outcomeText: 'Subhanallah, great character! The Hisbah officer commends your humility and prays for your daily hustle.',
      },
      {
        id: 'calm-clearance',
        label: 'Show Respect & Keep Moving',
        hint: '+8 Respect · +25 XP',
        effect: { respect: 8, mood: 5, xp: 25 },
        outcomeText: 'Clean interaction—your conduct reflects the true Kano spirit.',
      },
    ],
  },
  {
    id: 'bajallabe-taskforce',
    category: 'Taskforce',
    hausaTag: 'Bajallabe Alert',
    title: 'Multi-Agency Taskforce Operation in Bajallabe',
    description: 'BREAKING: The Kano State Multi-Agency Taskforce on Drug Abuse and Illicit Trafficking, led by Barrister Muhuyi Magaji Rimingado Esq., has intercepted a vehicle loaded with illicit drugs in Bajallabe, Kano, meant for distribution to the public. Officers are routing traffic cleanly around the cordoned scene.',
    choices: [
      {
        id: 'cooperate-report',
        label: 'Cooperate & Praise Community Vigilance',
        hint: '+₦500 Reward · +28 Respect · +75 XP',
        effect: { cash: 500, respect: 28, mood: 18, xp: 75 },
        outcomeText: 'Taskforce thanks law-abiding Keke operators and Bajallabe residents for standing strong against illicit drugs.',
      },
      {
        id: 'detour-smooth',
        label: 'Take Smooth Detour Around Checkpoint',
        hint: '−4% Fuel · +10 Respect · +35 XP',
        effect: { fuel: -4, respect: 10, xp: 35 },
        outcomeText: 'You keep your passenger safe and calm while listening to the full briefing on Freedom Radio 99.5 FM.',
      },
    ],
  },
  {
    id: 'battery-starter-fault',
    category: 'Street',
    hausaTag: 'Matsalar Baturi',
    title: 'Starter Coughs & Dies at Junction',
    description: 'Your Keke refuses to crank back on after letting a passenger down near Bata Junction. Horns are building fast behind you.',
    choices: [
      {
        id: 'call-electrician',
        label: 'Call Rewire (Auto-Electrician)',
        hint: '−₦650 · +14% Body · +25 XP',
        requiresCash: 650,
        effect: { cash: -650, health: 14, xp: 25, expenseKey: 'repairs' },
        outcomeText: 'Tight battery terminal and fresh wire crimp—your Keke purrs back to life.',
      },
      {
        id: 'push-start',
        label: 'Ask Fellow Drivers to Push-Start',
        hint: '−14 Energy · +6 Respect',
        effect: { energy: -14, respect: 6, mood: -4 },
        outcomeText: 'Brotherhood saves the day! Three Keke riders push you right into second gear.',
      },
    ],
  },
  {
    id: 'flooded-gutter-rain',
    category: 'Street',
    hausaTag: 'Ambaliyar Ruwa',
    title: 'Heavy Downpour at Sabon Gari',
    description: 'Sudden evening rain floods a wide stretch of road. Water rises past wheel hubs and passengers offer extra to cross carefully.',
    choices: [
      {
        id: 'brave-slowly',
        label: 'Crawl Through in First Gear',
        hint: '+₦750 · −8% Body · −10 Energy',
        effect: { cash: 750, health: -8, energy: -10, xp: 45 },
        outcomeText: 'Steady hands kept water out of the plug—big sigh of relief and fat fare!',
      },
      {
        id: 'wait-rain',
        label: 'Shelter Under Flyover',
        hint: '−4 Energy · +8 Mood',
        effect: { energy: 4, mood: 8 },
        outcomeText: 'Dry engine, warm chat with fellow drivers until the runoff drains.',
      },
    ],
  },
  {
    id: 'union-daily-dues',
    category: 'Economy',
    hausaTag: 'Kudin Kungiyar',
    title: 'Keke Union Daily Dues',
    description: 'The branch chairman at the motor park collects the daily ₦250 union ticket to keep loading stands orderly.',
    choices: [
      {
        id: 'pay-union',
        label: 'Pay ₦250 Union Ticket',
        hint: '−₦250 · +10 Respect · +25 XP',
        requiresCash: 250,
        effect: { cash: -250, respect: 10, mood: 4, xp: 25, expenseKey: 'fines' },
        outcomeText: 'Union sticker logged cleanly—prime loading spot right by the front rank!',
      },
      {
        id: 'defer-union',
        label: 'Promise After Next Two Trips',
        hint: '−4 Respect · −3 Mood',
        effect: { respect: -4, mood: -3 },
        outcomeText: 'They note your plate number with a fair warning to settle before dusk.',
      },
    ],
  },
  {
    id: 'oil-change-reminder',
    category: 'Economy',
    hausaTag: 'Canjin Mai Injin',
    title: 'Engine Oil Getting Dark',
    description: 'Your trusted Mai Gyara spots dark smoke from the exhaust and advises an oil change before your piston seizes.',
    choices: [
      {
        id: 'fresh-oil',
        label: 'Fresh Engine Oil & Plug',
        hint: '−₦700 · +24% Body · +35 XP',
        requiresCash: 700,
        effect: { cash: -700, health: 24, mood: 8, xp: 35, expenseKey: 'repairs' },
        outcomeText: 'Smooth idle, cooler engine, and noticeably better fuel economy!',
      },
      {
        id: 'top-up-only',
        label: 'Top Up Cheaply for Now',
        hint: '−₦250 · +6% Body',
        requiresCash: 250,
        effect: { cash: -250, health: 6, expenseKey: 'repairs' },
        outcomeText: 'Buys you another day or two before a full service.',
      },
    ],
  },
  {
    id: 'generator-phone-charge',
    category: 'Family',
    hausaTag: 'Cajin Waya / NEPA',
    title: 'Low Phone & No Light at Home',
    description: 'NEPA blinked out and your phone is at 8%—you need it alive for passenger transfer alerts and calls from home.',
    choices: [
      {
        id: 'charge-station',
        label: 'Pay ₦200 Charging Booth + Petrol',
        hint: '−₦200 · +10 Mood · +15 XP',
        requiresCash: 200,
        effect: { cash: -200, mood: 10, xp: 15, expenseKey: 'family' },
        outcomeText: 'Phone back at 95% and you catch a late evening airport charter call!',
      },
      {
        id: 'save-data',
        label: 'Switch Phone to Airplane Mode',
        hint: 'Keep cash · −6 Mood',
        effect: { mood: -6 },
        outcomeText: 'Saved ₦200, though you miss a few regular transfer alerts tonight.',
      },
    ],
  },
];

export interface KanoRadioStation {
  id: string;
  name: string;
  frequency: string;
  tagline: string;
  accentHex: string;
  tempoBpm: number;
  bassNote: number;
  audioUrl: string;
  bulletins: string[];
}

export const KANO_RADIO_STATIONS: KanoRadioStation[] = [
  {
    id: 'freedom',
    name: 'Freedom Radio',
    frequency: '99.5 FM',
    tagline: 'Muryar Jama’a · Kano News',
    accentHex: '#10b981',
    tempoBpm: 98,
    bassNote: 110,
    audioUrl: '/assets/models/audio/freedom.mp3',
    bulletins: [
      'BREAKING: Muhuyi Magaji Rimingado Esq. Committee intercepts vehicle loaded with illicit drugs in Bajallabe, Kano.',
      'Kano Multi-Agency Taskforce commends Bajallabe residents for vigilance against drug trafficking.',
      'Traffic update: Heavy evening flow along Zoo Road Flyover and Sabon Gari Market.',
      'Weather: Warm Harmattan breeze sweeping across Dala Hill & Kofar Nassarawa today.',
    ],
  },
  {
    id: 'radio-kano',
    name: 'Radio Kano',
    frequency: '89.3 FM',
    tagline: 'Tashar Al’umma · Heritage',
    accentHex: '#eab308',
    tempoBpm: 104,
    bassNote: 116.5,
    audioUrl: '/assets/models/audio/radio-kano.mp3',
    bulletins: [
      'Kurmi Market traders report lively weekend textile demand near Emir’s Palace.',
      'Safe driving reminder: Hold your phone tight at red lights — watch out for snatchers.',
      'Kano drivers applaud smooth surface flow over Zoo Road bridge during rush hour.',
    ],
  },
  {
    id: 'rahama',
    name: 'Rahama Radio',
    frequency: '97.3 FM',
    tagline: 'Community Gist & Adashi',
    accentHex: '#38bdf8',
    tempoBpm: 102,
    bassNote: 98,
    audioUrl: '/assets/models/audio/rahama.mp3',
    bulletins: [
      'Call-in Gist: How much are you saving in your weekly Adashi cooperative today?',
      'Hisbah Board urges calm, courteous conduct across evening commercial corridors.',
      'Sabon Gari spare-parts hub busy ahead of Saturday travel rush.',
    ],
  },
  {
    id: 'arewa',
    name: 'Arewa Radio',
    frequency: '93.1 FM',
    tagline: 'Northern Classic & KAROTA Alerts',
    accentHex: '#fb923c',
    tempoBpm: 94,
    bassNote: 123.5,
    audioUrl: '/assets/models/audio/arewa.mp3',
    bulletins: [
      'KAROTA advisory: Keep valid route permits ready along Kofar Nassarawa & Bompai.',
      'Evening reminder: Switch headlights on early during dusty Harmattan sunset.',
    ],
  },
  {
    id: 'cool',
    name: 'Cool FM',
    frequency: '96.9 FM',
    tagline: 'Hits & Kano Drive Mix',
    accentHex: '#a855f7',
    tempoBpm: 112,
    bassNote: 130.8,
    audioUrl: '/assets/models/audio/cool.mp3',
    bulletins: [
      'Now spinning: Kano afternoon cruise mix — shoutout to every Mai Adaidaita Sahu!',
    ],
  },
  {
    id: 'wazobia',
    name: 'Wazobia FM',
    frequency: '95.1 FM',
    tagline: 'Pidgin Cruise & Street Vibes',
    accentHex: '#f59e0b',
    tempoBpm: 110,
    bassNote: 130.8,
    audioUrl: '/assets/models/audio/wazobia.mp3',
    bulletins: [
      'How body dey Kano! Make we drive safe and respect KAROTA officers for road!',
    ],
  },
  {
    id: 'ruffneck',
    name: 'RuffNeck FM',
    frequency: '101.1 FM',
    tagline: 'Hassan Zakariya · Official Audio',
    accentHex: '#f43f5e',
    tempoBpm: 108,
    bassNote: 110,
    audioUrl: '/assets/models/audio/ruffneck.mp3',
    bulletins: [
      'RuffNeck Entertainment: ATS Certified CV/Resume, Excel Templates & Graphics — +2348033807856.',
    ],
  },
  {
    id: 'ruffneck-2',
    name: 'RuffNeck Classics',
    frequency: '101.5 FM',
    tagline: 'RuffNeck Ent. · Drive Beats',
    accentHex: '#fb7185',
    tempoBpm: 112,
    bassNote: 116.5,
    audioUrl: '/assets/models/audio/ruffneck-2.mp3',
    bulletins: [
      'Shoutout to every Adaidaita Sahu driver hustling clean across Kano today!',
    ],
  },
  {
    id: 'hausa-radio',
    name: 'Hausa Radio',
    frequency: '90.7 FM',
    tagline: 'Muryar Arewa · Hausa Hits',
    accentHex: '#22c55e',
    tempoBpm: 100,
    bassNote: 110,
    audioUrl: '/assets/models/audio/hausa-radio.mp3',
    bulletins: [
      'Barka da rana Kano! Drive carefully around Kurmi Market & Kofar Ruwa.',
    ],
  },
  {
    id: 'kano-radio',
    name: 'Kano City FM',
    frequency: '88.5 FM',
    tagline: 'Bala Birni · Kano Classics',
    accentHex: '#eab308',
    tempoBpm: 102,
    bassNote: 104,
    audioUrl: '/assets/models/audio/kano-radio.mp3',
    bulletins: [
      'City update: Smooth movement along Zoo Road, Hotoro NNPC flyover & Ahmadu Bello Way.',
    ],
  },
  {
    id: 'kwankwasiyya',
    name: 'Kwankwasiyya FM',
    frequency: '92.5 FM',
    tagline: 'Community Voices · Kano',
    accentHex: '#ef4444',
    tempoBpm: 98,
    bassNote: 110,
    audioUrl: '/assets/models/audio/kwankwasiyya-radio.mp3',
    bulletins: [
      'Respect pedestrians at Kofar Nassarawa red-and-white footbridge crossings.',
    ],
  },
  {
    id: 'igbo-radio',
    name: 'Igbo Radio',
    frequency: '94.3 FM',
    tagline: 'Sabon Gari · Highlife & News',
    accentHex: '#38bdf8',
    tempoBpm: 106,
    bassNote: 123.5,
    audioUrl: '/assets/models/audio/igbo-radio.mp3',
    bulletins: [
      'Nnọọ! Sabon Gari traders gearing up for busy evening market traffic.',
    ],
  },
  {
    id: 'igbo-vibes',
    name: 'Igbo Vibes',
    frequency: '94.7 FM',
    tagline: 'Eastern Cruise · Sabon Gari',
    accentHex: '#0ea5e9',
    tempoBpm: 110,
    bassNote: 130.8,
    audioUrl: '/assets/models/audio/igbo.mp3',
    bulletins: [
      'Daalụ drivers! Keep your headlights bright after sunset on France Road.',
    ],
  },
  {
    id: 'yoruba-radio',
    name: 'Yoruba Radio',
    frequency: '98.1 FM',
    tagline: 'Ẹ Káàbọ̀ · Owambe & Gist',
    accentHex: '#f59e0b',
    tempoBpm: 108,
    bassNote: 116.5,
    audioUrl: '/assets/models/audio/yoruba-radio.mp3',
    bulletins: [
      'Ẹ kú iṣẹ́! Smooth rides for Owambe guests headed to Nassarawa GRA.',
    ],
  },
  {
    id: 'yoruba-classics',
    name: 'Yoruba Classics',
    frequency: '98.5 FM',
    tagline: 'Fuji & Golden Grooves',
    accentHex: '#d97706',
    tempoBpm: 104,
    bassNote: 110,
    audioUrl: '/assets/models/audio/yoruba.mp3',
    bulletins: [
      'Easy cruising beats to keep passengers smiling through Kano traffic.',
    ],
  },
  {
    id: 'nigeria-fm',
    name: 'Nigeria FM',
    frequency: '91.9 FM',
    tagline: 'One Nation · Naija Drive',
    accentHex: '#10b981',
    tempoBpm: 112,
    bassNote: 130.8,
    audioUrl: '/assets/models/audio/nigeria.mp3',
    bulletins: [
      'Hausa, Yoruba & Igbo united on the roads of Kano — drive safe, earn clean!',
    ],
  },
  {
    id: 'muhuyi-daba',
    name: 'Taskforce Anti-Daba',
    frequency: '104.1 FM',
    tagline: 'Muhuyi Magaji · Public Safety',
    accentHex: '#14b8a6',
    tempoBpm: 92,
    bassNote: 98,
    audioUrl: '/assets/models/audio/muhuyi-daba.mp3',
    bulletins: [
      'ALERT: Anti-Daba patrol units active near busy junctions and night spots.',
    ],
  },
  {
    id: 'muhuyi-koyi',
    name: 'Taskforce Briefing',
    frequency: '104.5 FM',
    tagline: 'Public Awareness Broadcast',
    accentHex: '#06b6d4',
    tempoBpm: 94,
    bassNote: 98,
    audioUrl: '/assets/models/audio/muhuyi-koyi.mp3',
    bulletins: [
      'Community safety message: Report phone snatching and illicit activity early.',
    ],
  },
  {
    id: 'muhuyi-kwaya',
    name: 'Anti-Drugs FM',
    frequency: '105.1 FM',
    tagline: 'Kano Multi-Agency Taskforce',
    accentHex: '#2dd4bf',
    tempoBpm: 92,
    bassNote: 104,
    audioUrl: '/assets/models/audio/muhuyi-kwaya.mp3',
    bulletins: [
      'Muhuyi Magaji Rimingado Esq. Committee update: Clean streets, safer youth.',
    ],
  },
  {
    id: 'muhuyi-tauri',
    name: 'Anti-Tauri Patrol',
    frequency: '105.7 FM',
    tagline: 'Street Vigilance & Security',
    accentHex: '#0ea5e9',
    tempoBpm: 96,
    bassNote: 98,
    audioUrl: '/assets/models/audio/muhuyi-tauri.mp3',
    bulletins: [
      'Stay alert at red lights and cooperate with uniformed patrol teams.',
    ],
  },
  {
    id: 'keke-gist',
    name: 'Keke Gist Live',
    frequency: '107.9 FM',
    tagline: 'Passenger Drama & Street Talk',
    accentHex: '#c084fc',
    tempoBpm: 105,
    bassNote: 123.5,
    audioUrl: '/assets/models/audio/keke-argument.mp3',
    bulletins: [
      'Live from the backseat: Price change gist between Kurmi Market and Sabon Gari!',
    ],
  },
];

export const ROADSIDE_HOLLERS = [
  (dest: string) => `Keke! ${dest}! Direct?`,
  (dest: string) => `Mai Adaidaita! Zan tafi ${dest}!`,
  (dest: string) => `Stop small — ${dest}, nawa ne?`,
  (dest: string) => `Oga Keke! ${dest} sharp-sharp!`,
  (dest: string) => `Haba driver, ${dest} please!`,
  (dest: string) => `Keke na! ${dest} ne kawai!`,
];

export const PASSENGER_GIST_LINES: Array<{ speaker: string; line: string }> = [
  { speaker: 'Passenger', line: 'Driver, you hear the Bajallabe news? Muhuyi Magaji committee grab full vehicle of drugs!' },
  { speaker: 'Driver', line: 'Wallahi, I just hear am on Freedom Radio 99.5! Big respect to Bajallabe people.' },
  { speaker: 'Passenger', line: 'Abeg hold your mirror tight — those phone snatchers no dey sleep for traffic stop.' },
  { speaker: 'Driver', line: 'No worry, once light turn red here we go stay sharp and honk loud.' },
  { speaker: 'Passenger', line: 'Kurmi Market price of fabric don change again today, kai!' },
  { speaker: 'Driver', line: 'Na true, and fuel price still dey dance like Harmattan wind.' },
  { speaker: 'Passenger', line: 'At least Zoo Road flyover smooth now, no more burying inside pothole!' },
  { speaker: 'Driver', line: 'Gaskiya! After today’s shift, na straight to Mai Shayi for hot tea & bread.' },
  { speaker: 'Passenger', line: 'My Yoruba friend invite me for Owambe this Saturday — you go carry us?' },
  { speaker: 'Driver', line: 'Anytime! Once road clear and Hisbah greet us well, we dey move.' },
  { speaker: 'Passenger', line: 'My oga in Sabon Gari send me quick-quick before shop close. Daalụ!' },
];

export interface DriverTraitSpec {
  id: DriverTraitId;
  label: string;
  hausa: string;
  description: string;
  accentHex: string;
}

export const DRIVER_TRAITS: DriverTraitSpec[] = [
  { id: 'trustworthy', label: 'Trustworthy', hausa: 'Mai Amana', description: 'Riders trust you with change, phones, and steady weekly errands.', accentHex: '#10b981' },
  { id: 'good-dresser', label: 'Good Dresser', hausa: 'Mai Ado', description: 'Clean kaftan & cap earns warm respect and smart passenger tips.', accentHex: '#f59e0b' },
  { id: 'calm', label: 'Calm & Patient', hausa: 'Mai Haƙuri', description: 'Handles traffic, horns, and road rage with a cool northern head.', accentHex: '#38bdf8' },
  { id: 'introvert', label: 'Introvert', hausa: 'Mai Shiru', description: 'Prefers peaceful drives, quiet breaks, and small close circles.', accentHex: '#a855f7' },
  { id: 'political', label: 'Political', hausa: 'Mai Siyasa', description: 'Follows Kano radio debates, town news, and park rallies closely.', accentHex: '#ef4444' },
  { id: 'romantic', label: 'Many Girlfriends', hausa: 'Mai Soyayya', description: 'Charming social life—requires careful honesty, time, and budget balance.', accentHex: '#ec4899' },
  { id: 'stingy', label: 'Stingy / Tight', hausa: 'Mai Marowanci', description: 'Protects every Naira closely, though friends may notice.', accentHex: '#eab308' },
  { id: 'rough-driver', label: 'Rough Driver', hausa: 'Mai Gudu', description: 'Chases fast rush fares—higher stress and pothole risk if unchecked.', accentHex: '#f97316' },
];

export interface ClinicCareOption {
  id: string;
  name: string;
  place: string;
  cost: number;
  energyGain: number;
  moodGain: number;
  stressCut: number;
  healsTo: HealthStatus;
  description: string;
}

export const CLINIC_CARE_OPTIONS: ClinicCareOption[] = [
  {
    id: 'pharmacy-meds',
    name: 'Pharmacy Medicine (Headache / Fever)',
    place: 'Local Chemist',
    cost: 450,
    energyGain: 22,
    moodGain: 10,
    stressCut: 12,
    healsTo: 'Healthy',
    description: 'Proper prescribed medicine & ORS to ease malaria fever, body pain, or fatigue.',
  },
  {
    id: 'clinic-drip',
    name: 'Doctor Checkup & Treatment',
    place: 'Murtala / Aminu Kano Hospital',
    cost: 1200,
    energyGain: 48,
    moodGain: 22,
    stressCut: 26,
    healsTo: 'Healthy',
    description: 'Full clinic lab check, typhoid/malaria care, and doctor advice for long shifts.',
  },
  {
    id: 'quiet-nap',
    name: 'Quiet Shade Rest & Cool Down',
    place: 'Home / Park Shade',
    cost: 0,
    energyGain: 18,
    moodGain: 10,
    stressCut: 20,
    healsTo: 'Tired',
    description: 'Step away from traffic, breathe deeply, cool road rage, and lower stress for free.',
  },
];

export const PROFILE_PREF_OPTIONS = {
  footballTeams: ['Kano Pillars', 'Enyimba', 'Rangers International', 'Shooting Stars', 'Super Eagles', 'No football interest'],
  musicTastes: ['Hausa music', 'Arewa Hip-Hop', 'Highlife', 'Fuji / Juju', 'Afrobeats', 'No music preference'],
  movieChoices: ['Kannywood drama', 'Nollywood comedy', 'Action films', 'Documentaries', 'No movie preference'],
  religiousTopics: [
    'Hadith, character and everyday conduct',
    'Family responsibility & patience',
    'Honesty in business & hustle',
    'Community kindness & charity',
    'No specific topic',
  ],
  gatheringInterests: [
    'No group preference',
    'Friday mosque lecture',
    'Weekly neighbourhood Tafsir',
    'Youth character circle',
    'Community peace gathering',
  ],
  speakerInterests: [
    'No specific speaker',
    'Local mosque Imam',
    'Community elder',
    'Youth mentor',
    'Radio scholar',
  ],
};

export const EVERYDAY_INTERACTIONS: EverydayInteraction[] = [
  {
    id: 'genuine-apology',
    title: 'Make a genuine apology',
    subtitle: 'Clear the air respectfully with someone you upset.',
    cost: 0,
    moodDelta: 6,
    meters: { trust: 8, respect: 6, anger: -12, resentment: -10, patience: 5 },
    npcId: 'partner',
    npcNote: 'Appreciated your honest apology.',
  },
  {
    id: 'patient-boundary',
    title: 'Set a patient boundary',
    subtitle: 'Protect your peace without shouting or insulting.',
    cost: 0,
    moodDelta: 4,
    meters: { patience: 10, respect: 6, stress: -10, anger: -6 },
    npcId: 'friend',
    npcNote: 'Respected your calm honesty.',
  },
  {
    id: 'help-neighbour',
    title: 'Help a neighbour',
    subtitle: 'Carry heavy market bags or check on an elder.',
    cost: 0,
    energyDelta: -5,
    moodDelta: 10,
    respectDelta: 8,
    meters: { neighbourTrust: 12, compassion: 8, respect: 7, joy: 6 },
    npcId: 'neighbour',
    npcNote: 'Thanked you warmly for helping at the compound.',
  },
  {
    id: 'kindness-gift',
    title: 'Give a small kindness gift',
    subtitle: 'Share dates, pure water, or tea with someone.',
    cost: 250,
    moodDelta: 10,
    respectDelta: 6,
    meters: { love: 8, joy: 8, compassion: 7, neighbourTrust: 5 },
    npcId: 'partner',
    npcNote: 'Smiled at your thoughtful surprise.',
  },
  {
    id: 'talk-football',
    title: 'Talk football without attacking supporters',
    subtitle: 'Friendly Kano Pillars banter at the motor park.',
    cost: 0,
    moodDelta: 8,
    meters: { joy: 8, stress: -6, anger: -4, patience: 4 },
    npcId: 'friend',
    npcNote: 'Good laugh talking weekend match highlights.',
  },
  {
    id: 'listen-lesson',
    title: 'Listen to a religious lesson',
    subtitle: 'Reflect on character, patience, and honest hustle.',
    cost: 0,
    moodDelta: 10,
    respectDelta: 5,
    meters: { patience: 10, compassion: 9, anger: -10, stress: -12, sadness: -5 },
    npcId: 'family',
    npcNote: 'Noticed your calmer attitude after the talk.',
  },
  {
    id: 'share-music-movie',
    title: 'Share a music or movie choice',
    subtitle: 'Bond lightly over Kannywood, Hausa music, or radio.',
    cost: 0,
    moodDelta: 7,
    meters: { love: 6, joy: 7, stress: -5 },
    npcId: 'partner',
    npcNote: 'Enjoyed sharing favourite songs and films.',
  },
  {
    id: 'support-friend',
    title: 'Support a friend having a difficult day',
    subtitle: 'Listen patiently when a fellow driver feels low or grieving.',
    cost: 0,
    moodDelta: 6,
    respectDelta: 7,
    meters: { compassion: 12, trust: 8, grief: -6, sadness: -6 },
    npcId: 'friend',
    npcNote: 'Felt supported during a tough week.',
  },
  {
    id: 'neighbourhood-help',
    title: 'Contribute to neighbourhood help',
    subtitle: 'Support a compound repair or family meal fund.',
    cost: 200,
    moodDelta: 9,
    respectDelta: 9,
    meters: { neighbourTrust: 14, respect: 9, compassion: 8, resentment: -5 },
    npcId: 'neighbour',
    npcNote: 'Spoke well of your generosity to the street.',
  },
  {
    id: 'treat-partner',
    title: 'Spend on girlfriend / spouse',
    subtitle: 'Send airtime, snacks, or a nice small allowance.',
    cost: 500,
    moodDelta: 14,
    meters: { love: 14, joy: 10, trust: 6, resentment: -8, stress: -4 },
    npcId: 'partner',
    npcNote: 'Felt valued and remembered during your busy hustle.',
  },
  {
    id: 'kids-school-food',
    title: 'Buy food & school needs for kids / home',
    subtitle: 'Keep younger ones fed, equipped, and hopeful.',
    cost: 800,
    moodDelta: 16,
    respectDelta: 10,
    meters: { joy: 10, trust: 9, compassion: 10, stress: -8 },
    npcId: 'family',
    npcNote: 'Home is calm and grateful for your provision.',
  },
  {
    id: 'cool-road-rage',
    title: 'Pull over & breathe through road rage',
    subtitle: 'Calm anger after horn-blowing or rough drivers cut you off.',
    cost: 0,
    energyDelta: 6,
    moodDelta: 9,
    meters: { anger: -18, stress: -16, patience: 12, resentment: -8 },
  },
];

export const SOCIAL_STORIES: SocialStory[] = [
  {
    id: 'story-gossip',
    title: 'Neighbourhood gossip spreads',
    tag: 'Community',
    description: 'A rumour at the motor park claims you hid extra fare money from your family and ignored a neighbour. People are watching how you respond.',
    choices: [
      {
        id: 'calm-truth',
        label: 'Speak calmly with elders & clear your name',
        hint: '+Trust · +Neighbour Trust · −Stress',
        meters: { trust: 12, neighbourTrust: 14, patience: 8, anger: -10, stress: -8 },
        npcId: 'neighbour',
        npcDelta: { trust: 12, respect: 10, tension: -10, note: 'Glad you handled the rumour with maturity.' },
        outcomeText: 'Your calm honesty disarms the gossip and earns quiet respect across the street.',
      },
      {
        id: 'argue-loud',
        label: 'Confront everyone loudly at the park',
        hint: '+Anger · −Neighbour Trust · +Stress',
        meters: { anger: 16, stress: 14, neighbourTrust: -12, resentment: 10, patience: -8 },
        npcId: 'neighbour',
        npcDelta: { trust: -8, tension: 14, note: 'Shaken by the loud argument near the gate.' },
        outcomeText: 'You felt heard in the moment, but shouting left tension hanging over your compound.',
      },
      {
        id: 'ignore-quiet',
        label: 'Stay quiet & focus on honest work',
        hint: '+Patience · −Energy · Slight sadness',
        meters: { patience: 6, sadness: 6, respect: 4, stress: 4 },
        outcomeText: 'It hurts quietly, yet steady work speaks louder over time.',
      },
    ],
  },
  {
    id: 'story-marriage-goal',
    title: 'Marriage & dowry savings pressure',
    tag: 'Marriage',
    description: 'Your partner’s family gently asks about your plan to settle down. You want to marry with dignity while surviving daily food and fuel bills.',
    choices: [
      {
        id: 'save-plan',
        label: 'Commit ₦1,000 straight to Wedding Savings',
        hint: '−₦1,000 · +₦1,000 Wedding Goal · +Love & Trust',
        requiresCash: 1000,
        cashDelta: -1000,
        marriageSavingsDelta: 1000,
        meters: { love: 12, trust: 14, respect: 10, joy: 8, stress: -6 },
        npcId: 'partner',
        npcDelta: { trust: 14, closeness: 10, tension: -8, note: 'Touched by your sincere marriage savings plan.' },
        outcomeText: 'Every Naira set aside brings you closer to a calm, honourable Kano wedding.',
      },
      {
        id: 'honest-timeline',
        label: 'Share an honest timeline & keep hustling',
        hint: '+Trust · +Patience · −Tension',
        meters: { trust: 8, patience: 10, respect: 6, stress: -4 },
        npcId: 'partner',
        npcDelta: { trust: 6, closeness: 4, note: 'Appreciates that you spoke honestly about finances.' },
        outcomeText: 'No false promises—she respects your sincerity and prays for your daily trips.',
      },
      {
        id: 'avoid-call',
        label: 'Avoid the conversation & feel overwhelmed',
        hint: '+Stress · +Resentment · −Trust',
        meters: { stress: 14, sadness: 10, resentment: 8, trust: -10 },
        npcId: 'partner',
        npcDelta: { trust: -10, tension: 12, note: 'Hurt by silence when marriage plans came up.' },
        outcomeText: 'Silence creates distance. A real conversation will help clear the weight.',
      },
    ],
  },
  {
    id: 'story-many-girlfriends',
    title: 'Two girlfriends expect weekend attention',
    tag: 'Relationships',
    description: 'Both numbers ring on Friday evening—one wants airtime and snacks, the other expects a serious visit. Your wallet and peace of mind are stretched thin.',
    choices: [
      {
        id: 'be-honest',
        label: 'Be honest & commit to one respectful path',
        hint: '+Trust · +Respect · −Stress',
        meters: { trust: 14, respect: 12, stress: -14, patience: 8, resentment: -8 },
        npcId: 'partner',
        npcDelta: { trust: 12, closeness: 10, tension: -12, note: 'Values honesty and clear intentions.' },
        outcomeText: 'Choosing honesty protects your heart, your dignity, and your marriage savings.',
      },
      {
        id: 'spend-both',
        label: 'Send ₦600 to smooth things over temporarily',
        hint: '−₦600 · +Stress · −Trust',
        requiresCash: 600,
        cashDelta: -600,
        meters: { stress: 12, trust: -6, joy: -4, resentment: 6 },
        outcomeText: 'That buys a quiet weekend, though juggling expectations drains your savings fast.',
      },
      {
        id: 'pause-dating',
        label: 'Pause dating to focus on food & Keke survival',
        hint: '+Patience · −Stress · +Focus',
        meters: { patience: 10, stress: -10, sadness: 4 },
        outcomeText: 'Clearing your head helps you rebuild cash flow without emotional drama.',
      },
    ],
  },
  {
    id: 'story-sickness-shift',
    title: 'Fever & fatigue hit mid-shift',
    tag: 'Health',
    description: 'Your head throbs under the Harmattan sun and your body aches from pushing the Keke since dawn. A passenger waves from Zoo Road.',
    choices: [
      {
        id: 'clinic-visit',
        label: 'Visit pharmacy for medicine (₦450)',
        hint: '−₦450 · Recover Health · +Energy',
        requiresCash: 450,
        cashDelta: -450,
        energyDelta: 22,
        moodDelta: 12,
        meters: { stress: -14, joy: 8, sadness: -6 },
        outcomeText: 'Proper medicine and rest beat pushing through sickness in traffic.',
      },
      {
        id: 'go-rest',
        label: 'Park safely & rest in the shade',
        hint: '+Energy · −Stress · Save money',
        energyDelta: 16,
        moodDelta: 6,
        meters: { stress: -12, patience: 6 },
        outcomeText: 'Taking a break prevented a dizzy mistake on the main boulevard.',
      },
      {
        id: 'push-hard',
        label: 'Ignore fever & chase one more fare',
        hint: '+₦400 · −18 Energy · +Stress',
        cashDelta: 400,
        energyDelta: -18,
        moodDelta: -10,
        meters: { stress: 16, sadness: 8, anger: 6 },
        outcomeText: 'You grabbed the fare, but your body is warning you to visit the clinic soon.',
      },
    ],
  },
  {
    id: 'story-political-banter',
    title: 'Heated political debate at the Keke rank',
    tag: 'Politics',
    description: 'Drivers waiting in line argue sharply about local politics, roads, and fuel prices. Someone tries to pull you into taking a loud side.',
    choices: [
      {
        id: 'neutral-peace',
        label: 'Share practical views without insulting anyone',
        hint: '+Respect · +Patience · +Neighbour Trust',
        meters: { respect: 12, patience: 10, neighbourTrust: 8, anger: -8 },
        npcId: 'friend',
        npcDelta: { respect: 8, tension: -6, note: 'Admired your balanced voice during the park debate.' },
        outcomeText: 'Everyone nods—you care about safer roads and honest living, not fighting neighbours.',
      },
      {
        id: 'walk-away',
        label: 'Stay introvert-quiet & sip warm shayi',
        hint: '+Patience · −Stress',
        meters: { stress: -10, patience: 6 },
        outcomeText: 'Peaceful energy stays intact while others lose their voices arguing.',
      },
      {
        id: 'join-argument',
        label: 'Shout back fiercely about your favourite camp',
        hint: '+Anger · −Respect · +Stress',
        meters: { anger: 15, stress: 12, resentment: 10, respect: -6 },
        npcId: 'friend',
        npcDelta: { tension: 10, trust: -4, note: 'Awkward silence after the political shouting match.' },
        outcomeText: 'Politics divided the rank for the rest of the morning.',
      },
    ],
  },
  {
    id: 'story-road-rage',
    title: 'Rough driver cuts right across your Keke',
    tag: 'Road Rage',
    description: 'A speeding bus splashes mud and nearly clips your front fender near Sabon Gari. Your chest tightens with anger.',
    choices: [
      {
        id: 'let-pass',
        label: 'Breathe, slow down & keep passengers safe',
        hint: '+Patience · +Respect · −Anger',
        meters: { patience: 14, respect: 10, anger: -12, stress: -8 },
        outcomeText: 'Your passengers thank Allah for your calm hands and tip you warmly.',
      },
      {
        id: 'horn-and-cool',
        label: 'One firm warning horn, then refocus',
        hint: '+Patience · Small stress release',
        meters: { anger: -4, patience: 4, stress: 2 },
        outcomeText: 'Firm, clear, and safe—you avoided chasing trouble.',
      },
      {
        id: 'chase-bus',
        label: 'Chase the bus & trade insults',
        hint: '+Anger · +Stress · −Respect',
        meters: { anger: 20, stress: 18, patience: -14, respect: -10 },
        outcomeText: 'Risky road rage frightened your passengers and raised your blood pressure.',
      },
    ],
  },
  {
    id: 'story-lost-wallet',
    title: 'A lost phone & cash pouch on your backseat',
    tag: 'Character',
    description: 'After dropping off a hurried trader at Kantin Kwari, you spot a sleek smartphone and ₦15,000 tucked behind the seat cushion.',
    choices: [
      {
        id: 'return-item',
        label: 'Answer the ringing phone & return it intact',
        hint: '+₦1,200 Thank-you · +Trust · +Respect',
        cashDelta: 1200,
        respectDelta: 18,
        moodDelta: 18,
        meters: { trust: 16, respect: 16, joy: 14, neighbourTrust: 10, stress: -10 },
        npcId: 'family',
        npcDelta: { respect: 12, trust: 12, note: 'Deeply proud of your honesty (*Amana*).' },
        outcomeText: 'The trader weeps with relief and shares your good name across Kantin Kwari!',
      },
      {
        id: 'drop-union',
        label: 'Hand it to the Keke Park Chairman to announce',
        hint: '+Trust · +Respect · Peace of mind',
        respectDelta: 12,
        moodDelta: 10,
        meters: { trust: 12, respect: 10, patience: 6 },
        outcomeText: 'Clean conscience, solid park reputation, and zero regret tonight.',
      },
    ],
  },
  {
    id: 'story-grief-friend',
    title: 'A fellow driver loses a close elder',
    tag: 'Grief',
    description: 'Word reaches the park that your friend’s uncle passed away last night. Drivers are quietly raising small support for the family.',
    choices: [
      {
        id: 'condole-help',
        label: 'Visit in person & give ₦300 condolence',
        hint: '−₦300 · +Compassion · +Trust',
        requiresCash: 300,
        cashDelta: -300,
        moodDelta: 8,
        respectDelta: 12,
        meters: { compassion: 16, trust: 14, neighbourTrust: 12, grief: -6, sadness: 4 },
        npcId: 'friend',
        npcDelta: { trust: 14, closeness: 14, respect: 12, note: 'Never forgets who stood with him in grief.' },
        outcomeText: 'Your quiet presence meant more than money to a grieving household.',
      },
      {
        id: 'send-prayer',
        label: 'Call to offer heartfelt prayers & comfort',
        hint: '+Compassion · +Trust · Free',
        meters: { compassion: 10, trust: 8, sadness: 2 },
        npcId: 'friend',
        npcDelta: { closeness: 8, trust: 6, note: 'Grateful for your kind call and prayers.' },
        outcomeText: 'Kind words ease a heavy heart during difficult days.',
      },
    ],
  },
];

export interface HustlerCareerTier {
  tier: number;
  title: string;
  minLevel: number;
  targetWealth: number;
  perk: string;
  accentHex: string;
}

export const CAREER_TIERS_8: HustlerCareerTier[] = [
  { tier: 1, title: 'Rented-Keke Hustler', minLevel: 1, targetWealth: 0, perk: 'Daily rental shift & park basics', accentHex: '#94a3b8' },
  { tier: 2, title: 'Experienced Street Driver', minLevel: 2, targetWealth: 15000, perk: 'Better passenger tipping instincts', accentHex: '#38bdf8' },
  { tier: 3, title: 'Hire-Purchase Climber', minLevel: 4, targetWealth: 40000, perk: 'Reduced remittance stress & steady routes', accentHex: '#f59e0b' },
  { tier: 4, title: 'Full Keke Owner', minLevel: 6, targetWealth: 90000, perk: 'Zero owner remittance — pure daily profit', accentHex: '#10b981' },
  { tier: 5, title: '2-Keke Small Operator', minLevel: 8, targetWealth: 180000, perk: 'Passive income from a hired rider', accentHex: '#14b8a6' },
  { tier: 6, title: 'Sabon Gari Fleet Owner', minLevel: 11, targetWealth: 350000, perk: 'Multi-Keke maintenance discounts', accentHex: '#eab308' },
  { tier: 7, title: 'Kano Transport Boss', minLevel: 14, targetWealth: 700000, perk: 'Priority VIP fares & union respect', accentHex: '#f97316' },
  { tier: 8, title: 'Arewa Mobility Tycoon', minLevel: 18, targetWealth: 1500000, perk: 'Ready to expand business to Lagos', accentHex: '#a855f7' },
];

export interface OwnershipModeMeta {
  id: 'RENTED' | 'HIRE_PURCHASE' | 'OWNED';
  title: string;
  subtitle: string;
  dailyRemittance: number;
  tip: string;
  accentHex: string;
}

export const OWNERSHIP_MODES: OwnershipModeMeta[] = [
  {
    id: 'RENTED',
    title: 'Rented Keke',
    subtitle: 'Daily remittance to owner',
    dailyRemittance: 2500,
    tip: 'Lowest upfront risk, hardest daily grind. Great for pure survival.',
    accentHex: '#ef4444',
  },
  {
    id: 'HIRE_PURCHASE',
    title: 'Hire-Purchase',
    subtitle: 'Pay installments toward ownership',
    dailyRemittance: 1500,
    tip: 'Balanced Kano hustle — every installment builds real equity.',
    accentHex: '#f59e0b',
  },
  {
    id: 'OWNED',
    title: 'Owned Keke',
    subtitle: 'Keep 100% of every fare',
    dailyRemittance: 0,
    tip: 'Full freedom to save, invest in extra Kekes, and build family life.',
    accentHex: '#10b981',
  },
];

export interface CityComparisonRow {
  category: string;
  kano: string;
  lagos: string;
}

export const KANO_VS_LAGOS_COMPARISON: CityComparisonRow[] = [
  { category: 'Core Hustle', kano: 'Adaidaita Sahu (Keke) & city gates', lagos: 'Danfo, Keke & Lekki-Mainland corridors' },
  { category: 'Traffic Flow', kano: 'Roundabouts, Sabon Gari & Zoo Rd jams', lagos: 'Third Mainland & intense rush-hour gridlock' },
  { category: 'Economy & Cost', kano: 'Affordable food, steady Adashi culture', lagos: 'Higher fares offset by steep rent & fuel' },
  { category: 'Culture & Vibe', kano: 'Hausa greetings, Emir’s Palace, Kurmi Market', lagos: 'Yoruba/Pidgin blend, beach & nightlife bustle' },
  { category: 'Weather', kano: 'Harmattan dust, bright heat, seasonal rain', lagos: 'Coastal humidity & heavy tropical downpours' },
  { category: 'Play Status', kano: 'LIVE 3D OPEN WORLD (Current)', lagos: 'MODULAR FUTURE EXPANSION (Planned)' },
];

export interface FamilyCallChoice {
  id: string;
  label: string;
  hint: string;
  cashDelta?: number;
  moodDelta?: number;
  respectDelta?: number;
  energyDelta?: number;
  replyNote: string;
}

export interface FamilyCallSpec {
  id: string;
  caller: string;
  role: string;
  message: string;
  choices: FamilyCallChoice[];
}

export const KANO_FAMILY_CALLS: FamilyCallSpec[] = [
  {
    id: 'call-mama-safe',
    caller: 'Mama (Hajiya)',
    role: 'Mother',
    message: 'Sannu da aiki! Are you driving carefully near the flyover? Don’t rush today.',
    choices: [
      { id: 'reassure', label: 'I’m Safe Mama', hint: '+8 Mood · +3 Respect', moodDelta: 8, respectDelta: 3, replyNote: 'Mama prays for your safe hustle today!' },
      { id: 'send-stipend', label: 'Send ₦500', hint: '−₦500 · +14 Mood · +8 Respect', cashDelta: -500, moodDelta: 14, respectDelta: 8, replyNote: 'Mama blesses your daily earnings.' },
    ],
  },
  {
    id: 'call-zainab-school',
    caller: 'Zainab',
    role: 'Wife / Home',
    message: 'School bus money is short ₦800 this afternoon. Can you drop it or transfer?',
    choices: [
      { id: 'send-fees', label: 'Send ₦800', hint: '−₦800 · +10 Mood · +6 Respect', cashDelta: -800, moodDelta: 10, respectDelta: 6, replyNote: 'Sorted! Home feels peaceful tonight.' },
      { id: 'promise-later', label: 'After Next 2 Trips', hint: 'No cost · −3 Mood', moodDelta: -3, replyNote: 'Keep pushing fares before evening.' },
    ],
  },
  {
    id: 'call-sani-rain',
    caller: 'Sani',
    role: 'Brother',
    message: 'Clouds gathering near Sabon Gari! Roads get slick fast — check your wipers & fuel.',
    choices: [
      { id: 'thanks-bro', label: 'Good Looking Out', hint: '+5 Energy · +4 Mood', energyDelta: 5, moodDelta: 4, replyNote: 'Sani reminds you to keep a reserve tank.' },
      { id: 'share-route', label: 'Ask Traffic Tip', hint: '+4 Respect', respectDelta: 4, replyNote: 'He flags heavy jam near Kurmi gate.' },
    ],
  },
  {
    id: 'call-owner-balance',
    caller: 'Alhaji Musa',
    role: 'Keke Owner',
    message: 'Evening delivery coming up — keep your Keke body clean and bring balance on time.',
    choices: [
      { id: 'confirm-balance', label: 'On Track, Sir', hint: '+6 Respect', respectDelta: 6, replyNote: 'Alhaji notes your reliability.' },
      { id: 'ask-grace', label: 'Request 1h Grace', hint: '+4 Energy · −2 Respect', energyDelta: 4, respectDelta: -2, replyNote: 'Extra breathing room granted this shift.' },
    ],
  },
];
