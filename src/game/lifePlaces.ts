export type LifePlaceKind = 'MOSQUE' | 'CHURCH' | 'SHOP' | 'HOME';

export interface LifePlace {
  id: string;
  kind: LifePlaceKind;
  name: string;
  subtitle: string;
  x: number;
  z: number;
  radius: number;
  accentHex: string;
}

export const KANO_LIFE_PLACES: LifePlace[] = [
  {
    id: 'driver-home',
    kind: 'HOME',
    name: "Your Compound (Home)",
    subtitle: 'Sleep, Bathe, Drink, Eat & Start Fresh Day',
    x: 28,
    z: -12,
    radius: 13,
    accentHex: '#a855f7',
  },
  {
    id: 'emirate-mosque',
    kind: 'MOSQUE',
    name: 'Emirate Central Mosque',
    subtitle: 'Enter for Prayer, Peace & Sadaqah',
    x: -90,
    z: -66,
    radius: 14,
    accentHex: '#10b981',
  },
  {
    id: 'st-georges-church',
    kind: 'CHURCH',
    name: "St. George's Chapel",
    subtitle: 'Sabon Gari · Prayer & Thanksgiving',
    x: 90,
    z: 66,
    radius: 14,
    accentHex: '#38bdf8',
  },
  {
    id: 'sabon-gari-mall',
    kind: 'SHOP',
    name: 'Sabon Gari Mall',
    subtitle: 'Clothes, Provisions, Gifts & Gadgets',
    x: 90,
    z: -8,
    radius: 13,
    accentHex: '#f59e0b',
  },
  {
    id: 'sufi-mart',
    kind: 'SHOP',
    name: 'Sufi Mart Hypermarket',
    subtitle: 'Groceries, Drinks, Snacks & Family Items',
    x: -90,
    z: 52,
    radius: 13,
    accentHex: '#f97316',
  },
  {
    id: 'kurmi-market-shop',
    kind: 'SHOP',
    name: 'Kurmi Market Stalls',
    subtitle: 'Caps, Fabrics, Spices & Bargaining',
    x: -90,
    z: -8,
    radius: 13,
    accentHex: '#eab308',
  },
];

export interface ShopItem {
  id: string;
  name: string;
  category: 'Style' | 'Food' | 'Family' | 'Hustle';
  price: number;
  desc: string;
  energyGain: number;
  moodGain: number;
  respectGain: number;
  healthGain?: number;
  karmaGain?: number;
}

export const KANO_SHOP_ITEMS: ShopItem[] = [
  {
    id: 'kaftan-set',
    name: 'Kano Kaftan & Cap',
    category: 'Style',
    price: 2500,
    desc: 'Crisp tailored look — instant street respect.',
    energyGain: 8,
    moodGain: 18,
    respectGain: 12,
  },
  {
    id: 'suya-malt-pack',
    name: 'Hot Suya & Chilled Malt',
    category: 'Food',
    price: 900,
    desc: 'Fresh grilled suya + cold malt for long shifts.',
    energyGain: 34,
    moodGain: 14,
    respectGain: 2,
  },
  {
    id: 'family-provisions',
    name: 'Bag of Rice & Oil',
    category: 'Family',
    price: 3800,
    desc: 'Send groceries home — boosts blessings & mood.',
    energyGain: 10,
    moodGain: 26,
    respectGain: 10,
    karmaGain: 18,
  },
  {
    id: 'perfume-dash',
    name: 'Keke Fresh Perfume',
    category: 'Hustle',
    price: 650,
    desc: 'Passengers love a clean Keke — higher tips.',
    energyGain: 4,
    moodGain: 10,
    respectGain: 7,
  },
  {
    id: 'airtime-bundle',
    name: 'Airtime & Data Bundle',
    category: 'Hustle',
    price: 1000,
    desc: 'Stay connected for bookings & street news.',
    energyGain: 5,
    moodGain: 10,
    respectGain: 5,
  },
  {
    id: 'herbal-tea',
    name: 'Shayi & Ginger Rest',
    category: 'Food',
    price: 400,
    desc: 'Classic Mai Shayi cup to clear stress fast.',
    energyGain: 22,
    moodGain: 12,
    respectGain: 2,
    healthGain: 8,
  },
];

export interface PrayerAction {
  id: string;
  label: string;
  cost: number;
  energyGain: number;
  moodGain: number;
  respectGain: number;
  karmaGain: number;
  reply: string;
}

export const MOSQUE_ACTIONS: PrayerAction[] = [
  {
    id: 'salat',
    label: 'Join Prayer (Salat)',
    cost: 0,
    energyGain: 24,
    moodGain: 28,
    respectGain: 8,
    karmaGain: 16,
    reply: 'Alhamdulillah — your heart feels calm and focused for the road ahead.',
  },
  {
    id: 'sadaqah',
    label: 'Give Sadaqah (₦300)',
    cost: 300,
    energyGain: 10,
    moodGain: 20,
    respectGain: 12,
    karmaGain: 25,
    reply: 'May Allah multiply your rizq and keep your Keke safe on every avenue.',
  },
  {
    id: 'tafsir',
    label: 'Listen to Elder Advice',
    cost: 0,
    energyGain: 14,
    moodGain: 18,
    respectGain: 10,
    karmaGain: 12,
    reply: 'Patience beats speed, my son. Treat every passenger like family.',
  },
];

export const CHURCH_ACTIONS: PrayerAction[] = [
  {
    id: 'church-pray',
    label: 'Enter & Say a Prayer',
    cost: 0,
    energyGain: 24,
    moodGain: 28,
    respectGain: 8,
    karmaGain: 16,
    reply: 'Peace be with you — grace and strength fill your spirit for the hustle.',
  },
  {
    id: 'offering',
    label: 'Give Offering (₦300)',
    cost: 300,
    energyGain: 10,
    moodGain: 20,
    respectGain: 12,
    karmaGain: 25,
    reply: 'Amen! Blessings follow a cheerful giver across Sabon Gari and beyond.',
  },
  {
    id: 'fellowship',
    label: 'Choir & Fellowship Chat',
    cost: 0,
    energyGain: 14,
    moodGain: 22,
    respectGain: 10,
    karmaGain: 12,
    reply: 'Joy lifted your mood! Friends waved goodbye wishing you smooth trips.',
  },
];

export interface OpinionOption {
  label: string;
  reply: string;
  cashDelta: number;
  respectDelta: number;
  moodDelta: number;
  karmaDelta: number;
}

export interface OpinionTopic {
  id: string;
  npcRole: string;
  tag: string;
  prompt: string;
  options: [OpinionOption, OpinionOption, OpinionOption];
}

export const KANO_OPINION_TOPICS: OpinionTopic[] = [
  {
    id: 'fuel-vs-cng',
    npcRole: 'Keke Elder',
    tag: 'Economy',
    prompt: 'Guy, petrol price dey choke! You think CNG or Electric Keke go save us?',
    options: [
      {
        label: 'CNG is the real wave now',
        reply: 'Wallahi true talk! Refill stations just need to expand fast.',
        cashDelta: 150,
        respectDelta: 6,
        moodDelta: 8,
        karmaDelta: 3,
      },
      {
        label: 'Electric saves way more long-term',
        reply: 'Smart mind! Charging at home overnight cuts daily stress.',
        cashDelta: 100,
        respectDelta: 8,
        moodDelta: 6,
        karmaDelta: 5,
      },
      {
        label: 'Just grind smarter, fares move',
        reply: 'Haha pure hustler spirit! You earn your respect on the street.',
        cashDelta: 200,
        respectDelta: 4,
        moodDelta: 5,
        karmaDelta: 1,
      },
    ],
  },
  {
    id: 'karota-rules',
    npcRole: 'Market Trader',
    tag: 'Street Law',
    prompt: 'This KAROTA crackdown on overloading — fair safety rule or too harsh?',
    options: [
      {
        label: 'Safety first, carry normal load',
        reply: 'Bless you! Too many close calls happen when folks rush.',
        cashDelta: 100,
        respectDelta: 10,
        moodDelta: 6,
        karmaDelta: 8,
      },
      {
        label: 'Give riders better queue bays',
        reply: 'Spot on! If bays are organized nobody fights for lanes.',
        cashDelta: 150,
        respectDelta: 8,
        moodDelta: 8,
        karmaDelta: 5,
      },
      {
        label: 'Economy hard, one extra lap pays fuel',
        reply: 'I hear you bro, just watch your mirrors around Zoo Road!',
        cashDelta: 250,
        respectDelta: 2,
        moodDelta: 4,
        karmaDelta: -2,
      },
    ],
  },
  {
    id: 'super-eagles',
    npcRole: 'Football Fan',
    tag: 'Sports',
    prompt: 'Who go carry the win tonight — Super Eagles attacking or tight defense?',
    options: [
      {
        label: 'All-out attack, 3–1 easy!',
        reply: 'Gbam!! That’s the Naija energy I want to hear! Take small dash!',
        cashDelta: 200,
        respectDelta: 5,
        moodDelta: 14,
        karmaDelta: 2,
      },
      {
        label: 'Compact midfield wins cups',
        reply: 'Omo you sabi ball like coach! Respect.',
        cashDelta: 100,
        respectDelta: 9,
        moodDelta: 10,
        karmaDelta: 3,
      },
      {
        label: 'Na heart attack FC, I go pray first',
        reply: 'LMAO facts! Abeg no BP today, we move regardless!',
        cashDelta: 120,
        respectDelta: 6,
        moodDelta: 16,
        karmaDelta: 4,
      },
    ],
  },
  {
    id: 'best-suya',
    npcRole: 'Evening Passenger',
    tag: 'Kano Life',
    prompt: 'Be honest: where is the undisputed best midnight Suya in Kano?',
    options: [
      {
        label: 'Sabon Gari never sleeps!',
        reply: 'Correct! Pepper, onions, cold malt — perfection.',
        cashDelta: 150,
        respectDelta: 6,
        moodDelta: 12,
        karmaDelta: 2,
      },
      {
        label: 'Kofar Nassarawa classic smoke',
        reply: 'Old-school legend taste! You really know this city.',
        cashDelta: 150,
        respectDelta: 8,
        moodDelta: 10,
        karmaDelta: 3,
      },
      {
        label: 'Any spot with extra Yaji & beef',
        reply: 'Pure wisdom! No need for tribal suya wars tonight.',
        cashDelta: 100,
        respectDelta: 5,
        moodDelta: 14,
        karmaDelta: 5,
      },
    ],
  },
  {
    id: 'adashi-marriage',
    npcRole: 'Auntie Hajara',
    tag: 'Family',
    prompt: 'Big wedding party or quiet nikah/ceremony + invest in a second Keke?',
    options: [
      {
        label: 'Build wealth first, buy 2nd Keke',
        reply: 'Wise child! Peace in marriage starts with a steady income.',
        cashDelta: 250,
        respectDelta: 12,
        moodDelta: 8,
        karmaDelta: 8,
      },
      {
        label: 'Moderate celebration, keep Adashi going',
        reply: 'Balanced plan! Both families smile and nobody enters debt.',
        cashDelta: 180,
        respectDelta: 10,
        moodDelta: 10,
        karmaDelta: 6,
      },
      {
        label: 'One big day, memories last forever',
        reply: 'E sweet o, just keep a little emergency reserve in the bank!',
        cashDelta: 100,
        respectDelta: 4,
        moodDelta: 16,
        karmaDelta: 1,
      },
    ],
  },
  {
    id: 'rainy-roads',
    npcRole: 'Student',
    tag: 'City',
    prompt: 'When Damina rain hits, should fares go up or stay fixed for students?',
    options: [
      {
        label: 'Keep a fair student discount',
        reply: 'God bless you! Drivers like you make Kano proud.',
        cashDelta: 50,
        respectDelta: 14,
        moodDelta: 10,
        karmaDelta: 14,
      },
      {
        label: 'Small surge covers risk & potholes',
        reply: 'Fair point — driving blind in floods takes real skill.',
        cashDelta: 220,
        respectDelta: 5,
        moodDelta: 6,
        karmaDelta: 2,
      },
      {
        label: 'Fix the drainage so everybody wins',
        reply: 'Truth! Good roads cut fuel waste and traffic in half.',
        cashDelta: 120,
        respectDelta: 9,
        moodDelta: 8,
        karmaDelta: 7,
      },
    ],
  },
  {
    id: 'side-hustle-advice',
    npcRole: 'Neighborhood Friend (Sadiq)',
    tag: 'Friendship',
    prompt: 'Wallahi business dey slow small. What side hustle you go add beside Keke riding?',
    options: [
      {
        label: 'POS cash point & airtime kiosk',
        reply: 'Omo sharp head! Folks queue for POS every evening in Kano!',
        cashDelta: 220,
        respectDelta: 10,
        moodDelta: 10,
        karmaDelta: 4,
      },
      {
        label: 'Night phone charging & repairs',
        reply: 'Genius! When NEPA blink, your compound turns into steady income.',
        cashDelta: 180,
        respectDelta: 11,
        moodDelta: 10,
        karmaDelta: 5,
      },
      {
        label: 'Buy 2nd Keke on daily balance',
        reply: 'Big dream! Team up with a trusted brother and grow together.',
        cashDelta: 250,
        respectDelta: 12,
        moodDelta: 12,
        karmaDelta: 6,
      },
    ],
  },
  {
    id: 'family-weekend',
    npcRole: 'Cousin Aminu',
    tag: 'Family',
    prompt: 'Mama asked when you go drop by for Sunday tuwo and greet the elders!',
    options: [
      {
        label: 'Go early with fruits & malt',
        reply: 'Mama prayers alone go open roads for you all week, brother!',
        cashDelta: 100,
        respectDelta: 12,
        moodDelta: 18,
        karmaDelta: 16,
      },
      {
        label: 'Send ₦500 transfer & call tonight',
        reply: 'She go smile big hearing your voice — family always comes first.',
        cashDelta: 140,
        respectDelta: 8,
        moodDelta: 12,
        karmaDelta: 10,
      },
      {
        label: 'Finish morning rush then pull up',
        reply: 'Smart balance! Earn the daily bread then celebrate with home food.',
        cashDelta: 180,
        respectDelta: 7,
        moodDelta: 10,
        karmaDelta: 6,
      },
    ],
  },
];

export interface HomeRoutineAction {
  id: string;
  label: string;
  room?: 'Bedroom' | 'Washroom' | 'Kitchen' | 'Family' | 'Hustle';
  cost: number;
  cashEarned?: number;
  karmaGain?: number;
  energyGain: number;
  hungerGain: number;
  thirstGain: number;
  hygieneGain: number;
  stressDelta: number;
  happinessGain: number;
  respectGain: number;
  wakeMorning?: boolean;
  reply: string;
}

export const HOME_ACTIONS: HomeRoutineAction[] = [
  {
    id: 'sleep-morning',
    label: 'Sleep Until Morning (05:30 AM)',
    room: 'Bedroom',
    cost: 0,
    energyGain: 80,
    hungerGain: -10,
    thirstGain: -10,
    hygieneGain: -5,
    stressDelta: -40,
    happinessGain: 22,
    respectGain: 0,
    wakeMorning: true,
    reply: 'New day, fresh strength! You wake up at 05:30 AM ready for the Kano hustle.',
  },
  {
    id: 'power-nap',
    label: 'Quick Afternoon Nap (Free)',
    room: 'Bedroom',
    cost: 0,
    energyGain: 34,
    hungerGain: -4,
    thirstGain: -4,
    hygieneGain: 0,
    stressDelta: -22,
    happinessGain: 12,
    respectGain: 0,
    reply: 'Barka! A cool mat nap out of the midday sun resets your focus.',
  },
  {
    id: 'take-bath',
    label: 'Take a Bucket Bath (₦100 water)',
    room: 'Washroom',
    cost: 100,
    energyGain: 14,
    hungerGain: 0,
    thirstGain: 5,
    hygieneGain: 60,
    stressDelta: -18,
    happinessGain: 16,
    respectGain: 4,
    reply: 'Fresh and clean! Passengers appreciate a neat driver and tip better.',
  },
  {
    id: 'wudu-refresh',
    label: 'Cool Face & Wudu Wash (Free)',
    room: 'Washroom',
    cost: 0,
    energyGain: 12,
    hungerGain: 0,
    thirstGain: 4,
    hygieneGain: 28,
    stressDelta: -14,
    happinessGain: 10,
    respectGain: 3,
    reply: 'Cool water washes off Kano dust and calms your nerves.',
  },
  {
    id: 'dress-clean',
    label: 'Dress Clean Kaftan (Free)',
    room: 'Washroom',
    cost: 0,
    energyGain: 6,
    hungerGain: 0,
    thirstGain: 0,
    hygieneGain: 25,
    stressDelta: -6,
    happinessGain: 12,
    respectGain: 6,
    reply: 'Sharp look! Confidence up — people greet you with respect.',
  },
  {
    id: 'home-breakfast',
    label: 'Eat Home Meal (₦350)',
    room: 'Kitchen',
    cost: 350,
    energyGain: 38,
    hungerGain: 58,
    thirstGain: 18,
    hygieneGain: 0,
    stressDelta: -12,
    happinessGain: 14,
    respectGain: 2,
    reply: 'Warm home-cooked meal hits right — full stamina for the morning rush.',
  },
  {
    id: 'drink-water',
    label: 'Drink Cold Water (Free)',
    room: 'Kitchen',
    cost: 0,
    energyGain: 10,
    hungerGain: 0,
    thirstGain: 65,
    hygieneGain: 0,
    stressDelta: -8,
    happinessGain: 8,
    respectGain: 0,
    reply: 'Hydrated and sharp for the Sahel heat!',
  },
  {
    id: 'call-mama',
    label: 'Call Mama & Greet Family (Free)',
    room: 'Family',
    cost: 0,
    karmaGain: 12,
    energyGain: 6,
    hungerGain: 0,
    thirstGain: 0,
    hygieneGain: 0,
    stressDelta: -20,
    happinessGain: 24,
    respectGain: 6,
    reply: 'Mama prayed for your safety on the road — your heart feels lighter.',
  },
  {
    id: 'send-family-support',
    label: 'Send Family Allowance (₦500)',
    room: 'Family',
    cost: 500,
    karmaGain: 24,
    energyGain: 4,
    hungerGain: 0,
    thirstGain: 0,
    hygieneGain: 0,
    stressDelta: -15,
    happinessGain: 26,
    respectGain: 12,
    reply: 'Blessings multiply! Your family thanked you warmly for keeping them strong.',
  },
  {
    id: 'phone-repair-hustle',
    label: 'Side Hustle: Phone Screen & Charging (+₦650)',
    room: 'Hustle',
    cost: 0,
    cashEarned: 650,
    energyGain: -14,
    hungerGain: -6,
    thirstGain: -6,
    hygieneGain: 0,
    stressDelta: 8,
    happinessGain: 10,
    respectGain: 6,
    reply: 'Smooth repair! Neighbor paid ₦650 cash — real Kano hustle spirit!',
  },
  {
    id: 'parcel-courier-hustle',
    label: 'Side Hustle: Local Parcel Drop (+₦800)',
    room: 'Hustle',
    cost: 0,
    cashEarned: 800,
    energyGain: -18,
    hungerGain: -8,
    thirstGain: -8,
    hygieneGain: -6,
    stressDelta: 10,
    happinessGain: 12,
    respectGain: 8,
    reply: 'Fast delivery! Shop owner tipped +₦800 and saved your number for more runs.',
  },
  {
    id: 'mechanic-skill-study',
    label: 'Skill: Tune Keke Engine & Wiring (+Respect)',
    room: 'Hustle',
    cost: 0,
    cashEarned: 350,
    energyGain: -10,
    hungerGain: -4,
    thirstGain: -4,
    hygieneGain: -10,
    stressDelta: -4,
    happinessGain: 14,
    respectGain: 10,
    reply: 'Tuned like a pro! You helped a junior rider and earned ₦350 + street respect.',
  },
];

export interface ActiveLifeInteraction {
  kind: 'MOSQUE' | 'CHURCH' | 'SHOP' | 'OPINION' | 'HOME';
  place?: LifePlace;
  topic?: OpinionTopic;
  npcName?: string;
}

export interface CurbRestBay {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
  note: string;
}

export const KANO_CURB_BAYS: CurbRestBay[] = [
  { id: 'bay-zoo-road', name: 'Zoo Road Call & Rest Bay', x: 23, z: 96, radius: 11, note: 'Safe curb to answer calls & cool engine.' },
  { id: 'bay-sabon-gari', name: 'Sabon Gari Shade Bay', x: 96, z: 22, radius: 11, note: 'No KAROTA parking fine while resting.' },
  { id: 'bay-kurmi', name: 'Kurmi Outer Rest Curb', x: -74, z: -22, radius: 11, note: 'Legal bay for passenger calls & water.' },
];

export interface RepairPartSlot {
  id: 'tyres' | 'brakes' | 'chain';
  actionId: 'repair_tyres' | 'repair_brakes' | 'repair_chain';
  label: string;
  assetKey: 'repair-kits';
  costPerPct: number;
  minCost: number;
  effectNote: string;
}

export const REPAIR_PART_SLOTS: RepairPartSlot[] = [
  { id: 'tyres', actionId: 'repair_tyres', label: 'Tyres', assetKey: 'repair-kits', costPerPct: 14, minCost: 250, effectNote: 'Restores wet & pothole grip' },
  { id: 'brakes', actionId: 'repair_brakes', label: 'Brakes', assetKey: 'repair-kits', costPerPct: 12, minCost: 200, effectNote: 'Shortens emergency stopping' },
  { id: 'chain', actionId: 'repair_chain', label: 'Chain', assetKey: 'repair-kits', costPerPct: 16, minCost: 300, effectNote: 'Prevents slip & stall loss' },
];

export interface FaithAdvisoryZone {
  id: string;
  kind: 'ISLAMIC' | 'CHURCH';
  timeLabel: string;
  title: string;
  startHour: number;
  endHour: number;
  demandBoost: number;
  advisory: string;
}

export const FAITH_ADVISORY_ZONES: FaithAdvisoryZone[] = [
  { id: 'subh', kind: 'ISLAMIC', timeLabel: '5:35 AM', title: 'Subh Prayer Wave', startHour: 5.4, endHour: 6.1, demandBoost: 1.15, advisory: 'Early dawn commuters heading to prayer & markets.' },
  { id: 'zuhr', kind: 'ISLAMIC', timeLabel: '12:45 PM – 2:00 PM', title: 'Zuhr / Jumu’ah Rush', startHour: 12.7, endHour: 14.1, demandBoost: 1.35, advisory: 'High respectful corridor demand around mosques.' },
  { id: 'asr', kind: 'ISLAMIC', timeLabel: '3:40 PM – 4:00 PM', title: 'Asr Evening Flow', startHour: 15.6, endHour: 16.2, demandBoost: 1.2, advisory: 'Schools & markets overlap — keep horn gentle.' },
  { id: 'maghrib', kind: 'ISLAMIC', timeLabel: '6:10 PM', title: 'Maghrib Rush', startHour: 18.0, endHour: 18.6, demandBoost: 1.4, advisory: 'Peak dusk surge — watch unlit kerbs.' },
  { id: 'ishai', kind: 'ISLAMIC', timeLabel: '7:20 PM', title: 'Ishai Homeward Wave', startHour: 19.2, endHour: 19.9, demandBoost: 1.25, advisory: 'Evening return fares & suya stops.' },
  { id: 'sunday-service', kind: 'CHURCH', timeLabel: 'Sunday Church Service', title: 'Sunday Church Service Wave', startHour: 8.5, endHour: 11.5, demandBoost: 1.3, advisory: 'Sabon Gari chapel traffic — extra tips for patience.' },
];
