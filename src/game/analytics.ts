export interface AnalyticsEvent {
  name: string;
  ts: number;
  props?: Record<string, string | number | boolean>;
}

const ANALYTICS_KEY = 'kano_run_events_v1';
const MAX_EVENTS = 80;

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
