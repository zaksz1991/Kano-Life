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
];

export interface HomeRoutineAction {
  id: string;
  label: string;
  cost: number;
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
    id: 'take-bath',
    label: 'Take a Bucket Bath (₦100 water)',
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
    id: 'home-breakfast',
    label: 'Eat Home Meal (₦350)',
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
    id: 'dress-clean',
    label: 'Dress Clean Kaftan (Free)',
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
];

export interface ActiveLifeInteraction {
  kind: 'MOSQUE' | 'CHURCH' | 'SHOP' | 'OPINION' | 'HOME';
  place?: LifePlace;
  topic?: OpinionTopic;
  npcName?: string;
}
