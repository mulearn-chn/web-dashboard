"use client";

import { motion } from "framer-motion";

export type DailyPoint = {
  date: string;
  label: string;
  count: number;
};

type Metric = {
  label: string;
  value: string;
  hint: string;
};

function ChartMetric({ label, value, hint }: Metric) {
  return (
    <div className="min-w-[86px]">
      <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-[var(--ink-muted)]">
        {label}
      </p>
      <p className="mt-1 font-display text-[22px] leading-none tracking-[-0.03em] text-[var(--ink)]">
        {value}
      </p>
      <p className="mt-1 text-[10px] text-[var(--ink-muted)]">{hint}</p>
    </div>
  );
}

export function RegistrationPulse({ series }: { series: DailyPoint[] }) {
  const max = Math.max(1, ...series.map((point) => point.count));
  const total = series.reduce((sum, point) => sum + point.count, 0);
  const last7 = series.slice(-7).reduce((sum, point) => sum + point.count, 0);
  const today = series[series.length - 1]?.count ?? 0;
  const peak = series.reduce(
    (best, point) => (point.count > best.count ? point : best),
    series[0] ?? { date: "", label: "", count: 0 }
  );

  return (
    <div>
      <div className="flex flex-wrap gap-x-7 gap-y-4">
        <ChartMetric
          label="Last 14 days"
          value={String(total)}
          hint={total === 1 ? "registration" : "registrations"}
        />
        <ChartMetric label="Last 7 days" value={String(last7)} hint="recent activity" />
        <ChartMetric label="Today" value={String(today)} hint="since midnight" />
        <ChartMetric
          label="Peak day"
          value={String(peak.count)}
          hint={peak.date ? peak.label : "no data yet"}
        />
      </div>

      {total === 0 ? (
        <div className="mt-6 flex h-40 flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--line)] bg-[var(--bg)] px-6 text-center">
          <p className="text-[12px] font-semibold text-[var(--ink)]">
            No registrations in the last 14 days
          </p>
          <p className="mt-1 max-w-[280px] text-[11px] leading-relaxed text-[var(--ink-muted)]">
            Share an RSVP form or submit a test response and the daily pulse will
            start filling in here.
          </p>
        </div>
      ) : (
      <div
        className="mt-6 flex h-40 items-end gap-1 sm:gap-1.5"
        role="img"
        aria-label={`Registrations over the last 14 days: ${series
          .map((point) => `${point.label} ${point.count}`)
          .join(", ")}`}
      >
        {series.map((point, index) => {
          const height =
            point.count === 0 ? 3 : Math.max(9, Math.round((point.count / max) * 100));
          const isToday = index === series.length - 1;
          const showLabel =
            index === 0 || index === series.length - 1 || index % 3 === 0;

          return (
            <div
              key={point.date}
              className="group relative flex h-full flex-1 flex-col items-center justify-end"
            >
              <span className="pointer-events-none absolute -top-7 z-10 rounded-md border border-[var(--line)] bg-[var(--bg-elev)] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-[var(--ink)] opacity-0 shadow-sm transition-opacity duration-150 group-hover:opacity-100">
                {point.count}
              </span>
              <motion.div
                initial={{ height: 0 }}
                animate={{ height: `${height}%` }}
                transition={{
                  duration: 0.55,
                  delay: index * 0.025,
                  ease: [0.22, 1, 0.36, 1],
                }}
                title={`${point.label}: ${point.count}`}
                className={`w-full rounded-t-md transition-colors duration-200 ${
                  point.count > 0
                    ? isToday
                      ? "bg-[var(--brand)] ring-2 ring-[rgba(46,133,254,0.28)] ring-offset-2 ring-offset-[var(--bg-elev)]"
                      : "bg-[var(--brand)] group-hover:brightness-110"
                    : "bg-[var(--line)] group-hover:bg-[var(--line-strong)]"
                }`}
              />
              <span className="mt-2 h-3 text-[8px] font-medium tabular-nums text-[var(--ink-muted)] sm:text-[9px]">
                {showLabel ? point.label : ""}
              </span>
            </div>
          );
        })}
      </div>
      )}
    </div>
  );
}

export type StatusRow = {
  label: string;
  count: number;
  tone: "brand" | "emerald" | "amber" | "muted";
};

const TONE_CLASS: Record<StatusRow["tone"], string> = {
  brand: "bg-[var(--brand)]",
  emerald: "bg-emerald-500",
  amber: "bg-amber-500",
  muted: "bg-[var(--ink-muted)]",
};

export function EventMix({ rows }: { rows: StatusRow[] }) {
  const total = rows.reduce((sum, row) => sum + row.count, 0);

  return (
    <div className="space-y-3.5">
      {rows.map((row, index) => {
        const pct = total > 0 ? Math.round((row.count / total) * 100) : 0;
        return (
          <div key={row.label}>
            <div className="flex items-center justify-between gap-3 text-[11.5px]">
              <span className="flex items-center gap-2 font-medium text-[var(--ink)]">
                <span
                  className={`h-2 w-2 rounded-full ${TONE_CLASS[row.tone]}`}
                  aria-hidden="true"
                />
                {row.label}
              </span>
              <span className="tabular-nums text-[var(--ink-muted)]">
                <span className="font-semibold text-[var(--ink)]">{row.count}</span>
                {" · "}
                {pct}%
              </span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--bg-soft)]">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${pct}%` }}
                transition={{
                  duration: 0.55,
                  delay: 0.05 + index * 0.06,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className={`h-full rounded-full ${TONE_CLASS[row.tone]}`}
              />
            </div>
          </div>
        );
      })}
      {total === 0 && (
        <p className="rounded-xl border border-dashed border-[var(--line)] px-3 py-4 text-center text-[11px] text-[var(--ink-muted)]">
          Status data will appear once events are added.
        </p>
      )}
    </div>
  );
}
