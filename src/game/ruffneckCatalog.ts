import { RUFFNECK_BILLBOARD_PLACEMENTS, RUFFNECK_CONTACT, type RuffNeckAdPlacement } from './ruffneckAds';

export const RUFFNECK_WHATSAPP_DIGITS = '2348033807856';

export type RuffNeckHubSectionId =
  | 'all'
  | 'career'
  | 'office'
  | 'data'
  | 'docs'
  | 'admin'
  | 'marketing'
  | 'web-seo'
  | 'design'
  | 'products'
  | 'platforms'
  | 'contact';

export type CampaignStatus = 'active' | 'scheduled' | 'expired' | 'fallback';

export type CampaignPriority = 1 | 2 | 3 | 4;

export interface ServiceCategoryDef {
  id: RuffNeckHubSectionId;
  shortLabel: string;
  title: string;
  summary: string;
  priority: CampaignPriority;
  services: string[];
  deliverables: string[];
  targetCustomers: string[];
  accentHex: string;
}

export interface RuffNeckCampaign {
  campaignId: string;
  adId: string;
  categoryId: Exclude<RuffNeckHubSectionId, 'all' | 'contact'>;
  categoryLabel: string;
  serviceName: string;
  shortDescription: string;
  fullDescription: string;
  deliverables: string[];
  targetCustomers: string[];
  artwork: string;
  cta: string;
  destinationUrl: string;
  status: CampaignStatus;
  priority: CampaignPriority;
  locationLabel: string;
  zoneType: RuffNeckAdPlacement['zoneType'];
  format: RuffNeckAdPlacement['format'];
  isFallback?: boolean;
}

export interface DigitalProductItem {
  id: string;
  title: string;
  category: string;
  description: string;
  artwork: string;
  verifiedPriceNote: string;
  paymentProvider: 'Flutterwave';
  deliveryMethod: string;
  destinationUrl: string;
  checkoutStatus: 'external_checkout';
}

export interface RuffNeckPlatformItem {
  id: string;
  name: string;
  tagline: string;
  description: string;
  url: string;
  artwork: string;
}

export type SponsorApprovalStatus = 'pending_review' | 'approved' | 'active' | 'expired';
export type SponsorPaymentStatus = 'unpaid' | 'pending_verification' | 'verified_paid';

export interface SponsorSubmission {
  id: string;
  companyName: string;
  logoUrl: string;
  artworkUrl: string;
  campaignMessage: string;
  website: string;
  whatsapp: string;
  durationDays: number;
  preferredZone: RuffNeckAdPlacement['zoneType'];
  budgetNote: string;
  approvalStatus: SponsorApprovalStatus;
  paymentStatus: SponsorPaymentStatus;
  createdAt: string;
  expiresAt?: string;
}

const SPONSORS_STORAGE_KEY = 'kano_run_sponsors_v1';

/**
 * Nine core professional service categories + additional services,
 * prioritized: (1) Direct professional services, (2) Digital products & e-books,
 * (3) RuffNeck platforms, (4) Third-party business advertisements.
 */
export const RUFFNECK_SERVICE_CATEGORIES: ServiceCategoryDef[] = [
  {
    id: 'career',
    shortLabel: 'Career',
    title: 'Career Development',
    summary: 'Job-ready documentation, ATS-friendly CVs, LinkedIn profiles, and interview prep.',
    priority: 1,
    services: [
      'ATS-optimised CV and résumé writing',
      'Cover letters',
      'LinkedIn profile optimisation',
      'Professional biographies',
      'Job application documentation',
      'Interview preparation',
      'Career development resources',
    ],
    deliverables: [
      'Editable DOCX + print-ready PDF CV/résumé',
      'Tailored cover letter template',
      'Keyword-optimised LinkedIn headline & About section',
      'Practical interview Q&A checklist',
    ],
    targetCustomers: ['Graduates & corps members', 'Job seekers in Nigeria & abroad', 'Mid-career professionals', 'Executives'],
    accentHex: '#f59e0b',
  },
  {
    id: 'office',
    shortLabel: 'Office & Excel',
    title: 'Microsoft Office & Productivity',
    summary: 'Custom Word, Excel, and PowerPoint systems, automation formulas, and dashboards.',
    priority: 1,
    services: [
      'Word setup and document templates',
      'Excel setup and spreadsheet templates',
      'PowerPoint setup and presentation templates',
      'Excel formulas and automation',
      'Office reports and dashboards',
      'Sales and purchase trackers',
      'Inventory and financial templates',
      'Office productivity training',
      'Presentation design',
    ],
    deliverables: [
      'Ready-to-use Excel/Word/PowerPoint files',
      'Automated formulas, drop-downs & summary views',
      'Clean branded layouts & usage walkthrough',
    ],
    targetCustomers: ['SMEs & retail shops', 'Accountants & administrators', 'Students & lecturers', 'Corporate teams'],
    accentHex: '#10b981',
  },
  {
    id: 'data',
    shortLabel: 'Data & Analytics',
    title: 'Data Management & Analytics',
    summary: 'Clean records, Excel analytics, BI dashboards, B2B lead mining, and research.',
    priority: 1,
    services: [
      'Data entry',
      'Data cleaning',
      'Data transformation',
      'Data validation',
      'Excel data analysis',
      'Sales and purchase analysis',
      'Financial analysis',
      'Business intelligence dashboards',
      'Data visualisation',
      'Database and records management',
      'Data mining and research',
      'B2B lead mining',
      'Data annotation',
    ],
    deliverables: [
      'Cleaned, validated datasets in Excel/CSV',
      'Summary tables, KPIs & chart dashboards',
      'Structured prospect/research spreadsheets',
    ],
    targetCustomers: ['Distributors & wholesalers', 'Research teams & NGOs', 'Startups & B2B sales teams', 'Finance departments'],
    accentHex: '#0ea5e9',
  },
  {
    id: 'docs',
    shortLabel: 'Business Docs',
    title: 'Business Documentation & Operations',
    summary: 'Investor-ready business plans, SOP manuals, process mapping, and logistics documentation.',
    priority: 1,
    services: [
      'Business plans',
      'Business proposals',
      'SOP writing',
      'Policy manuals',
      'Workflow documentation',
      'Process mapping',
      'Operational reports',
      'Feasibility studies',
      'Business research',
      'Administrative documentation',
      'Business process improvement',
      'Business consulting',
      'Logistics and operational documentation',
    ],
    deliverables: [
      'Structured editable DOCX & PDF documents',
      'Role responsibilities, checklists & workflow diagrams',
      'Executive summary & implementation roadmap',
    ],
    targetCustomers: ['SME founders', 'Warehouses & logistics operators', 'Clinics, schools & NGOs', 'Growing operations teams'],
    accentHex: '#d97706',
  },
  {
    id: 'admin',
    shortLabel: 'Admin & Support',
    title: 'Transcription & Administrative Support',
    summary: 'Accurate audio/video transcription, virtual assistance, CRM & customer support.',
    priority: 1,
    services: [
      'Audio transcription',
      'Video transcription',
      'Interview transcription',
      'Meeting minutes',
      'Webinar and lecture transcription',
      'Proofreading and formatting',
      'Virtual assistance',
      'Email and calendar management',
      'Research support',
      'Customer support services',
      'CRM support',
    ],
    deliverables: [
      'Time-stamped clean transcripts & minutes',
      'Formatted meeting action trackers',
      'Ongoing remote inbox, CRM & customer support workflows',
    ],
    targetCustomers: ['Executives & founders', 'Podcasts & media creators', 'Academic researchers', 'Service businesses'],
    accentHex: '#a855f7',
  },
  {
    id: 'marketing',
    shortLabel: 'Content & Ads',
    title: 'Content & Digital Marketing',
    summary: 'Content calendars, copywriting, social campaigns, and competitor research.',
    priority: 1,
    services: [
      'Content strategy',
      'Content calendars',
      'Social media content creation',
      'Copywriting',
      'Blog and article writing',
      'Website content',
      'Email marketing',
      'Brand messaging',
      'Digital marketing campaign support',
      'Market and competitor research',
    ],
    deliverables: [
      '30-day content calendar & caption bank',
      'Persuasive web/landing/email copy',
      'Competitor snapshot & campaign positioning notes',
    ],
    targetCustomers: ['Local & online brands', 'Coaches & creators', 'E-commerce stores', 'Service providers'],
    accentHex: '#ec4899',
  },
  {
    id: 'web-seo',
    shortLabel: 'Web & SEO',
    title: 'Website Development & Search Visibility',
    summary: 'Responsive websites, web apps, SEO/AEO/GEO visibility, and AI workflow automation.',
    priority: 1,
    services: [
      'Business websites',
      'Portfolio websites',
      'Landing pages',
      'E-commerce websites',
      'Web applications',
      'Website redesign and maintenance',
      'SEO',
      'AEO',
      'AI search visibility and GEO',
      'Technical and local SEO',
      'On-page optimisation',
      'AI solutions and automation',
    ],
    deliverables: [
      'Mobile-responsive web build & launch checklist',
      'Metadata, schema, local SEO & AI-search readiness audit',
      'Actionable automation workflows',
    ],
    targetCustomers: ['Businesses & agencies', 'Retail & product brands', 'Professionals & consultants', 'Tech startups'],
    accentHex: '#38bdf8',
  },
  {
    id: 'design',
    shortLabel: 'Design',
    title: 'Graphic Design & Branding',
    summary: 'Logos, flyers, posters, banners, company profiles, pitch decks, and brand identity.',
    priority: 1,
    services: [
      'Logo design',
      'Business cards',
      'Flyers',
      'Posters',
      'Banners',
      'Invitation cards',
      'Letterheads',
      'Brochures',
      'Company profiles',
      'Social media graphics',
      'Certificates',
      'Brand identity',
      'Presentation design',
    ],
    deliverables: [
      'High-resolution PNG/JPG/PDF print & social exports',
      'Cohesive color, font & layout brand kit',
      'Editable source handoff where requested',
    ],
    targetCustomers: ['Events & businesses', 'Schools & academies', 'Retail stores & plazas', 'Startups & creators'],
    accentHex: '#f97316',
  },
  {
    id: 'products',
    shortLabel: 'Digital Store',
    title: 'Digital Products & Learning',
    summary: 'Downloadable e-books, AI prompt guides, Office/CV/business templates & digital training.',
    priority: 2,
    services: [
      'Digital skills e-books',
      'AI prompt guides',
      'Microsoft Excel templates',
      'Word templates',
      'PowerPoint templates',
      'CV templates',
      'Business documentation templates',
      'Digital marketing guides',
      'Career development resources',
      'Digital skills training',
    ],
    deliverables: [
      'Instant PDF/template downloads after verified Flutterwave checkout',
      'Practical beginner-to-advanced guides built for Nigerian workplaces',
      'Hands-on digital skills training modules',
    ],
    targetCustomers: ['Students & job seekers', 'Small business owners', 'Office professionals', 'Digital creators'],
    accentHex: '#22c55e',
  },
];

const AD_TO_CATEGORY: Record<string, { categoryId: Exclude<RuffNeckHubSectionId, 'all' | 'contact'>; cta: string; url: string; priority: CampaignPriority; shortDesc: string }> = {
  'ats-cv-resume': {
    categoryId: 'career',
    cta: 'Upgrade My CV',
    url: `${RUFFNECK_CONTACT.website}/#services`,
    priority: 1,
    shortDesc: 'ATS-friendly CVs, cover letters, and LinkedIn profiles built to pass screening.',
  },
  'office-templates': {
    categoryId: 'office',
    cta: 'Get Templates',
    url: `${RUFFNECK_CONTACT.website}/#store`,
    priority: 1,
    shortDesc: 'Structured Word, Excel & PowerPoint templates plus office setup support.',
  },
  'excel-data-analysis': {
    categoryId: 'data',
    cta: 'Request Analysis',
    url: `${RUFFNECK_CONTACT.website}/#services`,
    priority: 1,
    shortDesc: 'Formula automation, cleaning, transformation, and sales/financial dashboards.',
  },
  'data-entry-records': {
    categoryId: 'data',
    cta: 'Organise Data',
    url: `${RUFFNECK_CONTACT.website}/#services`,
    priority: 1,
    shortDesc: 'Accurate data entry, validation, and clean records management systems.',
  },
  'data-mining-leads': {
    categoryId: 'data',
    cta: 'Mine B2B Leads',
    url: `${RUFFNECK_CONTACT.website}/#services`,
    priority: 1,
    shortDesc: 'Targeted B2B lead mining, market research, and structured prospect lists.',
  },
  'business-plans-sop': {
    categoryId: 'docs',
    cta: 'Plan My Business',
    url: `${RUFFNECK_CONTACT.website}/#services`,
    priority: 1,
    shortDesc: 'Business plans, proposals, SOP manuals, and practical operational documentation.',
  },
  'virtual-assistance': {
    categoryId: 'admin',
    cta: 'Book VA Support',
    url: `${RUFFNECK_CONTACT.website}/#services`,
    priority: 1,
    shortDesc: 'Reliable inbox, calendar, CRM, research, and daily admin assistance.',
  },
  transcription: {
    categoryId: 'admin',
    cta: 'Transcribe Audio',
    url: `${RUFFNECK_CONTACT.website}/#services`,
    priority: 1,
    shortDesc: 'Clean audio, video, interview, webinar, and meeting minutes transcription.',
  },
  'content-strategy': {
    categoryId: 'marketing',
    cta: 'Build Content',
    url: `${RUFFNECK_CONTACT.website}/#services`,
    priority: 1,
    shortDesc: 'Content calendars, copywriting, blog articles, and campaign messaging.',
  },
  'web-development': {
    categoryId: 'web-seo',
    cta: 'Build My Website',
    url: `${RUFFNECK_CONTACT.website}/#services`,
    priority: 1,
    shortDesc: 'Responsive business sites, landing pages, e-commerce, and web apps.',
  },
  'seo-aeo-ai-search': {
    categoryId: 'web-seo',
    cta: 'Boost Visibility',
    url: `${RUFFNECK_CONTACT.website}/#services`,
    priority: 1,
    shortDesc: 'Technical/local SEO, AEO, and AI search optimisation (GEO) for growth.',
  },
  'graphic-design-brand': {
    categoryId: 'design',
    cta: 'Order Design',
    url: `${RUFFNECK_CONTACT.website}/#services`,
    priority: 1,
    shortDesc: 'Logos, flyers, posters, banners, company profiles, and brand identity.',
  },
  'ai-literacy-training': {
    categoryId: 'products',
    cta: 'Start Learning',
    url: 'https://ruffneck-lms.vercel.app',
    priority: 2,
    shortDesc: 'Practical AI literacy training and automation skills for real work.',
  },
  'computer-digital-skills': {
    categoryId: 'products',
    cta: 'Join Training',
    url: 'https://ruffneck-lms.vercel.app',
    priority: 2,
    shortDesc: 'Hands-on computer setup and workplace digital skills training.',
  },
  'computer-it-support': {
    categoryId: 'office',
    cta: 'Get IT Help',
    url: `${RUFFNECK_CONTACT.website}/#services`,
    priority: 1,
    shortDesc: 'Computer setup, Microsoft Office configuration, and practical IT support.',
  },
  'customer-support': {
    categoryId: 'admin',
    cta: 'Improve Support',
    url: `${RUFFNECK_CONTACT.website}/#services`,
    priority: 1,
    shortDesc: 'Customer support workflows, CRM tracking, and responsive client service.',
  },
  'ebooks-ai-guides': {
    categoryId: 'products',
    cta: 'Browse Store',
    url: `${RUFFNECK_CONTACT.website}/#store`,
    priority: 2,
    shortDesc: '13+ downloadable guides, e-books, and templates. From ₦2,000 via Flutterwave.',
  },
  'logistics-warehousing': {
    categoryId: 'docs',
    cta: 'Fix Operations',
    url: `${RUFFNECK_CONTACT.website}/#services`,
    priority: 1,
    shortDesc: 'Logistics records, inventory trackers, SOPs, and process improvement.',
  },
  'ruffneck-platforms': {
    categoryId: 'platforms',
    cta: 'Explore Platforms',
    url: `${RUFFNECK_CONTACT.website}/#platforms`,
    priority: 3,
    shortDesc: 'RuffNeck Learn, Prospector, Connect, Exchange, and Social Hub ecosystem.',
  },
  'free-ai-prompts': {
    categoryId: 'products',
    cta: 'Get Free Guide',
    url: RUFFNECK_CONTACT.freeGuideUrl,
    priority: 2,
    shortDesc: '20 practical AI prompts tailored for Nigerian businesses and hustle.',
  },
};

const CATEGORY_MAP = new Map(RUFFNECK_SERVICE_CATEGORIES.map((c) => [c.id, c]));

export const RUFFNECK_CAMPAIGNS: RuffNeckCampaign[] = RUFFNECK_BILLBOARD_PLACEMENTS.map((ad, idx) => {
  const meta = AD_TO_CATEGORY[ad.id] || {
    categoryId: 'office' as const,
    cta: 'Enquire Now',
    url: RUFFNECK_CONTACT.website,
    priority: 1 as CampaignPriority,
    shortDesc: ad.service,
  };
  const cat = CATEGORY_MAP.get(meta.categoryId);
  return {
    campaignId: `RN-${String(idx + 1).padStart(2, '0')}-${ad.id.toUpperCase()}`,
    adId: ad.id,
    categoryId: meta.categoryId,
    categoryLabel: cat ? cat.title : meta.categoryId === 'platforms' ? 'RuffNeck Platforms' : 'Professional Services',
    serviceName: ad.service,
    shortDescription: meta.shortDesc,
    fullDescription: cat ? `${meta.shortDesc} ${cat.summary}` : meta.shortDesc,
    deliverables: cat ? cat.deliverables : ['Custom scope confirmation', 'Direct WhatsApp consultation'],
    targetCustomers: cat ? cat.targetCustomers : ['Nigerian SMEs', 'Professionals & creators'],
    artwork: ad.file,
    cta: meta.cta,
    destinationUrl: meta.url,
    status: 'active',
    priority: meta.priority,
    locationLabel: ad.locationLabel,
    zoneType: ad.zoneType,
    format: ad.format,
  };
});

export const RUFFNECK_FALLBACK_CAMPAIGN: RuffNeckCampaign = {
  ...RUFFNECK_CAMPAIGNS[0],
  campaignId: 'RN-FALLBACK-SERVICES',
  status: 'fallback',
  isFallback: true,
};

export function resolveActiveCampaign(adId: string): RuffNeckCampaign {
  const found = RUFFNECK_CAMPAIGNS.find((c) => c.adId === adId);
  if (!found || found.status === 'expired') return RUFFNECK_FALLBACK_CAMPAIGN;
  return found;
}

/**
 * Verified Digital Product catalogue reflecting published RuffNeck Digital Store offerings.
 * Exact per-item prices vary at checkout; never invent prices or mark payments complete client-side.
 */
export const RUFFNECK_DIGITAL_PRODUCTS: DigitalProductItem[] = [
  {
    id: 'prod-ai-prompts-guide',
    title: 'AI Career Guides & Prompt Packs',
    category: 'AI & Learning',
    description: 'Practical prompt packs and AI workflow guides built for Nigerian workplaces and entrepreneurs.',
    artwork: '/assets/billboards/20-free-ai-prompts.webp',
    verifiedPriceNote: 'Store starts from ₦2,000 · Check live price at checkout',
    paymentProvider: 'Flutterwave',
    deliveryMethod: 'Instant PDF download after verified payment',
    destinationUrl: `${RUFFNECK_CONTACT.website}/#store`,
    checkoutStatus: 'external_checkout',
  },
  {
    id: 'prod-cv-resume-templates',
    title: 'CV & Résumé Template Packs',
    category: 'Career Development',
    description: 'Clean, ATS-friendly CV and cover letter templates ready to edit in Word.',
    artwork: '/assets/billboards/01-ats-cv-resume.webp',
    verifiedPriceNote: 'Store starts from ₦2,000 · Check live price at checkout',
    paymentProvider: 'Flutterwave',
    deliveryMethod: 'Instant digital download after verified payment',
    destinationUrl: `${RUFFNECK_CONTACT.website}/#store`,
    checkoutStatus: 'external_checkout',
  },
  {
    id: 'prod-office-excel-templates',
    title: 'Excel, Word & PowerPoint Templates',
    category: 'Microsoft Office',
    description: 'Sales trackers, inventory logs, business report layouts, and reusable Office templates.',
    artwork: '/assets/billboards/02-office-templates.webp',
    verifiedPriceNote: 'Store starts from ₦2,000 · Check live price at checkout',
    paymentProvider: 'Flutterwave',
    deliveryMethod: 'Instant digital download after verified payment',
    destinationUrl: `${RUFFNECK_CONTACT.website}/#store`,
    checkoutStatus: 'external_checkout',
  },
  {
    id: 'prod-content-calendars',
    title: 'Content Calendars & Marketing Guides',
    category: 'Digital Marketing',
    description: 'Structured social content calendars and practical marketing planning guides for SMEs.',
    artwork: '/assets/billboards/09-content-strategy.webp',
    verifiedPriceNote: 'Store starts from ₦2,000 · Check live price at checkout',
    paymentProvider: 'Flutterwave',
    deliveryMethod: 'Instant PDF download after verified payment',
    destinationUrl: `${RUFFNECK_CONTACT.website}/#store`,
    checkoutStatus: 'external_checkout',
  },
  {
    id: 'prod-design-bundles',
    title: 'Design Bundles & Brand Templates',
    category: 'Graphic Design',
    description: 'Practical business branding and promotional layout packs for flyers, banners & posts.',
    artwork: '/assets/billboards/12-graphic-design-brand.webp',
    verifiedPriceNote: 'Store starts from ₦2,000 · Check live price at checkout',
    paymentProvider: 'Flutterwave',
    deliveryMethod: 'Instant digital download after verified payment',
    destinationUrl: `${RUFFNECK_CONTACT.website}/#store`,
    checkoutStatus: 'external_checkout',
  },
  {
    id: 'prod-business-sop-ebooks',
    title: 'Business E-Books & SOP Templates',
    category: 'Business Documentation',
    description: 'Operational playbooks, policy outlines, and SOP templates to document growing teams.',
    artwork: '/assets/billboards/17-ebooks-ai-guides.webp',
    verifiedPriceNote: 'Store starts from ₦2,000 · Check live price at checkout',
    paymentProvider: 'Flutterwave',
    deliveryMethod: 'Instant PDF download after verified payment',
    destinationUrl: `${RUFFNECK_CONTACT.website}/#store`,
    checkoutStatus: 'external_checkout',
  },
];

export const RUFFNECK_PLATFORMS: RuffNeckPlatformItem[] = [
  {
    id: 'platform-learn',
    name: 'RuffNeck Learn',
    tagline: 'Courses & Workplace Certificates',
    description: 'Free and premium practical courses covering AI literacy, Excel/Power BI, and digital skills.',
    url: 'https://ruffneck-lms.vercel.app',
    artwork: '/assets/billboards/13-ai-literacy-training.webp',
  },
  {
    id: 'platform-prospector',
    name: 'RuffNeck Prospector',
    tagline: 'Multi-Platform Lead Discovery',
    description: 'Discover prospective clients and organise outbound business leads across platforms.',
    url: 'https://ruffneck-prospector.vercel.app',
    artwork: '/assets/billboards/05-data-mining-leads.webp',
  },
  {
    id: 'platform-connect',
    name: 'RuffNeck Connect',
    tagline: 'Community & Collaboration',
    description: 'Connect with professionals, creators, and potential business collaborators.',
    url: `${RUFFNECK_CONTACT.website}/#platforms`,
    artwork: '/assets/billboards/19-ruffneck-platforms.webp',
  },
  {
    id: 'platform-exchange',
    name: 'RuffNeck Exchange',
    tagline: 'B2B Marketplace Tool',
    description: 'Showcase services, discover partners, and explore B2B trade opportunities.',
    url: `${RUFFNECK_CONTACT.website}/#platforms`,
    artwork: '/assets/billboards/18-logistics-warehousing.webp',
  },
  {
    id: 'platform-social-hub',
    name: 'Social Hub',
    tagline: 'Social Operations & Management',
    description: 'Streamline content schedules, campaigns, and social media workflows.',
    url: `${RUFFNECK_CONTACT.website}/#platforms`,
    artwork: '/assets/billboards/09-content-strategy.webp',
  },
];

/**
 * Generates an official WhatsApp enquiry link identifying both the service and Kano Run source.
 */
export function buildWhatsAppEnquiryUrl(serviceName: string, campaignId?: string): string {
  const ref = campaignId ? ` (${campaignId})` : '';
  const msg = `Hello RuffNeck Entertainment, I'm enquiring about "${serviceName}"${ref}. Source: Kano Run.`;
  return `https://wa.me/${RUFFNECK_WHATSAPP_DIGITS}?text=${encodeURIComponent(msg)}`;
}

export function buildSponsorWhatsAppUrl(s: SponsorSubmission): string {
  const msg = [
    'Hello RuffNeck Entertainment — Sponsor Enquiry from Kano Run:',
    `Company: ${s.companyName}`,
    `Campaign: ${s.campaignMessage}`,
    `Zone: ${s.preferredZone}`,
    `Duration: ${s.durationDays} days`,
    `Website: ${s.website || 'N/A'}`,
    `WhatsApp: ${s.whatsapp}`,
    `Budget: ${s.budgetNote || 'Requesting quote'}`,
    `Ref: ${s.id}`,
  ].join('\n');
  return `https://wa.me/${RUFFNECK_WHATSAPP_DIGITS}?text=${encodeURIComponent(msg)}`;
}

export function loadSponsorSubmissions(): SponsorSubmission[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SPONSORS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SponsorSubmission[]) : [];
  } catch {
    return [];
  }
}

export function saveSponsorSubmission(
  input: Omit<SponsorSubmission, 'id' | 'approvalStatus' | 'paymentStatus' | 'createdAt' | 'expiresAt'>,
): SponsorSubmission {
  const cleanName = input.companyName.trim().slice(0, 80);
  const created: SponsorSubmission = {
    ...input,
    companyName: cleanName,
    logoUrl: input.logoUrl.trim().slice(0, 260),
    artworkUrl: input.artworkUrl.trim().slice(0, 260),
    campaignMessage: input.campaignMessage.trim().slice(0, 200),
    website: input.website.trim().slice(0, 260),
    whatsapp: input.whatsapp.trim().slice(0, 32),
    durationDays: Math.max(7, Math.min(365, Math.floor(Number(input.durationDays) || 30))),
    budgetNote: input.budgetNote.trim().slice(0, 80),
    id: `SP-${Date.now().toString(36).toUpperCase()}`,
    approvalStatus: 'pending_review',
    paymentStatus: 'unpaid',
    createdAt: new Date().toISOString(),
  };
  if (typeof window !== 'undefined') {
    try {
      const existing = loadSponsorSubmissions();
      const next = [created, ...existing].slice(0, 20);
      window.localStorage.setItem(SPONSORS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota issues
    }
  }
  return created;
}

export const RUFFNECK_HUB_SECTIONS: Array<{ id: RuffNeckHubSectionId; label: string }> = [
  { id: 'all', label: 'Professional Services' },
  { id: 'office', label: 'Microsoft Office & Excel' },
  { id: 'data', label: 'Data Management' },
  { id: 'career', label: 'Career Services' },
  { id: 'docs', label: 'Business Documentation' },
  { id: 'admin', label: 'Transcription & Admin' },
  { id: 'marketing', label: 'Content & Marketing' },
  { id: 'web-seo', label: 'Website Dev & SEO' },
  { id: 'design', label: 'Graphic Design' },
  { id: 'products', label: 'Digital Products' },
  { id: 'platforms', label: 'RuffNeck Platforms' },
  { id: 'contact', label: 'Contact & Sponsors' },
];
