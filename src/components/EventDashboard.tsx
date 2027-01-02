"use client";

import { useDashboardActions } from "./useDashboardActions";

import { useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  ArrowLeft,
  BarChart3,
  CalendarDays,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  LayoutGrid,
  Pencil,
  RefreshCw,
  Search,
  Settings,
  Share2,
  SlidersHorizontal,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { FormsPanel } from "./FormsManager";
import { EventGallery, useEventGallery } from "./EventGallery";
import { ImageUploadInput } from "./ImageUploadInput";
import {
  formatAnswer,
  isUploadedFile,
  type EventAdmin,
  type EventStatus,
  type FormAnswer,
  type FormField,
  type PortalEvent,
  type RsvpForm,
  type RsvpResponse,
} from "@/lib/types";

const EventInsights = dynamic(() => import("./EventInsights"), {
  loading: () => <p role="status">Loading insights…</p>,
});

type SectionId = "insights" | "overview" | "details" | "guests" | "forms" | "team" | "settings";

const SEGMENT_COLORS = [
  "#38BDF8",
  "#A78BFA",
  "#F59E0B",
  "#F43F5E",
  "#10B981",
  "#2E85FE",
];

function relativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(diffMs) || diffMs < 0) return "just now";
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `about ${hrs} hour${hrs === 1 ? "" : "s"} ago`;
  const days = Math.floor(hrs / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

function renderAnswerCell(field: FormField, value: FormAnswer | undefined) {
  if (value === undefined || value === null || value === "") {
    return <span className="text-[var(--ink-muted)]/60">—</span>;
  }
  if (Array.isArray(value)) {
    const files = value.filter(isUploadedFile);
    if (files.length > 0) {
      return (
        <div className="flex flex-col gap-1">
          {files.map((f) => (
            <a
              key={f.url}
              href={f.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--brand)] hover:underline"
            >
              <FileText className="h-3 w-3 shrink-0" />
              <span className="max-w-[160px] truncate">{f.name}</span>
            </a>
          ))}
        </div>
      );
    }
    return <span>{value.join(", ")}</span>;
  }
  if (isUploadedFile(value)) {
    return (
      <a
        href={value.url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--brand)] hover:underline"
      >
        <FileText className="h-3 w-3 shrink-0" />
        <span className="max-w-[160px] truncate">{value.name}</span>
      </a>
    );
  }
  if (field.type === "url") {
    return (
      <a
        href={value}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex max-w-[180px] items-center gap-1 truncate text-[var(--brand)] hover:underline"
      >
        <ExternalLink className="h-3 w-3 shrink-0" />
        <span className="truncate">{value}</span>
      </a>
    );
  }
  return <span className="whitespace-pre-wrap">{String(value)}</span>;
}

export function EventDashboard({
  initialEvent,
  initialForms,
  initialResponses,
  initialAdmins,
  rootDomain,
  canManageAdmins,
}: {
  initialEvent: PortalEvent;
  initialForms: RsvpForm[];
  initialResponses: Record<string, RsvpResponse[]>;
  initialAdmins: EventAdmin[];
  rootDomain: string;
  canManageAdmins: boolean;
}) {
  const actions = useDashboardActions();
  const [posterBusy, setPosterBusy] = useState(false);
  const gallery = useEventGallery(initialEvent.gallery_urls);
  const [event, setEvent] = useState<PortalEvent>(initialEvent);
  const [forms, setForms] = useState<RsvpForm[]>(initialForms);
  const [section, setSection] = useState<SectionId>("overview");
  const [selectedFormId, setSelectedFormId] = useState<string>(
    initialForms[0]?.id ?? ""
  );
  const [responsesByForm, setResponsesByForm] =
    useState<Record<string, RsvpResponse[]>>(initialResponses);
  const loadingResponses = actions.pending.has("responses");
  const [search, setSearch] = useState("");
  const [copiedShare, setCopiedShare] = useState(false);
  const [copiedSheets, setCopiedSheets] = useState(false);

  // Event Details edit state
  const [detailsForm, setDetailsForm] = useState({
    title: initialEvent.title,
    tag: initialEvent.tag,
    academic_year: initialEvent.academic_year,
    event_sort_date: initialEvent.event_sort_date,
    description: initialEvent.description,
    poster_url: initialEvent.poster_url,
    is_featured: initialEvent.is_featured,
    status: initialEvent.status,
  });
  const [pendingStatus, setPendingStatus] = useState<EventStatus | null>(null);
  const [savingDetails, setSavingDetails] = useState(false);
  const [detailsMsg, setDetailsMsg] = useState<string | null>(null);

  // Collaborator Admins state
  const [admins, setAdmins] = useState<EventAdmin[]>(initialAdmins);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteOrg, setInviteOrg] = useState("");
  const [invitePassword, setInvitePassword] = useState("");
  const [inviting, setInviting] = useState(false);
  const [adminFeedback, setAdminFeedback] = useState<string | null>(null);

  const activeForm =
    forms.find((f) => f.id === selectedFormId) ?? forms[0] ?? null;

  const allActiveResponses = useMemo(
    () => (activeForm ? responsesByForm[activeForm.id] ?? [] : []),
    [activeForm, responsesByForm]
  );

  const filteredResponses = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allActiveResponses;
    return allActiveResponses.filter((row) => {
      if (
        row.respondent_name?.toLowerCase().includes(q) ||
        row.respondent_email?.toLowerCase().includes(q)
      ) {
        return true;
      }
      return Object.values(row.answers ?? {}).some((ans) =>
        formatAnswer(ans).toLowerCase().includes(q)
      );
    });
  }, [allActiveResponses, search]);

  const totalGuests = forms.reduce(
    (sum, f) => sum + (responsesByForm[f.id]?.length ?? f.response_count ?? 0),
    0
  );
  const totalCapacity = forms.reduce((sum, f) => sum + (f.max_responses ?? 0), 0);
  const hasCapacity = forms.some((f) => Boolean(f.max_responses));
  const fillPercent =
    hasCapacity && totalCapacity > 0
      ? Math.min(100, Math.round((totalGuests / totalCapacity) * 100))
      : null;

  // Build breakdown segments from first option-based field of activeForm, or across forms
  const breakdown = useMemo(() => {
    if (!activeForm) return [];
    const optField = (activeForm.fields ?? []).find(
      (f) =>
        (f.type === "select" ||
          f.type === "radio" ||
          f.type === "multiselect" ||
          f.type === "checkbox") &&
        (f.options?.length ?? 0) > 0
    );
    if (optField && optField.options) {
      const counts = new Map<string, number>();
      for (const opt of optField.options) counts.set(opt, 0);
      for (const r of allActiveResponses) {
        const val = r.answers?.[optField.id];
        if (Array.isArray(val)) {
          for (const v of val) {
            if (typeof v === "string" && counts.has(v)) {
              counts.set(v, (counts.get(v) ?? 0) + 1);
            }
          }
        } else if (typeof val === "string" && counts.has(val)) {
          counts.set(val, (counts.get(val) ?? 0) + 1);
        }
      }
      return Array.from(counts.entries()).map(([label, count], i) => ({
        label,
        count,
        color: SEGMENT_COLORS[i % SEGMENT_COLORS.length],
      }));
    }
    return forms.map((f, i) => ({
      label: f.title,
      count: responsesByForm[f.id]?.length ?? f.response_count ?? 0,
      color: SEGMENT_COLORS[i % SEGMENT_COLORS.length],
    }));
  }, [activeForm, allActiveResponses, forms, responsesByForm]);

  const primaryOptionField = useMemo(
    () =>
      activeForm?.fields?.find(
        (f) =>
          f.type === "select" || f.type === "radio" || f.type === "multiselect"
      ) ?? null,
    [activeForm]
  );

  const rootHost = rootDomain.replace(/^https?:\/\//, "");
  const proto = rootHost.startsWith("localhost") ? "http" : "https";
  const publicFormPath = activeForm ? `/f/${activeForm.subdomain_slug}` : null;
  const publicFormUrl = activeForm
    ? `${proto}://${activeForm.subdomain_slug}.${rootHost}`
    : null;

  const copyShareUrl = async () => {
    const target =
      publicFormUrl ||
      (typeof window !== "undefined" ? window.location.href : "");
    await navigator.clipboard.writeText(target);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 1800);
  };

  const refreshResponses = (formId: string) =>
    actions.run("responses", async () => {
      const res = await fetch("/api/forms/" + formId);
      if (!res.ok) throw new Error();
      const { responses } = await res.json();
      if (!Array.isArray(responses)) throw new Error();
      setResponsesByForm((prev) => ({ ...prev, [formId]: responses }));
    }, "Could not refresh responses. Please try again.");

  const copySheetsFormula = async (form: RsvpForm) => {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const formula = `=IMPORTDATA("${origin}/api/forms/${form.id}/export?token=${form.export_token}&format=sheets")`;
    await navigator.clipboard.writeText(formula);
    setCopiedSheets(true);
    setTimeout(() => setCopiedSheets(false), 1800);
  };

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingDetails || posterBusy || pendingStatus) return;
    setSavingDetails(true);
    setDetailsMsg(null);
    try {
      const gallery_urls = await gallery.upload(event.id);
      const res = await fetch(`/api/events/${event.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...detailsForm,
          gallery_urls,
          event_sort_date: detailsForm.event_sort_date === event.event_sort_date
            ? undefined : detailsForm.event_sort_date,
        }),
      });
      const data = (await res.json()) as { event?: PortalEvent; error?: string };
      if (!res.ok || !data.event) throw new Error(data.error || "Save failed.");
      setEvent(data.event);
      gallery.reset(data.event.gallery_urls);
      setDetailsMsg("Event details saved.");
    } catch (err) {
      setDetailsMsg(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setSavingDetails(false);
    }
  };

  const handleStatusChange = (status: EventStatus) => {
    actions.run(event.id, async () => {
      setPendingStatus(status);
      try {
        const res = await fetch("/api/events/" + event.id, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        });
        if (!res.ok) throw new Error();
        const { event: updated } = await res.json();
        if (updated?.status !== status) throw new Error();
        setEvent(updated);
        setDetailsForm((prev) => ({ ...prev, status }));
      } finally {
        setPendingStatus(null);
      }
    }, "Could not confirm event status. Refresh to check before retrying.");
  };

  const handleInviteAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setInviting(true);
    setAdminFeedback(null);
    try {
      const res = await fetch(`/api/events/${event.id}/admins`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: inviteEmail.trim(),
          full_name: inviteName.trim(),
          organization: inviteOrg.trim(),
          password: invitePassword.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        admin?: EventAdmin;
        password?: string | null;
        error?: string;
      };
      if (!res.ok || !data.admin) {
        throw new Error(data.error || "Could not invite admin.");
      }
      setAdmins((prev) => [...prev, data.admin!]);
      setInviteEmail("");
      setInviteName("");
      setInviteOrg("");
      setInvitePassword("");
      setAdminFeedback(
        data.password
          ? `Invited! Temporary password: ${data.password}`
          : "Collaborator admin invited (using their existing account)."
      );
    } catch (err) {
      setAdminFeedback(err instanceof Error ? err.message : "Invite failed.");
    } finally {
      setInviting(false);
    }
  };

  const handleRemoveAdmin = (adminId: string) =>
    actions.remove(adminId, "/api/events/" + event.id + "/admins?adminId=" + adminId, () => {
      setAdmins((prev) => prev.filter((a) => a.id !== adminId));
    });

  const navItems: { id: SectionId; label: string; icon: typeof LayoutGrid }[] = [
    { id: "overview", label: "Overview", icon: LayoutGrid },
    { id: "details", label: "Details", icon: SlidersHorizontal },
    { id: "guests", label: "Guests", icon: Users },
    { id: "forms", label: "Forms", icon: FileSpreadsheet },
    { id: "insights", label: "Insights", icon: BarChart3 },
    { id: "team", label: "Team", icon: UserPlus },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  const statusTone =
    event.status === "published"
      ? "bg-emerald-500/15 text-emerald-600 border-emerald-500/30"
      : event.status === "draft"
        ? "bg-amber-500/15 text-amber-600 border-amber-500/30"
        : "bg-[var(--bg-soft)] text-[var(--ink-muted)] border-[var(--line)]";

  return (
    <div className="flex w-full min-w-0 flex-col gap-5 lg:flex-row lg:items-start lg:gap-6">
      {actions.notice}
      {/* Left Manage Event sub-sidebar */}
      <aside className="w-full min-w-0 shrink-0 rounded-2xl border-2 border-[var(--line-strong)] bg-[var(--bg-elev)] p-3 shadow-[var(--shadow)] lg:sticky lg:top-6 lg:w-56">
        <div className="mb-2.5 flex items-center justify-between border-b border-[var(--line)] px-2 pb-2">
          <span className="text-xs font-bold tracking-tight text-[var(--ink)]">
            Manage Event
          </span>
          <Link
            href="/dashboard/events"
            title="Back to all events"
            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--ink-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--ink)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
          </Link>
        </div>

        <nav className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={posterBusy || savingDetails}
                onClick={() => setSection(item.id)}
                className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold transition ${
                  active
                    ? "border border-[var(--line-strong)] bg-[var(--sun)] text-[#0B2463] shadow-[2px_2px_0_var(--line-strong)]"
                    : "border border-transparent text-[var(--ink-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--ink)]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Event Workspace */}
      <div className="min-w-0 flex-1 space-y-6">
        {/* Top Event Header */}
        <header className="flex flex-col justify-between gap-4 border-b-2 border-[var(--line)] pb-5 sm:flex-row sm:items-end">
          <div className="min-w-0">
            <span
              className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${statusTone}`}
            >
              {event.status}
            </span>
            <h1 className="mt-2 font-display text-[clamp(32px,4vw,46px)] font-black uppercase leading-[0.95] tracking-[-0.01em] text-[var(--ink)]">
              {event.title}
            </h1>
            <p className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)]">
              <CalendarDays className="h-3.5 w-3.5 text-[var(--brand)]" />
              <span>
                {event.event_month} {event.event_date_label} · {event.academic_year}
              </span>
              <span>·</span>
              <span>{event.tag}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={copyShareUrl}
              className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[var(--line)] bg-[var(--bg-elev)] px-3 py-2 text-xs font-semibold text-[var(--ink)] transition hover:border-[var(--line-strong)]"
            >
              {copiedShare ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Share2 className="h-3.5 w-3.5" />
              )}
              {copiedShare ? "Copied" : "Share"}
            </button>

            {publicFormPath && (
              <Link
                href={publicFormPath}
                target="_blank"
                className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[var(--line)] bg-[var(--bg-elev)] px-3 py-2 text-xs font-semibold text-[var(--ink)] transition hover:border-[var(--line-strong)]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                View Page
              </Link>
            )}

            <button
              type="button"
              onClick={() => setSection("details")}
              className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[var(--line-strong)] bg-[var(--sun)] px-3.5 py-2 text-xs font-bold text-[#0B2463] shadow-[2px_2px_0_var(--line-strong)] transition hover:brightness-105"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit Details
            </button>
          </div>
        </header>

        {/* OVERVIEW */}
        {section === "overview" && (
          <div className="space-y-6">
            {/* Guests / Capacity Progress Card */}
            <div className="rounded-2xl border-2 border-[var(--line-strong)] bg-[var(--bg-elev)] p-4 shadow-[var(--shadow)] sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                    Guests
                  </p>
                  <div className="mt-1 flex items-baseline gap-1.5">
                    <span className="font-display text-4xl font-black text-[var(--ink)]">
                      {totalGuests}
                    </span>
                    {hasCapacity && (
                      <span className="font-mono text-sm text-[var(--ink-muted)]">
                        / {totalCapacity}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[var(--ink-muted)]">
                    {fillPercent !== null
                      ? `${fillPercent}% full`
                      : `${forms.length} linked RSVP form${forms.length === 1 ? "" : "s"}`}
                  </p>
                </div>

                <div className="text-right">
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                    Event Admins
                  </p>
                  <p className="mt-1 font-display text-3xl font-black text-[var(--ink)]">
                    {admins.length}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSection("team")}
                    className="mt-1 text-[11px] font-semibold text-[var(--brand)] hover:underline"
                  >
                    Manage team
                  </button>
                </div>
              </div>

              {/* Multi-segment progress bar */}
              <div className="mt-5 h-3 w-full overflow-hidden rounded-full bg-[var(--bg-soft)]">
                <div className="flex h-full w-full">
                  {breakdown.map((seg) => {
                    const denom =
                      hasCapacity && totalCapacity > 0
                        ? totalCapacity
                        : Math.max(1, totalGuests);
                    const widthPct = (seg.count / denom) * 100;
                    if (widthPct <= 0) return null;
                    return (
                      <div
                        key={seg.label}
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor: seg.color,
                        }}
                        title={`${seg.label}: ${seg.count}`}
                      />
                    );
                  })}
                </div>
              </div>

              {breakdown.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
                  {breakdown.map((seg) => (
                    <span
                      key={seg.label}
                      className="inline-flex items-center gap-2 text-[var(--ink-muted)]"
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: seg.color }}
                      />
                      <span>{seg.label}</span>
                      <b className="font-semibold text-[var(--ink)]">{seg.count}</b>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Registrations Card */}
            <div className="rounded-2xl border-2 border-[var(--line-strong)] bg-[var(--bg-elev)] p-5 shadow-[var(--shadow)] sm:p-6">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 className="font-display text-xl font-black uppercase text-[var(--ink)]">
                  Recent Registrations
                </h2>
                <button
                  type="button"
                  onClick={() => setSection("guests")}
                  className="text-xs font-semibold text-[var(--brand)] hover:underline"
                >
                  View all
                </button>
              </div>

              {allActiveResponses.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--line)] p-6 text-center text-xs text-[var(--ink-muted)]">
                  {activeForm
                    ? "No registrations yet for this form."
                    : "No RSVP form linked yet — create one in the Forms tab."}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {allActiveResponses.slice(0, 6).map((row) => {
                    const optAnswer = primaryOptionField
                      ? formatAnswer(row.answers?.[primaryOptionField.id])
                      : "";
                    const subtitle = [
                      optAnswer || row.respondent_email,
                      relativeTime(row.submitted_at),
                    ]
                      .filter(Boolean)
                      .join(" · ");

                    return (
                      <div
                        key={row.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-4 py-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[var(--ink)]">
                            {row.respondent_name || row.respondent_email || "Guest"}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-[var(--ink-muted)]">
                            {subtitle}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-md border border-[var(--line)] bg-[var(--bg-elev)] px-2.5 py-1 font-mono text-[10px] font-semibold text-[var(--ink)]">
                          Active
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* GUESTS (Full Registrations Table) */}
        {section === "guests" && (
          <div className="rounded-2xl border-2 border-[var(--line-strong)] bg-[var(--bg-elev)] p-5 shadow-[var(--shadow)] sm:p-6">
            {!activeForm ? (
              <div className="py-10 text-center">
                <p className="font-display text-2xl font-black uppercase text-[var(--ink)]">
                  No RSVP form linked
                </p>
                <button
                  type="button"
                  onClick={() => setSection("forms")}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl border-2 border-[var(--line-strong)] bg-[var(--pool)] px-4 py-2 text-xs font-semibold text-white"
                >
                  Create RSVP Form
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {forms.length > 1 && (
                      <select
                        value={activeForm.id}
                        onChange={(e) => setSelectedFormId(e.target.value)}
                        className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs font-semibold text-[var(--ink)]"
                      >
                        {forms.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.title}
                          </option>
                        ))}
                      </select>
                    )}
                    <div>
                      <h2 className="font-display text-xl font-black uppercase text-[var(--ink)]">
                        {activeForm.title}
                      </h2>
                      <p className="font-mono text-[11px] text-[var(--ink-muted)]">
                        Organized by {activeForm.organized_by || "µLearn CHN"} ·{" "}
                        {filteredResponses.length} guests
                      </p>
                    </div>
                  </div>

                  <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                    <div className="relative w-full sm:w-48">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
                      <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search guests..."
                        className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] py-1.5 pl-8 pr-3 text-xs outline-none focus:border-[var(--brand)]"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={loadingResponses}
                      onClick={() => refreshResponses(activeForm.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:border-[var(--brand)]"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${loadingResponses ? "animate-spin" : ""}`}
                      />
                      Refresh
                    </button>
                    <button
                      type="button"
                      onClick={() => copySheetsFormula(activeForm)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:border-[var(--brand)]"
                    >
                      {copiedSheets ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copiedSheets ? "Copied" : "Sheets"}
                    </button>
                    <a
                      href={`/api/forms/${activeForm.id}/export`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--brand)] px-3 py-1.5 text-xs font-semibold text-white hover:brightness-110"
                    >
                      <Download className="h-3.5 w-3.5" />
                      CSV
                    </a>
                  </div>
                </div>

                {filteredResponses.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[var(--line)] p-8 text-center text-xs text-[var(--ink-muted)]">
                    No guests match your search.
                  </div>
                ) : (
                  <div className="w-full max-w-full overflow-x-auto rounded-xl border border-[var(--line)]">
                    <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[var(--line)] bg-[var(--bg-soft)] text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                          <th className="px-3.5 py-2.5">Submitted</th>
                          <th className="px-3.5 py-2.5">Name</th>
                          <th className="px-3.5 py-2.5">Email</th>
                          {(activeForm.fields ?? []).map((f) => (
                            <th key={f.id} className="px-3.5 py-2.5">
                              {f.label}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--line)]">
                        {filteredResponses.map((row) => (
                          <tr key={row.id} className="hover:bg-[var(--bg-soft)]/40">
                            <td className="whitespace-nowrap px-3.5 py-2.5 font-mono text-[11px] text-[var(--ink-muted)]">
                              {new Date(row.submitted_at).toLocaleString("en-IN", {
                                day: "numeric",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </td>
                            <td className="px-3.5 py-2.5 font-semibold text-[var(--ink)]">
                              {row.respondent_name || "—"}
                            </td>
                            <td className="px-3.5 py-2.5 text-[var(--ink-muted)]">
                              {row.respondent_email || "—"}
                            </td>
                            {(activeForm.fields ?? []).map((f) => (
                              <td key={f.id} className="px-3.5 py-2.5 text-[var(--ink)]">
                                {renderAnswerCell(f, row.answers?.[f.id])}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {section === "insights" && <EventInsights id={event.id} draft={event.status === "draft"} />}

        {/* FORMS (Modify / Create Form) */}
        {section === "forms" && (
          <FormsPanel
            store={{ forms, setForms, actions }}
            events={[event]}
            rootDomain={rootDomain}
            defaultEventId={event.id}
          />
        )}

        {/* DETAILS */}
        {section === "details" && (
          <form
            onSubmit={handleSaveDetails}
            className="rounded-2xl border-2 border-[var(--line-strong)] bg-[var(--bg-elev)] p-5 shadow-[var(--shadow)] sm:p-6"
          >
            <fieldset disabled={savingDetails} className="min-w-0">
            <h2 className="mb-4 font-display text-xl font-black uppercase text-[var(--ink)]">
              Event Details
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={detailsForm.title}
                  onChange={(e) =>
                    setDetailsForm({ ...detailsForm, title: e.target.value })
                  }
                  className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2 text-sm outline-none focus:border-[var(--brand)]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  Tag / Category
                </label>
                <input
                  type="text"
                  value={detailsForm.tag}
                  onChange={(e) =>
                    setDetailsForm({ ...detailsForm, tag: e.target.value })
                  }
                  className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2 text-sm outline-none focus:border-[var(--brand)]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  Event date
                </label>
                <input
                  type="date"
                  required
                  value={detailsForm.event_sort_date}
                  onChange={(e) => setDetailsForm({ ...detailsForm, event_sort_date: e.target.value })}
                  className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2 text-sm outline-none focus:border-[var(--brand)]"
                />
              </div>
            </div>

            <div className="mt-4">
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                Description
              </label>
              <textarea
                rows={3}
                value={detailsForm.description}
                onChange={(e) =>
                  setDetailsForm({ ...detailsForm, description: e.target.value })
                }
                className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2 text-sm outline-none focus:border-[var(--brand)]"
              />
            </div>

            <div className="mt-4">
              <ImageUploadInput
                onBusyChange={setPosterBusy}
                label="Event Poster"
                folder="mulearn-chn/events"
                value={detailsForm.poster_url}
                onChange={(url) =>
                  setDetailsForm(prev => ({ ...prev, poster_url: url }))
                }
              />
            </div>

            </fieldset>
            <EventGallery gallery={gallery} disabled={savingDetails} />
            <div className="mt-5 flex items-center justify-between gap-4 border-t border-[var(--line)] pt-4">
              <span role="status" className="text-xs font-medium text-[var(--brand)]">
                {gallery.dirty && detailsMsg === "Event details saved." ? "" : detailsMsg}
              </span>
              <button
                type="submit"
                disabled={posterBusy || savingDetails || pendingStatus !== null}
                className="rounded-xl border-2 border-[var(--line-strong)] bg-[var(--pool)] px-5 py-2 text-xs font-semibold text-white shadow-[3px_3px_0_var(--line-strong)] disabled:opacity-60"
              >
                {savingDetails ? "Saving..." : "Save Details"}
              </button>
            </div>
          </form>
        )}

        {/* TEAM (Collaborator Event Admins) */}
        {section === "team" && (
          <div className="rounded-2xl border-2 border-[var(--line-strong)] bg-[var(--bg-elev)] p-5 shadow-[var(--shadow)] sm:p-6">
            <h2 className="font-display text-xl font-black uppercase text-[var(--ink)]">
              Event Team &amp; Collaborator Admins
            </h2>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              Invite external organization admins (e.g. IEEE, IEDC, TinkerHub) to administrate this event.
            </p>

            <div className="mt-4 space-y-2">
              {admins.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[var(--line)] p-6 text-center text-xs text-[var(--ink-muted)]">
                  No external event admins invited yet.
                </p>
              ) : (
                admins.map((adm) => (
                  <div
                    key={adm.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-4 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[var(--ink)]">
                        {adm.full_name || adm.email}
                        {adm.organization && (
                          <span className="ml-2 rounded bg-[var(--brand-soft)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--brand)]">
                            {adm.organization}
                          </span>
                        )}
                      </p>
                      {adm.full_name && (
                        <p className="truncate text-[11px] text-[var(--ink-muted)]">
                          {adm.email}
                        </p>
                      )}
                    </div>
                    {canManageAdmins && (
                      <button
                        type="button"
                        disabled={actions.pending.has(adm.id)}
                        aria-busy={actions.pending.has(adm.id)}
                        onClick={() => handleRemoveAdmin(adm.id)}
                        aria-label="Remove event admin"
                        className="text-red-500 hover:text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>

            {canManageAdmins && (
              <form
                onSubmit={handleInviteAdmin}
                className="mt-5 grid gap-2.5 border-t border-[var(--line)] pt-4 sm:grid-cols-2 lg:grid-cols-4"
              >
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="Collaborator email"
                  className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs outline-none focus:border-[var(--brand)]"
                />
                <input
                  type="text"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="Full name"
                  className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs outline-none focus:border-[var(--brand)]"
                />
                <input
                  type="text"
                  value={inviteOrg}
                  onChange={(e) => setInviteOrg(e.target.value)}
                  placeholder="Organization"
                  className="rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs outline-none focus:border-[var(--brand)]"
                />
                <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    minLength={6}
                    value={invitePassword}
                    onChange={(e) => setInvitePassword(e.target.value)}
                    placeholder="Password (opt)"
                    className="min-w-0 w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-xs outline-none focus:border-[var(--brand)]"
                  />
                  <button
                    type="submit"
                    disabled={inviting}
                    className="shrink-0 rounded-xl bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-60"
                  >
                    {inviting ? "..." : "Invite"}
                  </button>
                </div>
              </form>
            )}
            {adminFeedback && (
              <p className="mt-2 text-xs font-medium text-[var(--brand)]">
                {adminFeedback}
              </p>
            )}
          </div>
        )}

        {/* SETTINGS */}
        {section === "settings" && (
          <div className="space-y-4 rounded-2xl border-2 border-[var(--line-strong)] bg-[var(--bg-elev)] p-5 shadow-[var(--shadow)] sm:p-6">
            <h2 className="font-display text-xl font-black uppercase text-[var(--ink)]">
              Event &amp; Registration Settings
            </h2>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] p-4">
              <div>
                <p className="text-xs font-semibold text-[var(--ink)]">
                  Event Visibility
                </p>
                <p className="text-[11px] text-[var(--ink-muted)]">
                  Control whether this event is published on the public archive.
                </p>
              </div>
              <select
                aria-label="Event status"
                aria-busy={pendingStatus !== null}
                disabled={savingDetails || pendingStatus !== null}
                value={pendingStatus ?? event.status}
                onChange={(e) => handleStatusChange(e.target.value as EventStatus)}
                className="rounded-xl border border-[var(--line)] bg-[var(--bg-elev)] px-3 py-2 text-xs font-semibold text-[var(--ink)]"
              >
                <option value="published">Published</option>
                <option value="archived">Archived</option>
                <option value="draft">Draft</option>
              </select>
            </div>

            {forms.map((form) => (
              <div
                key={form.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] p-4"
              >
                <div>
                  <p className="text-xs font-semibold text-[var(--ink)]">
                    {form.title}
                  </p>
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    {form.is_open ? "Accepting registrations" : "Registrations closed"}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={actions.pending.has(form.id)}
                  aria-busy={actions.pending.has(form.id)}
                  onClick={() => actions.toggleForm(form, setForms)}
                  className={`rounded-xl border-2 px-3.5 py-1.5 text-xs font-semibold transition ${
                    form.is_open
                      ? "border-emerald-600 bg-emerald-500/15 text-emerald-700"
                      : "border-[var(--line-strong)] bg-[var(--bg-elev)] text-[var(--ink)]"
                  }`}
                >
                  {actions.pending.has(form.id) ? "Updating…" : form.is_open ? "Open (Click to Close)" : "Closed (Click to Open)"}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
