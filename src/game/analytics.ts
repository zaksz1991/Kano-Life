export interface AnalyticsEvent {
  name: string;
  ts: number;
  props?: Record<string, string | number | boolean>;
}

const ANALYTICS_KEY = 'kano_run_events_v1';
const MAX_EVENTS = 250;
const IMPRESSION_COOLDOWN_MS = 60_000;
const lastImpressionByCampaign = new Map<string, number>();

export function trackEvent(
  name: string,
  props?: Record<string, string | number | boolean>,
): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(ANALYTICS_KEY);
    const list: AnalyticsEvent[] = raw ? JSON.parse(raw) : [];
    list.push({ name, ts: Date.now(), props });
    if (list.length > MAX_EVENTS) list.splice(0, list.length - MAX_EVENTS);
    window.localStorage.setItem(ANALYTICS_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function getRecentEvents(): AnalyticsEvent[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(ANALYTICS_KEY);
    return raw ? (JSON.parse(raw) as AnalyticsEvent[]) : [];
  } catch {
    return [];
  }
}

export function trackAdImpression(campaignId: string, category: string, zoneType: string): void {
  const now = Date.now();
  const prev = lastImpressionByCampaign.get(campaignId) ?? 0;
  if (now - prev < IMPRESSION_COOLDOWN_MS) return;
  lastImpressionByCampaign.set(campaignId, now);
  trackEvent('ad_impression', { campaignId, category, zoneType });
}

export function trackAdClick(campaignId: string, category: string, source: 'billboard' | 'nearby_chip' | 'hub'): void {
  trackEvent('ad_click', { campaignId, category, source });
}

export function trackServiceView(serviceId: string, category: string): void {
  trackEvent('service_view', { serviceId, category });
}

export function trackWhatsAppEnquiry(serviceName: string, campaignId: string, source: string): void {
  trackEvent('whatsapp_enquiry', { serviceName, campaignId, source });
}

export function trackWebsiteVisit(url: string, label: string, campaignId = 'direct'): void {
  trackEvent('website_visit', { url, label, campaignId });
}

export function trackProductClick(productId: string, destinationUrl: string): void {
  trackEvent('product_click', { productId, destinationUrl });
}

export function trackSponsorSubmission(companyName: string, preferredZone: string): void {
  trackEvent('sponsor_submission', { companyName, preferredZone });
}

export interface CampaignAttributionReport {
  impressions: number;
  clicks: number;
  ctrPct: number;
  serviceViews: number;
  whatsappEnquiries: number;
  websiteVisits: number;
  productClicks: number;
  sponsorSubmissions: number;
  topCampaigns: Array<{ campaignId: string; impressions: number; clicks: number; enquiries: number }>;
}

export function getCampaignAttributionReport(): CampaignAttributionReport {
  const events = getRecentEvents();
  let impressions = 0;
  let clicks = 0;
  let serviceViews = 0;
  let whatsappEnquiries = 0;
  let websiteVisits = 0;
  let productClicks = 0;
  let sponsorSubmissions = 0;
  const byCampaign = new Map<string, { campaignId: string; impressions: number; clicks: number; enquiries: number }>();

  const touch = (id: string) => {
    let row = byCampaign.get(id);
    if (!row) {
      row = { campaignId: id, impressions: 0, clicks: 0, enquiries: 0 };
      byCampaign.set(id, row);
    }
    return row;
  };

  for (const ev of events) {
    const cid = typeof ev.props?.campaignId === 'string' ? ev.props.campaignId : '';
    if (ev.name === 'ad_impression') {
      impressions++;
      if (cid) touch(cid).impressions++;
    } else if (ev.name === 'ad_click') {
      clicks++;
      if (cid) touch(cid).clicks++;
    } else if (ev.name === 'service_view') {
      serviceViews++;
    } else if (ev.name === 'whatsapp_enquiry') {
      whatsappEnquiries++;
      if (cid) touch(cid).enquiries++;
    } else if (ev.name === 'website_visit') {
      websiteVisits++;
    } else if (ev.name === 'product_click') {
      productClicks++;
    } else if (ev.name === 'sponsor_submission') {
      sponsorSubmissions++;
    }
  }

  const topCampaigns = Array.from(byCampaign.values())
    .sort((a, b) => b.clicks + b.enquiries * 3 - (a.clicks + a.enquiries * 3) || b.impressions - a.impressions)
    .slice(0, 6);

  return {
    impressions,
    clicks,
    ctrPct: impressions > 0 ? Math.round((clicks / impressions) * 1000) / 10 : 0,
    serviceViews,
    whatsappEnquiries,
    websiteVisits,
    productClicks,
    sponsorSubmissions,
    topCampaigns,
  };
}
