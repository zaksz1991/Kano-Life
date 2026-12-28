import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Briefcase,
  Building2,
  CheckCircle2,
  ExternalLink,
  Globe,
  MessageCircle,
  Search,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import {
  getCampaignAttributionReport,
  trackProductClick,
  trackServiceView,
  trackSponsorSubmission,
  trackWebsiteVisit,
  trackWhatsAppEnquiry,
} from '../game/analytics';
import { RUFFNECK_CONTACT, type RuffNeckAdPlacement } from '../game/ruffneckAds';
import {
  buildSponsorWhatsAppUrl,
  buildWhatsAppEnquiryUrl,
  loadSponsorSubmissions,
  resolveActiveCampaign,
  RUFFNECK_CAMPAIGNS,
  RUFFNECK_DIGITAL_PRODUCTS,
  RUFFNECK_HUB_SECTIONS,
  RUFFNECK_PLATFORMS,
  RUFFNECK_SERVICE_CATEGORIES,
  saveSponsorSubmission,
  type RuffNeckHubSectionId,
  type ServiceCategoryDef,
  type SponsorSubmission,
} from '../game/ruffneckCatalog';

const ZONE_OPTIONS: RuffNeckAdPlacement['zoneType'][] = [
  'Major Road & Junction',
  'Market & Commercial Street',
  'Office Environment',
  'Educational Area',
  'Transport Terminal',
  'Garage & Vehicle Service',
  'Warehouse & Industrial',
  'Building Facade',
];

interface AdCardProps {
  adId: string;
  onClose: () => void;
  onOpenHub: (section: RuffNeckHubSectionId) => void;
}

export function RuffNeckAdCard({ adId, onClose, onOpenHub }: AdCardProps) {
  const campaign = useMemo(() => resolveActiveCampaign(adId), [adId]);
  const waUrl = buildWhatsAppEnquiryUrl(campaign.serviceName, campaign.campaignId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-xs p-2.5 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${campaign.serviceName} details`}
    >
      <div className="w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-2xl bg-[#140e0a] border border-[#f59e0b]/45 shadow-2xl text-[#f7f2e8]">
        <div className="relative h-36 sm:h-44 w-full overflow-hidden bg-[#081c38]">
          <img
            src={campaign.artwork}
            alt={campaign.serviceName}
            loading="lazy"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#140e0a] via-black/25 to-transparent" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close ad card"
            className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-black/70 border border-white/20 flex items-center justify-center text-white hover:border-[#f59e0b]"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="absolute bottom-2 left-3 right-3 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
            <span className="px-2 py-0.5 rounded bg-[#f59e0b] text-[#140e0a]">
              {campaign.categoryLabel}
            </span>
            <span className="px-2 py-0.5 rounded bg-black/70 text-[#fde68a] border border-white/15 font-mono">
              {campaign.campaignId}
            </span>
            <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/35 uppercase">
              {campaign.status}
            </span>
          </div>
        </div>

        <div className="p-4 space-y-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#fde68a] leading-snug">
              {campaign.serviceName}
            </h2>
            <p className="text-xs text-[#f7f2e8]/80 mt-1 leading-relaxed">
              {campaign.fullDescription}
            </p>
            <p className="text-[11px] text-[#38bdf8] mt-1">
              Location: {campaign.locationLabel} · {campaign.zoneType}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="p-2.5 rounded-xl bg-[#201610] border border-white/10">
              <div className="font-bold text-[#fde68a] mb-1">Deliverables</div>
              <ul className="space-y-1 text-[#f7f2e8]/80 text-[11px]">
                {campaign.deliverables.map((d) => (
                  <li key={d} className="flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{d}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="p-2.5 rounded-xl bg-[#201610] border border-white/10">
              <div className="font-bold text-[#fde68a] mb-1">Ideal For</div>
              <div className="flex flex-wrap gap-1.5 mt-1">
                {campaign.targetCustomers.map((tc) => (
                  <span
                    key={tc}
                    className="px-2 py-0.5 rounded-md bg-white/8 text-[#f7f2e8]/85 text-[10px] border border-white/10"
                  >
                    {tc}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackWhatsAppEnquiry(campaign.serviceName, campaign.campaignId, 'ad_card')}
              className="flex-1 min-w-[160px] h-10 px-3 rounded-xl bg-[#10b981] hover:bg-[#059669] text-[#051a12] font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp Enquiry
            </a>
            <a
              href={campaign.destinationUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackWebsiteVisit(campaign.destinationUrl, campaign.serviceName, campaign.campaignId)}
              className="flex-1 min-w-[140px] h-10 px-3 rounded-xl bg-[#f59e0b] hover:bg-[#d97706] text-[#140e0a] font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              {campaign.cta}
            </a>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10 text-[11px]">
            <button
              type="button"
              onClick={() => {
                trackServiceView(campaign.adId, campaign.categoryLabel);
                onOpenHub(campaign.categoryId);
              }}
              className="font-semibold text-[#38bdf8] hover:text-[#fde68a] transition-colors"
            >
              Browse Full Business Hub →
            </button>
            <span className="text-[#f7f2e8]/55 font-mono">+234 803 380 7856</span>
          </div>
          <p className="text-[10px] text-[#f7f2e8]/50">
            External links open in a new tab only when tapped. Active driving is never interrupted automatically.
          </p>
        </div>
      </div>
    </div>
  );
}

interface HubModalProps {
  initialSection?: RuffNeckHubSectionId;
  onClose: () => void;
}

export function RuffNeckBusinessHubModal({ initialSection = 'all', onClose }: HubModalProps) {
  const [section, setSection] = useState<RuffNeckHubSectionId>(initialSection);
  const [search, setSearch] = useState('');
  const [selectedService, setSelectedService] = useState<{ cat: ServiceCategoryDef; name: string } | null>(null);
  const [sponsors, setSponsors] = useState<SponsorSubmission[]>(() => loadSponsorSubmissions());
  const [sponsorSavedMsg, setSponsorSavedMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    companyName: '',
    logoUrl: '',
    artworkUrl: '',
    campaignMessage: '',
    website: '',
    whatsapp: '',
    durationDays: 30,
    preferredZone: 'Major Road & Junction' as RuffNeckAdPlacement['zoneType'],
    budgetNote: '',
  });

  const report = useMemo(() => getCampaignAttributionReport(), [section, selectedService, sponsors.length]);

  const queryNorm = search.trim().toLowerCase();
  const filteredCategories = useMemo(() => {
    const base =
      section === 'all'
        ? RUFFNECK_SERVICE_CATEGORIES
        : RUFFNECK_SERVICE_CATEGORIES.filter((c) => c.id === section);
    if (!queryNorm) return base;
    return base
      .map((cat) => {
        const catMatches =
          cat.title.toLowerCase().includes(queryNorm) || cat.summary.toLowerCase().includes(queryNorm);
        const matchingServices = cat.services.filter((s) => s.toLowerCase().includes(queryNorm));
        if (catMatches) return cat;
        if (matchingServices.length > 0) return { ...cat, services: matchingServices };
        return null;
      })
      .filter(Boolean) as ServiceCategoryDef[];
  }, [section, queryNorm]);

  const filteredProducts = useMemo(() => {
    if (!queryNorm) return RUFFNECK_DIGITAL_PRODUCTS;
    return RUFFNECK_DIGITAL_PRODUCTS.filter(
      (p) =>
        p.title.toLowerCase().includes(queryNorm) ||
        p.description.toLowerCase().includes(queryNorm) ||
        p.category.toLowerCase().includes(queryNorm),
    );
  }, [queryNorm]);

  const filteredPlatforms = useMemo(() => {
    if (!queryNorm) return RUFFNECK_PLATFORMS;
    return RUFFNECK_PLATFORMS.filter(
      (p) =>
        p.name.toLowerCase().includes(queryNorm) ||
        p.tagline.toLowerCase().includes(queryNorm) ||
        p.description.toLowerCase().includes(queryNorm),
    );
  }, [queryNorm]);

  const handleSponsorSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.companyName.trim() || !form.campaignMessage.trim() || !form.whatsapp.trim()) {
      setSponsorSavedMsg('Please enter company name, campaign message, and WhatsApp number.');
      return;
    }
    const created = saveSponsorSubmission(form);
    trackSponsorSubmission(created.companyName, created.preferredZone);
    setSponsors(loadSponsorSubmissions());
    setSponsorSavedMsg(
      `Saved draft ${created.id} (Pending Review · Unpaid). Tap "Send on WhatsApp" below to submit directly to RuffNeck Entertainment.`,
    );
    setForm({
      companyName: '',
      logoUrl: '',
      artworkUrl: '',
      campaignMessage: '',
      website: '',
      whatsapp: '',
      durationDays: 30,
      preferredZone: 'Major Road & Junction',
      budgetNote: '',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="RuffNeck Entertainment Business Hub"
    >
      <div className="w-full max-w-5xl h-[92vh] sm:h-[88vh] flex flex-col rounded-2xl bg-[#120d0a] border border-[#f59e0b]/45 shadow-2xl text-[#f7f2e8] overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 bg-[#1c140f] border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-[#f59e0b] shrink-0" />
              <h2 className="text-sm sm:text-base font-extrabold text-[#fde68a] truncate">
                RuffNeck Entertainment · Business Hub
              </h2>
            </div>
            <p className="text-[10px] sm:text-[11px] text-[#f7f2e8]/65 truncate">
              Direct Services · Digital Products &amp; E-Books · Platforms · Sponsored Placements
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Business Hub"
            className="w-8 h-8 shrink-0 rounded-full bg-white/8 border border-white/15 flex items-center justify-center hover:border-[#f59e0b]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search + 12 Section Filter Bar */}
        <div className="px-3 sm:px-4 py-2.5 bg-[#16100c] border-b border-white/10 space-y-2 shrink-0">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#f7f2e8]/50 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search services (CV, Excel, SEO, SOP, transcription, logo, templates...)"
              className="w-full h-9 pl-9 pr-3 rounded-xl bg-[#201610] border border-white/15 text-xs text-[#f7f2e8] placeholder:text-[#f7f2e8]/40 focus:outline-none focus:border-[#f59e0b]"
            />
          </div>
          <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
            {RUFFNECK_HUB_SECTIONS.map((tab) => {
              const active = section === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setSection(tab.id);
                    setSelectedService(null);
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-[10px] sm:text-[11px] font-bold whitespace-nowrap border transition-colors ${
                    active
                      ? 'bg-[#f59e0b] text-[#140e0a] border-[#f59e0b]'
                      : 'bg-[#201610] text-[#f7f2e8]/80 border-white/12 hover:border-[#f59e0b]/60'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4">
          {/* Selected Service Detail View */}
          {selectedService && (
            <div className="p-4 rounded-2xl bg-[#1f1610] border border-[#f59e0b]/55 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold uppercase text-[#f59e0b]">
                    {selectedService.cat.title}
                  </span>
                  <h3 className="text-base font-extrabold text-[#fde68a] mt-0.5">
                    {selectedService.name}
                  </h3>
                  <p className="text-xs text-[#f7f2e8]/80 mt-1">{selectedService.cat.summary}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedService(null)}
                  className="text-xs px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20"
                >
                  Back
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-black/25 border border-white/10">
                  <div className="font-bold text-[#fde68a] mb-1">Typical Deliverables</div>
                  <ul className="space-y-1 text-[11px] text-[#f7f2e8]/80">
                    {selectedService.cat.deliverables.map((d) => (
                      <li key={d}>• {d}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-3 rounded-xl bg-black/25 border border-white/10">
                  <div className="font-bold text-[#fde68a] mb-1">Target Customers</div>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {selectedService.cat.targetCustomers.map((tc) => (
                      <span key={tc} className="px-2 py-0.5 rounded bg-white/10 text-[10px]">
                        {tc}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href={buildWhatsAppEnquiryUrl(selectedService.name, `HUB-${selectedService.cat.id.toUpperCase()}`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    trackWhatsAppEnquiry(selectedService.name, `HUB-${selectedService.cat.id.toUpperCase()}`, 'hub')
                  }
                  className="h-9 px-4 rounded-xl bg-[#10b981] text-[#051a12] font-bold text-xs inline-flex items-center gap-1.5"
                >
                  <MessageCircle className="w-4 h-4" /> Enquire on WhatsApp (+234 803 380 7856)
                </a>
                <a
                  href={`${RUFFNECK_CONTACT.website}/#services`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackWebsiteVisit(`${RUFFNECK_CONTACT.website}/#services`, selectedService.name)}
                  className="h-9 px-4 rounded-xl bg-[#f59e0b] text-[#140e0a] font-bold text-xs inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Request Quote Online
                </a>
              </div>
            </div>
          )}

          {/* Service Categories (Priority 1 & 2) */}
          {section !== 'platforms' && section !== 'contact' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredCategories.map((cat) => (
                <div
                  key={cat.id}
                  className="p-3.5 rounded-2xl bg-[#1b130e] border border-white/10 hover:border-[#f59e0b]/45 transition-colors flex flex-col gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span
                        className="inline-block w-2 h-2 rounded-full mr-1.5 align-middle"
                        style={{ backgroundColor: cat.accentHex }}
                      />
                      <span className="text-xs sm:text-sm font-extrabold text-[#fde68a]">
                        {cat.title}
                      </span>
                    </div>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/8 text-[#f7f2e8]/65 shrink-0">
                      P{cat.priority}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#f7f2e8]/75 leading-relaxed">{cat.summary}</p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {cat.services.map((svc) => (
                      <button
                        key={svc}
                        type="button"
                        onClick={() => {
                          trackServiceView(svc.toLowerCase().replace(/[^a-z0-9]+/g, '-'), cat.title);
                          setSelectedService({ cat, name: svc });
                        }}
                        className="px-2 py-1 rounded-lg bg-[#271b13] hover:bg-[#f59e0b] hover:text-[#140e0a] text-[10px] text-[#f7f2e8]/90 border border-white/10 transition-colors text-left"
                      >
                        {svc}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Digital Products Store (Priority 2 — Verified Checkout Note) */}
          {(section === 'products' || section === 'all') && (
            <div className="space-y-2.5 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-emerald-400" />
                  <h3 className="text-sm font-extrabold text-[#fde68a]">
                    Digital Store · E-Books &amp; Templates
                  </h3>
                </div>
                <span className="text-[10px] text-emerald-300 font-medium">
                  Verified checkout via Flutterwave · Instant PDF delivery
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredProducts.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl overflow-hidden bg-[#1b130e] border border-white/10 flex flex-col"
                  >
                    <img
                      src={p.artwork}
                      alt={p.title}
                      loading="lazy"
                      className="w-full h-24 object-cover bg-[#081c38]"
                    />
                    <div className="p-3 flex-1 flex flex-col gap-1.5">
                      <span className="text-[9px] uppercase font-bold text-[#38bdf8]">{p.category}</span>
                      <div className="text-xs font-extrabold text-[#fde68a]">{p.title}</div>
                      <p className="text-[11px] text-[#f7f2e8]/75 flex-1">{p.description}</p>
                      <div className="text-[10px] text-emerald-300 font-semibold">
                        {p.verifiedPriceNote}
                      </div>
                      <a
                        href={p.destinationUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => trackProductClick(p.id, p.destinationUrl)}
                        className="mt-1 h-8 rounded-lg bg-[#10b981] hover:bg-[#059669] text-[#051a12] font-bold text-[11px] flex items-center justify-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" /> View &amp; Buy on Store
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* RuffNeck Digital Platforms (Priority 3) */}
          {(section === 'platforms' || section === 'all') && (
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#38bdf8]" />
                <h3 className="text-sm font-extrabold text-[#fde68a]">RuffNeck Digital Platforms</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredPlatforms.map((pl) => (
                  <a
                    key={pl.id}
                    href={pl.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackWebsiteVisit(pl.url, pl.name, pl.id)}
                    className="p-3 rounded-xl bg-[#1b130e] border border-white/10 hover:border-[#38bdf8]/60 transition-colors flex flex-col gap-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-[#fde68a]">{pl.name}</span>
                      <ExternalLink className="w-3.5 h-3.5 text-[#38bdf8]" />
                    </div>
                    <div className="text-[10px] font-semibold text-[#38bdf8]">{pl.tagline}</div>
                    <p className="text-[11px] text-[#f7f2e8]/75">{pl.description}</p>
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Contact, Third-Party Sponsorships & Campaign Attribution (Section 12) */}
          {section === 'contact' && (
            <div className="space-y-4">
              {/* Direct Contact */}
              <div className="p-4 rounded-2xl bg-[#1b130e] border border-[#f59e0b]/40 space-y-2.5">
                <h3 className="text-sm font-extrabold text-[#fde68a] flex items-center gap-2">
                  <Globe className="w-4 h-4 text-[#f59e0b]" /> Contact RuffNeck Entertainment
                </h3>
                <p className="text-xs text-[#f7f2e8]/80">
                  Direct professional services, custom project quotes, training &amp; Kano Run billboard sponsorships. Growth monthly support starts from ₦180,000/month; custom quotes available via WhatsApp.
                </p>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={buildWhatsAppEnquiryUrl('General Service Enquiry', 'RN-HUB-CONTACT')}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackWhatsAppEnquiry('General Service Enquiry', 'RN-HUB-CONTACT', 'hub')}
                    className="h-9 px-3.5 rounded-xl bg-[#10b981] text-[#051a12] font-bold text-xs inline-flex items-center gap-1.5"
                  >
                    <MessageCircle className="w-4 h-4" /> WhatsApp: +234 803 380 7856
                  </a>
                  <a
                    href={RUFFNECK_CONTACT.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackWebsiteVisit(RUFFNECK_CONTACT.website, 'RuffNeck Website', 'RN-HUB-CONTACT')}
                    className="h-9 px-3.5 rounded-xl bg-[#f59e0b] text-[#140e0a] font-bold text-xs inline-flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> ruffneck-entertainment.vercel.app
                  </a>
                  <a
                    href={`mailto:${RUFFNECK_CONTACT.email}`}
                    className="h-9 px-3.5 rounded-xl bg-white/10 text-[#f7f2e8] font-semibold text-xs inline-flex items-center gap-1.5"
                  >
                    {RUFFNECK_CONTACT.email}
                  </a>
                </div>
              </div>

              {/* Third-Party Business Advertising Form */}
              <form
                onSubmit={handleSponsorSubmit}
                className="p-4 rounded-2xl bg-[#1b130e] border border-white/12 space-y-3"
              >
                <h3 className="text-sm font-extrabold text-[#fde68a] flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-[#38bdf8]" /> Advertise Your Business in Kano Run
                </h3>
                <p className="text-[11px] text-[#f7f2e8]/70">
                  Submit a campaign request for review. Campaigns require approval and verified payment before going live on Kano Run billboards.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <input
                    required
                    value={form.companyName}
                    onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                    placeholder="Company name *"
                    className="h-9 px-3 rounded-lg bg-[#261a12] border border-white/15 focus:outline-none focus:border-[#f59e0b]"
                  />
                  <input
                    required
                    value={form.whatsapp}
                    onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                    placeholder="WhatsApp number *"
                    className="h-9 px-3 rounded-lg bg-[#261a12] border border-white/15 focus:outline-none focus:border-[#f59e0b]"
                  />
                  <input
                    value={form.website}
                    onChange={(e) => setForm({ ...form, website: e.target.value })}
                    placeholder="Website URL"
                    className="h-9 px-3 rounded-lg bg-[#261a12] border border-white/15 focus:outline-none focus:border-[#f59e0b]"
                  />
                  <select
                    value={form.preferredZone}
                    onChange={(e) =>
                      setForm({ ...form, preferredZone: e.target.value as RuffNeckAdPlacement['zoneType'] })
                    }
                    className="h-9 px-3 rounded-lg bg-[#261a12] border border-white/15 focus:outline-none focus:border-[#f59e0b]"
                  >
                    {ZONE_OPTIONS.map((z) => (
                      <option key={z} value={z}>
                        {z}
                      </option>
                    ))}
                  </select>
                  <input
                    value={form.logoUrl}
                    onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                    placeholder="Logo URL (optional)"
                    className="h-9 px-3 rounded-lg bg-[#261a12] border border-white/15 focus:outline-none focus:border-[#f59e0b]"
                  />
                  <input
                    value={form.artworkUrl}
                    onChange={(e) => setForm({ ...form, artworkUrl: e.target.value })}
                    placeholder="Artwork URL (WebP preferred)"
                    className="h-9 px-3 rounded-lg bg-[#261a12] border border-white/15 focus:outline-none focus:border-[#f59e0b]"
                  />
                  <input
                    type="number"
                    min={7}
                    max={365}
                    value={form.durationDays}
                    onChange={(e) => setForm({ ...form, durationDays: Number(e.target.value) || 30 })}
                    placeholder="Duration (days)"
                    className="h-9 px-3 rounded-lg bg-[#261a12] border border-white/15 focus:outline-none focus:border-[#f59e0b]"
                  />
                  <input
                    value={form.budgetNote}
                    onChange={(e) => setForm({ ...form, budgetNote: e.target.value })}
                    placeholder="Budget / quote note"
                    className="h-9 px-3 rounded-lg bg-[#261a12] border border-white/15 focus:outline-none focus:border-[#f59e0b]"
                  />
                </div>
                <textarea
                  required
                  rows={2}
                  value={form.campaignMessage}
                  onChange={(e) => setForm({ ...form, campaignMessage: e.target.value })}
                  placeholder="Campaign message *"
                  className="w-full p-3 rounded-lg bg-[#261a12] border border-white/15 text-xs focus:outline-none focus:border-[#f59e0b]"
                />
                <button
                  type="submit"
                  className="h-9 px-4 rounded-xl bg-[#38bdf8] hover:bg-[#0ea5e9] text-[#082f49] font-bold text-xs"
                >
                  Save Sponsor Draft
                </button>
                {sponsorSavedMsg && (
                  <p className="text-[11px] text-emerald-300 font-medium">{sponsorSavedMsg}</p>
                )}

                {sponsors.length > 0 && (
                  <div className="pt-2 space-y-2 border-t border-white/10">
                    <div className="text-[11px] font-bold text-[#fde68a]">Your Saved Sponsor Drafts</div>
                    {sponsors.map((sp) => (
                      <div
                        key={sp.id}
                        className="p-2.5 rounded-xl bg-black/25 border border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                      >
                        <div>
                          <div className="font-bold text-[#f7f2e8]">
                            {sp.companyName} · <span className="font-mono text-[#f59e0b]">{sp.id}</span>
                          </div>
                          <div className="text-[#f7f2e8]/65">
                            {sp.preferredZone} · {sp.durationDays}d · Approval:{' '}
                            <span className="text-amber-300">{sp.approvalStatus}</span> · Payment:{' '}
                            <span className="text-rose-300">{sp.paymentStatus}</span>
                          </div>
                        </div>
                        <a
                          href={buildSponsorWhatsAppUrl(sp)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 rounded-lg bg-[#10b981] text-[#051a12] font-bold text-[10px]"
                        >
                          Send on WhatsApp
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </form>

              {/* Local Campaign Attribution Report */}
              <div className="p-4 rounded-2xl bg-[#1b130e] border border-white/12 space-y-2.5">
                <h3 className="text-sm font-extrabold text-[#fde68a] flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-emerald-400" /> Campaign Attribution (This Device)
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                  {[
                    ['Impressions', report.impressions],
                    ['Ad Clicks', report.clicks],
                    ['CTR', `${report.ctrPct}%`],
                    ['WhatsApp', report.whatsappEnquiries],
                    ['Service Views', report.serviceViews],
                    ['Website Visits', report.websiteVisits],
                    ['Product Clicks', report.productClicks],
                    ['Sponsor Drafts', report.sponsorSubmissions],
                  ].map(([k, v]) => (
                    <div key={String(k)} className="p-2 rounded-xl bg-black/25 border border-white/10">
                      <div className="text-sm font-extrabold text-[#fde68a] font-mono-num">{v}</div>
                      <div className="text-[10px] text-[#f7f2e8]/65">{k}</div>
                    </div>
                  ))}
                </div>
                {report.topCampaigns.length > 0 && (
                  <div className="text-[11px] space-y-1 pt-1">
                    <div className="font-bold text-[#f7f2e8]/80">Top Active Campaigns ({RUFFNECK_CAMPAIGNS.length} in city)</div>
                    {report.topCampaigns.map((row) => (
                      <div key={row.campaignId} className="flex justify-between font-mono text-[10px] text-[#f7f2e8]/75">
                        <span className="truncate">{row.campaignId}</span>
                        <span>
                          {row.impressions} imp · {row.clicks} clk · {row.enquiries} enq
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
