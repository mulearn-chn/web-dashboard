export type Sharing = {
  shared: boolean;
  timing: boolean;
  tracking: boolean;
  traffic: boolean;
  charts: string[];
};

type Traffic = {
  since: string;
  views: number;
  sessions: number;
  today: number;
  week: number;
  registrations: number;
};

export type Report = {
  title: string;
  slug: string;
  date: string;
  day: string;
  asOf: string;
  total: number;
  capacity: number | null;
  today: number | null;
  yesterday: number | null;
  week: number | null;
  daily: number[];
  hours: number[][];
  visits: Traffic | null;
  charts: { label: string; buckets: Record<string, number>; key?: string; title?: string }[];
};

export type AdminReport = Report & { settings: Sharing; eventId: string };
const safe = (n: number) => n === 0 || n >= 5;

// This allowlist also powers the admin preview. Do not spread the database result:
// it includes private controls and form titles. Suppress entire small breakdowns.
export function publicReport(raw: AdminReport, settings = raw.settings): Report {
  const { title, slug, asOf, date, day, total, capacity, visits } = raw;
  const timing = settings.timing && total >= 5;
  const daily = timing && raw.daily.every(safe) ? raw.daily : [];
  const hours = timing && raw.hours.every(row => row.every(safe)) ? raw.hours : [];
  const traffic = settings.tracking && settings.traffic && visits && visits.sessions >= 5 &&
    [visits.registrations, visits.today, visits.week].every(safe) ? visits : null;
  return {
    title, slug, asOf, date, day, total, capacity, daily, hours,
    today: daily.length ? raw.today : null,
    yesterday: daily.length ? raw.yesterday : null,
    week: daily.length ? raw.week : null,
    visits: traffic && {
      since: traffic.since, views: traffic.views, sessions: traffic.sessions,
      registrations: traffic.registrations, today: traffic.today, week: traffic.week,
    },
    charts: raw.charts
      .filter(c => c.key && settings.charts.includes(c.key) &&
        Object.keys(c.buckets).length > 0 && Object.values(c.buckets).every(n => n >= 5))
      .map(({ label, buckets }) => ({ label, buckets })),
  };
}
