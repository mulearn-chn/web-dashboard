"use client";

import { useCallback, useEffect, useState } from "react";
import { Copy, ExternalLink, RefreshCw } from "lucide-react";
import { publicReport, type AdminReport, type Report, type Sharing } from "@/lib/insights";
import { InsightCharts } from "./InsightCharts";
import { ThemeToggle } from "./ThemeToggle";

const button = "inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--bg-elev)] px-3 py-2 text-xs font-semibold hover:border-[var(--brand)] disabled:opacity-50";
const primary = "rounded-xl bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--brand-ink)] disabled:opacity-50";

function useReport<T>(url: string) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [loading, setLoading] = useState(true);
  const refresh = useCallback(() => setVersion(n => n + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    const timeout = setTimeout(() => controller.abort(), 15000);
    let disposed = false;
    async function read() {
      try {
        const response = await fetch(url, { cache: "no-store", signal: controller.signal });
        if (disposed) return;
        if (!response.ok) {
          setData(undefined);
          setError(response.status === 404 || response.status === 403
            ? "These insights are unavailable or private." : "Could not load insights. Try again shortly.");
          return;
        }
        const next = await response.json();
        if (!disposed) { setData(next); setError(""); }
      } catch {
        if (!disposed) { setData(undefined); setError("Connection interrupted. Please retry."); }
      } finally {
        clearTimeout(timeout);
        if (!disposed) setLoading(false);
      }
    }
    void read();
    return () => { disposed = true; controller.abort(); clearTimeout(timeout); };
  }, [url, version]);
  useEffect(() => {
    const visible = () => { if (!document.hidden) refresh(); };
    const timer = setInterval(visible, 60000);
    document.addEventListener("visibilitychange", visible);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", visible); };
  }, [refresh]);
  const control = <button type="button" disabled={loading} className={button} onClick={refresh}>
    <RefreshCw size={14} className={loading ? "animate-spin" : ""} />{loading ? "Refreshing…" : error ? "Retry" : "Refresh"}
  </button>;
  return { data, control, refresh, error };
}

export function PublicInsights({ slug }: { slug: string }) {
  const { data, control, error } = useReport<Report>("/api/public/events/" + encodeURIComponent(slug) + "/insights");
  return <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 text-[var(--ink)] sm:px-8 sm:py-10">
    <header className="flex items-center justify-between gap-3">
      <span className="font-word text-xl text-[var(--brand)]">μLearn CHN</span>
      <div className="flex gap-2">{control}<ThemeToggle /></div>
    </header>
    {data ? <>
      <div className="relative overflow-hidden rounded-[2rem] border-2 border-[var(--line-strong)] bg-[#0b2463] p-6 text-white shadow-[var(--shadow)] sm:p-9">
        <div aria-hidden className="absolute -right-20 -top-20 h-80 w-80 rounded-full border-[36px] border-[#5ed6b4] opacity-20 ring-[30px] ring-[#318ffc]" />
        <p className="relative font-mono text-xs uppercase tracking-widest text-[#5ed6b4]">Event insights · {data.date}</p>
        <h1 className="relative mt-3 break-words font-display text-5xl font-black uppercase leading-none sm:text-7xl">{data.title}</h1>
      </div>
      <InsightCharts report={data} />
      <p className="text-xs text-[var(--ink-muted)]">Public summary · Small breakdowns are hidden. Updates every minute.</p>
    </> : <p role="status" className="rounded-3xl bg-[var(--bg-elev)] p-8">{error || "Loading event insights…"}</p>}
  </main>;
}

export default function EventInsights({ id, draft }: { id: string; draft: boolean }) {
  const url = "/api/events/" + id + "/insights";
  const { data, error, control, refresh } = useReport<{ report: AdminReport; canPublish: boolean }>(url);
  const [changes, setChanges] = useState<Sharing>();
  const [preview, setPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const report = data?.report;
  const settings = changes ?? report?.settings;
  const path = "/events/" + encodeURIComponent(report?.slug ?? "") + "/insights";

  async function save() {
    if (!settings || saving) return;
    setSaving(true);
    setMessage("");
    try {
      const res = await fetch(url, { method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...settings,
          charts: settings.charts.filter(key => report?.charts.some(c => c.key === key)),
        }) });
      if (!res.ok) {
        setMessage((await res.json()).error || "Save failed. Please retry.");
        return;
      }
      setChanges(undefined);
      setMessage("Settings saved.");
      refresh();
    } catch { setMessage("Could not confirm the update. Refresh before retrying."); }
    finally { setSaving(false); }
  }

  return <section className="min-w-0 space-y-5 text-[var(--ink)]">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="font-display text-3xl font-black uppercase">Event insights</h2>{control}
    </div>
    {error && <p role="alert">{error}</p>}
    {settings && report && <>
      {data.canPublish && <div className="space-y-4 rounded-3xl border border-[var(--line)] bg-[var(--bg-elev)] p-5">
        <div className="flex flex-wrap items-center gap-2">
          <strong className="mr-auto">{report.settings.shared && !draft ? "Public link enabled" : "Private insights"}</strong>
          {report.settings.shared && !draft && <>
            <a className={button} href={path} target="_blank" rel="noreferrer"><ExternalLink size={14} />Open page</a>
            <button type="button" className={button} onClick={async () => {
              try { await navigator.clipboard.writeText(location.origin + path); setMessage("Link copied."); }
              catch { setMessage(location.origin + path); }
            }}><Copy size={14} />Copy link</button>
          </>}
        </div>
        <fieldset disabled={saving} className="min-w-0 space-y-3 text-sm">
          {([
            ["shared","Share event title, date, registration total and capacity", draft && !settings.shared],
            ["timing","Include registration trends and time breakdowns",false],
            ["tracking","Count registration page views and anonymous browser sessions",false],
            ["traffic","Include page views and conversion in the public report",!settings.tracking],
          ] as const).map(([name,label,disabled]) => (
            <label key={name} className="flex items-start gap-3">
              <input className="mt-0.5 h-4 w-4 shrink-0" type="checkbox" disabled={disabled}
                checked={settings[name]} onChange={e => {
                  setMessage("");
                  setChanges({ ...settings, [name]: e.target.checked,
                    ...(name === "tracking" && !e.target.checked ? { traffic:false } : {}) });
                }} />{label}
            </label>
          ))}
          {draft && <p>Draft events are always private.</p>}
          <p className="text-xs text-[var(--ink-muted)]">Tracking uses an event-specific session ID in tab storage. It is optional. Re-enabling starts a new reporting period. Public breakdowns with groups of 1–4 are hidden.</p>
          {!!report.charts.length && <details>
            <summary className="cursor-pointer font-semibold">Public questions · select up to 12</summary>
            <p className="my-2 text-xs">Choose only non-sensitive questions and option labels. Numeric answers are grouped. Edited questions require approval again.</p>
            {report.charts.map(({ key, title, label }) => key && <label key={key} className="flex gap-2 py-1">
              <input type="checkbox" checked={settings.charts.includes(key)}
                disabled={!settings.charts.includes(key) && settings.charts.length >= 12}
                onChange={e => setChanges({ ...settings, charts: e.target.checked
                  ? [...settings.charts, key] : settings.charts.filter(k => k !== key) })} />
              {title} · {label}
            </label>)}
          </details>}
        </fieldset>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={!changes || saving} onClick={save} className={primary}>{saving ? "Saving…" : "Save settings"}</button>
          <button type="button" className={button} onClick={() => setPreview(!preview)}>{preview ? "Back to private report" : "Preview public report"}</button>
        </div>
        <p className="break-words text-xs" role="status">{message}</p>
      </div>}
      {preview && <p className="font-semibold">Public preview · Includes unsaved selections</p>}
      <InsightCharts report={preview ? publicReport(report, settings) : report} />
    </>}
  </section>;
}
