"use client";

import { RegistrationPulse } from "./DashboardInsights";
import type { Report } from "@/lib/insights";

const panel = "min-w-0 rounded-3xl border border-[var(--line)] bg-[var(--bg-elev)] p-5 sm:p-6";
const muted = "text-xs leading-relaxed text-[var(--ink-muted)]";
const colors = ["#2184df", "#12ae8b", "#eeaa17", "#a779ed"];
const fmt = (value: number) => value.toLocaleString("en-IN");

function TimeCharts({ hours }: { hours: number[][] }) {
  const periods = [
    ["Morning", 6, 12], ["Afternoon", 12, 17], ["Evening", 17, 21], ["Night", 21, 30],
  ] as const;
  const totals = periods.map(([, start, end]) => {
    let sum = 0;
    for (let i = start; i < end; i++) sum += hours[i % 24][2];
    return sum;
  });
  const sum = totals.reduce((a, b) => a + b, 0);
  let offset = 0;
  const segments = totals.map((n, i) => {
    const start = offset;
    offset += 100 * n / (sum || 1);
    return colors[i] + " " + start + "% " + offset + "%";
  });
  const max = Math.max(1, ...hours.flatMap(row => row.slice(0, 2)));
  const peak = hours.reduce((best, row, i) => row[2] > hours[best][2] ? i : best, 0);
  return <>
    <section className={panel}>
      <h3 className="font-bold">Today vs yesterday</h3>
      <p className={muted}>Hourly registrations · IST</p>
      <div className="mt-6 flex h-32 items-end gap-1 border-b border-[var(--line)]">
        {hours.map(([today, prior], i) => (
          <div key={i} className="group relative flex h-full min-w-0 flex-1 items-end gap-px" tabIndex={0}
            aria-label={i + ":00, today " + today + ", yesterday " + prior}>
            {[today, prior].map((n, k) => (
              <div key={k} className="flex-1 rounded-t-sm" style={{ height: 100 * n / max + "%", background: colors[k] }} />
            ))}
            <span className="pointer-events-none absolute -top-5 z-10 hidden whitespace-nowrap rounded bg-[var(--ink)] px-1 text-xs text-[var(--bg)] group-hover:block group-focus:block">
              {i}h · {today}/{prior}
            </span>
          </div>
        ))}
      </div>
      <div className={"mt-2 flex justify-between " + muted}>{["00","06","12","18","23"].map(x => <span key={x}>{x}h</span>)}</div>
      <div className="mt-4 flex gap-5 text-xs">{["Today","Yesterday"].map((label,i) =>
        <span key={label}><i className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: colors[i] }} />{label}</span>)}</div>
    </section>
    <section className={panel}>
      <h3 className="font-bold">Registration time</h3>
      <p className={muted}>{sum ? "Peak hour starts at " + String(peak).padStart(2,"0") + ":00 IST · all dates" : "All dates · IST"}</p>
      <div className="mt-6 flex flex-wrap items-center justify-around gap-4">
        <div aria-hidden className="grid h-36 w-36 place-items-center rounded-full"
          style={{ background: sum ? "conic-gradient(" + segments.join(",") + ")" : "var(--bg-soft)" }}>
          <div className="grid h-24 w-24 place-items-center rounded-full bg-[var(--bg-elev)] font-display text-3xl">{fmt(sum)}</div>
        </div>
        <div className="min-w-32 space-y-3 text-sm">{periods.map(([label,start,end],i) =>
          <div key={label} className="flex items-center gap-2" title={start + ":00 – " + end%24 + ":00"}>
            <i className="h-2.5 w-2.5 rounded-full" style={{ background: colors[i] }} />{label}
            <strong className="ml-auto">{fmt(totals[i])}</strong>
          </div>)}</div>
      </div>
    </section>
  </>;
}

export function InsightCharts({ report: r }: { report: Report }) {
  const v = r.visits;
  const series = r.daily.map((count, i) => {
    const date = new Date(r.day + "T00:00:00Z");
    date.setUTCDate(date.getUTCDate() - 13 + i);
    return { date: date.toISOString().slice(0,10), label: date.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }), count };
  });
  const metrics = [
    ["Registrations", fmt(r.total), "Across linked forms"],
    ...(r.today !== null ? [["Today", fmt(r.today), r.yesterday + " yesterday"], ["This week", fmt(r.week ?? 0), "Since Monday"]] : []),
    ...(r.capacity ? [["Capacity used", Math.round(100 * r.total / r.capacity) + "%", fmt(r.capacity) + " places"]] : []),
    ...(v?.views ? [["Conversion", (100 * v.registrations / v.views).toFixed(1) + "%", "Registrations per view"]] : []),
  ];
  return <div className="space-y-5 text-[var(--ink)] [overflow-wrap:anywhere]">
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,140px),1fr))] gap-3">
      {metrics.map(([label,value,hint],i) => (
        <section key={label} className={"rounded-2xl border border-[var(--line)] p-4 " + (i ? "bg-[var(--bg-elev)]" : "bg-[#154cb8] text-white")}>
          <h3 className="text-xs font-semibold">{label}</h3>
          <p className="my-2 font-display text-4xl font-black tabular-nums">{value}</p>
          <p className="text-[11px] opacity-90">{hint}</p>
        </section>
      ))}
    </div>
    {!r.total && <p className={muted}>No registrations yet. Charts update as responses arrive.</p>}
    {!!series.length && series.some(p => p.count) && <section className={panel}>
      <h3 className="mb-4 font-bold">Daily registrations</h3><RegistrationPulse series={series} />
    </section>}
    <div className="grid gap-5 lg:grid-cols-2">
      {!!r.hours.length && r.total > 0 && <TimeCharts hours={r.hours} />}
      {v && <>
        <section className={panel}>
          <h3 className="font-bold">Registration page views</h3>
          <p className="my-4 font-display text-5xl">{fmt(v.views)}</p>
          <div className="flex flex-wrap gap-4 text-sm"><span>{fmt(v.sessions)} sessions</span><span>{fmt(v.today)} today</span><span>{fmt(v.week)} this week</span></div>
          <p className={"mt-4 " + muted}>Since {new Date(v.since).toLocaleDateString("en-IN",{timeZone:"Asia/Kolkata"})}. Repeat views within 30 seconds are counted once.</p>
        </section>
        <section className={panel}>
          <h3 className="mb-4 font-bold">Conversion funnel</h3>
          {["Page views","Browser sessions","Registrations"].map((label,i) => {
            const n = [v.views,v.sessions,v.registrations][i];
            return <div key={label} className="relative mb-2 flex justify-between overflow-hidden rounded-lg bg-[var(--bg-soft)] p-2 text-sm">
              <div className="absolute inset-y-0 left-0 opacity-25" style={{ background: colors[i], width: Math.min(100,100*n/Math.max(1,v.views))+"%" }} />
              <span className="relative">{label}</span><b className="relative">{fmt(n)}</b>
            </div>;
          })}
          <p className={muted}>Aggregate totals since tracking started. Blocked views and multiple forms can affect the ratio. Sessions are not unique people.</p>
        </section>
      </>}
      {r.charts.map(({title,label,buckets},i) => {
        const entries = Object.entries(buckets).sort(([a],[b]) => a.localeCompare(b,"en",{numeric:true}));
        const max = Math.max(1,...Object.values(buckets));
        return <section className={panel} key={i}>
          <p className={muted}>{title || "Registration breakdown"}</p>
          <h3 className="mb-5 font-bold">{label}</h3>
          {entries.length === 0 && <p className={muted}>No matching answers yet.</p>}
          <div className="max-h-72 space-y-3 overflow-auto">{entries.map(([option,n],j) =>
            <div key={option}><div className="mb-1 flex justify-between gap-3 text-sm"><span>{option}</span><strong>{fmt(n)}</strong></div>
              <div className="h-2 rounded-full bg-[var(--bg-soft)]"><div className="h-full rounded-full" style={{background:colors[j%4], width:100*n/max+"%"}} /></div>
            </div>)}</div>
        </section>;
      })}
    </div>
    <p className={muted}>Updated {new Date(r.asOf).toLocaleTimeString("en-IN",{timeZone:"Asia/Kolkata"})} IST · Counts represent submissions, not attendance.</p>
  </div>;
}
