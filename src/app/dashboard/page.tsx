import Link from "next/link";
import {
  ArrowUpRight,
  Activity,
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Database,
  FileSpreadsheet,
  Globe,
  Image as ImageIcon,
  Layers,
  Plus,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import { requirePortalMember } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { PortalShell } from "@/components/PortalShell";
import {
  EventMix,
  RegistrationPulse,
  type DailyPoint,
  type StatusRow,
} from "@/components/DashboardInsights";
import type { PortalEvent, RsvpForm } from "@/lib/types";

export const dynamic = "force-dynamic";

type ResponseRow = {
  id?: string;
  form_id: string;
  respondent_name?: string;
  respondent_email?: string;
  submitted_at: string;
};

function formatDateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function buildDailySeries(rows: ResponseRow[], days = 14): DailyPoint[] {
  const counts = new Map<string, number>();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = new Date(today);
    date.setDate(today.getDate() - offset);
    counts.set(date.toISOString().slice(0, 10), 0);
  }

  for (const row of rows) {
    const date = new Date(row.submitted_at);
    if (Number.isNaN(date.getTime())) continue;
    const key = date.toISOString().slice(0, 10);
    if (counts.has(key)) {
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries()).map(([date, count]) => {
    const parsed = new Date(`${date}T00:00:00`);
    return {
      date,
      label: parsed.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
      count,
    };
  });
}

export default async function DashboardHomePage() {
  const member = await requirePortalMember();
  const admin = createSupabaseAdminClient();

  const since = new Date();
  since.setHours(0, 0, 0, 0);
  since.setDate(since.getDate() - 13);

  const [
    eventsCountResult,
    formsCountResult,
    responsesCountResult,
    teamCountResult,
    eventsListResult,
    formsListResult,
    responseDatesResult,
    formIdRowsResult,
    recentResponsesResult,
  ] = await Promise.all([
    admin.from("events").select("id", { count: "exact", head: true }),
    admin.from("rsvp_forms").select("id", { count: "exact", head: true }),
    admin.from("rsvp_responses").select("id", { count: "exact", head: true }),
    admin.from("portal_members").select("id", { count: "exact", head: true }),
    admin
      .from("events")
      .select(
        "id, title, status, tag, event_month, event_date_label, event_sort_date, poster_url, is_featured, created_at"
      )
      .order("event_sort_date", { ascending: false }),
    admin
      .from("rsvp_forms")
      .select("id, title, is_open, created_at, subdomain_slug, max_responses")
      .order("created_at", { ascending: false }),
    admin
      .from("rsvp_responses")
      .select("form_id, submitted_at")
      .gte("submitted_at", since.toISOString()),
    admin.from("rsvp_responses").select("form_id"),
    admin
      .from("rsvp_responses")
      .select("id, form_id, respondent_name, respondent_email, submitted_at")
      .order("submitted_at", { ascending: false })
      .limit(6),
  ]);

  const eventCount = eventsCountResult.count;
  const formCount = formsCountResult.count;
  const responseCount = responsesCountResult.count;
  const teamCount = teamCountResult.count;

  const events = (eventsListResult.data as Partial<PortalEvent>[] | null) ?? [];
  const forms = (formsListResult.data as Partial<RsvpForm>[] | null) ?? [];
  const responseDates = (responseDatesResult.data as ResponseRow[] | null) ?? [];
  const formIdRows = (formIdRowsResult.data as { form_id: string }[] | null) ?? [];
  const recentResponses =
    (recentResponsesResult.data as ResponseRow[] | null) ?? [];

  const recentEvents = events.slice(0, 4);

  const dbHealthy = ![
    eventsCountResult,
    formsCountResult,
    responsesCountResult,
    teamCountResult,
    eventsListResult,
    formsListResult,
    responseDatesResult,
    formIdRowsResult,
    recentResponsesResult,
  ].some((result) => result.error);

  const uploadsHealthy = Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );

  const firstName = member.full_name.split(" ")[0] || "there";

  const statusCounts = events.reduce<Record<string, number>>((acc, event) => {
    const status = event.status ?? "draft";
    acc[status] = (acc[status] ?? 0) + 1;
    return acc;
  }, {});

  const statusRows: StatusRow[] = [
    { label: "Published", count: statusCounts.published ?? 0, tone: "brand" },
    { label: "Draft", count: statusCounts.draft ?? 0, tone: "amber" },
    { label: "Archived", count: statusCounts.archived ?? 0, tone: "muted" },
  ];

  const formCounts = new Map<string, number>();
  for (const row of formIdRows) {
    formCounts.set(row.form_id, (formCounts.get(row.form_id) ?? 0) + 1);
  }

  const topForms = forms
    .map((form) => ({
      ...form,
      responses: formCounts.get(form.id ?? "") ?? 0,
    }))
    .sort((a, b) => b.responses - a.responses)
    .slice(0, 4);

  const maxFormResponses = Math.max(1, ...topForms.map((form) => form.responses));
  const formTitleById = new Map(
    forms.map((form) => [form.id ?? "", form.title ?? "RSVP form"])
  );
  const openForms = forms.filter((form) => form.is_open).length;
  const dailySeries = buildDailySeries(responseDates);
  const registrationsLast7 = dailySeries
    .slice(-7)
    .reduce((sum, point) => sum + point.count, 0);

  const closedForms = forms.filter((form) => !form.is_open).length;
  const emptyForms = forms.filter(
    (form) => (formCounts.get(form.id ?? "") ?? 0) === 0
  ).length;

  const attentionItems = [
    {
      label: "Draft events",
      count: statusCounts.draft ?? 0,
      copy: "Hidden from the public chapter site until published.",
      href: "/dashboard/events",
    },
    {
      label: "Closed RSVP forms",
      count: closedForms,
      copy: "Reopen them when the next registration drive starts.",
      href: "/dashboard/forms",
    },
    {
      label: "Forms without responses",
      count: emptyForms,
      copy: "Share the subdomain link to start collecting sign-ups.",
      href: "/dashboard/forms",
    },
  ].filter((item) => item.count > 0);

  const cards = [
    {
      label: "Events published",
      value: eventCount ?? 0,
      href: "/dashboard/events",
      icon: CalendarDays,
      hint: "Posters & archive",
    },
    {
      label: "RSVP forms",
      value: formCount ?? 0,
      href: "/dashboard/forms",
      icon: FileSpreadsheet,
      hint: `${openForms} currently open`,
    },
    {
      label: "Registrations",
      value: responseCount ?? 0,
      href: "/dashboard/forms",
      icon: Globe,
      hint: `${registrationsLast7} in the last 7 days`,
    },
    {
      label: "Portal team",
      value: teamCount ?? 0,
      href: member.role === "admin" ? "/dashboard/team" : "/dashboard",
      icon: Users,
      hint: "Admin & docs",
    },
  ];

  const quickActions = [
    {
      label: "Publish an event",
      copy: "Upload a poster and push it to the chapter site.",
      href: "/dashboard/events",
      icon: CalendarDays,
    },
    {
      label: "Build an RSVP form",
      copy: "Add a custom subdomain and collect registrations.",
      href: "/dashboard/forms",
      icon: FileSpreadsheet,
    },
    ...(member.role === "admin"
      ? [
          {
            label: "Manage team access",
            copy: "Invite admins and documentation members.",
            href: "/dashboard/team",
            icon: Users,
          },
        ]
      : []),
  ];

  const initials = member.full_name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  return (
    <PortalShell member={member}>
      {/* Hero */}
      <section className="portal-rise relative overflow-hidden rounded-[2rem] border border-[var(--line)] bg-[var(--bg-elev)] p-6 shadow-[var(--shadow)] sm:p-8 lg:p-10">
        <div
          className="pointer-events-none absolute -right-24 -top-28 h-[340px] w-[340px] rounded-full bg-[radial-gradient(circle,rgba(46,133,254,0.18)_0%,transparent_68%)] blur-2xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-32 left-1/3 h-[260px] w-[260px] rounded-full bg-[radial-gradient(circle,rgba(46,133,254,0.1)_0%,transparent_70%)] blur-2xl"
          aria-hidden="true"
        />

        <div className="relative grid gap-8 lg:grid-cols-[1.25fr_0.75fr] lg:items-center lg:gap-12">
          <div>
            <div className="mb-5 inline-flex items-center gap-2.5 rounded-full border border-[var(--line)] bg-[var(--bg-soft)] px-3.5 py-2">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--brand)] opacity-40" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[var(--brand)]" />
              </span>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--ink-muted)]">
                Chapter control room
              </p>
            </div>

            <h1 className="font-display text-[clamp(30px,4.6vw,48px)] font-semibold leading-[1.03] tracking-[-0.04em] text-[var(--ink)]">
              Welcome back, {firstName}.
            </h1>
            <p className="mt-4 max-w-[560px] text-[14px] leading-[1.8] text-[var(--ink-muted)] sm:text-[15px]">
              Publish events, keep posters and banners tidy, and run RSVP forms
              for µLearn CHN. The pulse below shows what the chapter has been
              collecting over the last two weeks.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/dashboard/events"
                className="group inline-flex items-center gap-2 rounded-full bg-[var(--brand)] px-5 py-3 text-[13px] font-semibold text-white shadow-[0_10px_24px_rgba(46,133,254,0.24)] transition-all duration-300 hover:-translate-y-0.5 hover:brightness-110 hover:shadow-[0_14px_30px_rgba(46,133,254,0.32)]"
              >
                <Plus className="h-4 w-4" />
                New event
              </Link>
              <Link
                href="/dashboard/forms"
                className="group inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--bg)] px-5 py-3 text-[13px] font-semibold text-[var(--ink)] transition-all duration-300 hover:-translate-y-0.5 hover:border-[var(--line-strong)] hover:text-[var(--brand)]"
              >
                <FileSpreadsheet className="h-4 w-4" />
                Build RSVP form
              </Link>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-[var(--ink-muted)]">
              <span className="inline-flex items-center gap-1.5">
                {dbHealthy ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-[var(--brand)]" />
                ) : (
                  <AlertCircle className="h-3.5 w-3.5 text-red-500" />
                )}
                <span className={dbHealthy ? "" : "text-red-600"}>
                  {dbHealthy ? "Supabase connected" : "Database needs attention"}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                {uploadsHealthy ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-[var(--brand)]" />
                ) : (
                  <AlertCircle className="h-3.5 w-3.5 text-red-500" />
                )}
                <span className={uploadsHealthy ? "" : "text-red-600"}>
                  {uploadsHealthy ? "Uploads ready" : "Uploads not configured"}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Activity className="h-3.5 w-3.5 text-[var(--brand)]" />
                Public feed live
              </span>
            </div>
          </div>

          {/* Session card */}
          <div className="rounded-3xl border border-[var(--line)] bg-[var(--bg)]/80 p-5 backdrop-blur sm:p-6">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--brand)] text-sm font-semibold text-white">
                {initials || "µ"}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[var(--ink)]">
                  {member.full_name}
                </p>
                <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[var(--brand)]">
                  {member.role} access
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-3 border-t border-[var(--line)] pt-4">
              <div className="flex items-center justify-between gap-3 text-[12px]">
                <span className="inline-flex items-center gap-2 text-[var(--ink-muted)]">
                  <Layers className="h-3.5 w-3.5" />
                  Workspace
                </span>
                <span className="font-semibold text-[var(--ink)]">µLearn CHN</span>
              </div>
              <div className="flex items-center justify-between gap-3 text-[12px]">
                <span className="inline-flex items-center gap-2 text-[var(--ink-muted)]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Chapter code
                </span>
                <span className="font-semibold text-[var(--ink)]">CHN</span>
              </div>
              <div className="flex items-center justify-between gap-3 text-[12px]">
                <span className="inline-flex items-center gap-2 text-[var(--ink-muted)]">
                  <Database className="h-3.5 w-3.5" />
                  Data layer
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 font-semibold ${
                    dbHealthy ? "text-emerald-600" : "text-red-600"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      dbHealthy ? "bg-emerald-500" : "bg-red-500"
                    }`}
                  />
                  {dbHealthy ? "Healthy" : "Needs attention"}
                </span>
              </div>
            </div>

            <p className="mt-4 rounded-xl bg-[var(--brand-soft)] px-3.5 py-2.5 text-[11px] leading-relaxed text-[var(--brand-ink)]">
              Signed in as <span className="font-semibold">{member.email}</span>
            </p>
          </div>
        </div>
      </section>

      {/* Stats */}
      <div className="mt-6 grid gap-3 sm:mt-8 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
        {cards.map((card, index) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              href={card.href}
              className={`portal-rise portal-rise-delay-${index + 1} group relative overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--bg-elev)] p-5 transition-all duration-300 hover:-translate-y-1 hover:border-[var(--line-strong)] hover:shadow-[var(--shadow)]`}
            >
              <div className="flex items-start justify-between gap-3">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand)] transition-transform duration-300 group-hover:scale-105">
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <ArrowUpRight className="h-4 w-4 text-[var(--ink-muted)] opacity-0 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[var(--brand)] group-hover:opacity-100" />
              </div>
              <p className="mt-5 font-display text-[32px] leading-none tracking-[-0.03em] text-[var(--ink)]">
                {card.value}
              </p>
              <p className="mt-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                {card.label}
              </p>
              <p className="mt-1 text-[11px] text-[var(--ink-muted)]">{card.hint}</p>
            </Link>
          );
        })}
      </div>

      {/* Analytics */}
      <div className="mt-6 grid gap-4 sm:mt-8 lg:grid-cols-[1.42fr_0.58fr]">
        <section className="portal-rise portal-rise-delay-2 rounded-3xl border border-[var(--line)] bg-[var(--bg-elev)] p-5 shadow-[var(--shadow)] sm:p-6">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-[var(--brand)]" />
                <h2 className="font-display text-lg font-semibold tracking-[-0.01em] text-[var(--ink)]">
                  Registration pulse
                </h2>
              </div>
              <p className="mt-1 text-[12px] text-[var(--ink-muted)]">
                Daily RSVP submissions across every open form.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--bg)] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
              <Clock3 className="h-3 w-3 text-[var(--brand)]" />
              Last 14 days
            </span>
          </div>
          <RegistrationPulse series={dailySeries} />
        </section>

        <section className="portal-rise portal-rise-delay-3 rounded-3xl border border-[var(--line)] bg-[var(--bg-elev)] p-5 shadow-[var(--shadow)] sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold tracking-[-0.01em] text-[var(--ink)]">
                Event mix
              </h2>
              <p className="mt-1 text-[12px] text-[var(--ink-muted)]">
                Where the archive stands right now.
              </p>
            </div>
            <Link
              href="/dashboard/events"
              className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-[var(--brand)] transition-colors hover:text-[var(--brand-ink)]"
            >
              Manage
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-5">
            <EventMix rows={statusRows} />
          </div>

          <div className="mt-5 grid gap-2 border-t border-[var(--line)] pt-4">
            <div className="flex items-center justify-between gap-3 text-[11.5px]">
              <span className="text-[var(--ink-muted)]">Open RSVP forms</span>
              <span className="font-semibold tabular-nums text-[var(--ink)]">
                {openForms} / {forms.length}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 text-[11.5px]">
              <span className="text-[var(--ink-muted)]">Registrations this week</span>
              <span className="font-semibold tabular-nums text-[var(--ink)]">
                {registrationsLast7}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Forms + recent registrations */}
      <div className="mt-6 grid gap-4 sm:mt-8 lg:grid-cols-[0.9fr_1.1fr]">
        <section className="portal-rise portal-rise-delay-2 rounded-3xl border border-[var(--line)] bg-[var(--bg-elev)] p-5 shadow-[var(--shadow)] sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold tracking-[-0.01em] text-[var(--ink)]">
                Top forms
              </h2>
              <p className="mt-1 text-[12px] text-[var(--ink-muted)]">
                Ranked by all-time registrations.
              </p>
            </div>
            <FileSpreadsheet className="h-4 w-4 text-[var(--brand)]" />
          </div>

          {topForms.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--line)] px-6 py-10 text-center">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--brand-soft)] text-[var(--brand)]">
                <FileSpreadsheet className="h-4 w-4" />
              </span>
              <p className="mt-3 text-sm font-semibold text-[var(--ink)]">
                No forms yet
              </p>
              <p className="mt-1 max-w-[240px] text-[12px] text-[var(--ink-muted)]">
                Build an RSVP form to start seeing registration trends here.
              </p>
            </div>
          ) : (
            <div className="space-y-3.5">
              {topForms.map((form) => (
                <Link
                  key={form.id}
                  href="/dashboard/forms"
                  className="block rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3.5 transition-colors hover:border-[var(--line-strong)]"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block truncate text-[12.5px] font-semibold text-[var(--ink)]">
                        {form.title}
                      </span>
                      <span className="mt-0.5 block text-[10px] text-[var(--ink-muted)]">
                        {form.is_open ? "Open for responses" : "Closed"}
                      </span>
                    </span>
                    <span className="shrink-0 font-display text-[16px] tabular-nums text-[var(--brand)]">
                      {form.responses}
                    </span>
                  </div>
                  <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[var(--bg-soft)]">
                    <div
                      className="h-full rounded-full bg-[var(--brand)]"
                      style={{
                        width: `${Math.max(
                          form.responses > 0 ? 6 : 0,
                          Math.round((form.responses / maxFormResponses) * 100)
                        )}%`,
                      }}
                    />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="portal-rise portal-rise-delay-3 rounded-3xl border border-[var(--line)] bg-[var(--bg-elev)] p-5 shadow-[var(--shadow)] sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold tracking-[-0.01em] text-[var(--ink)]">
                Latest registrations
              </h2>
              <p className="mt-1 text-[12px] text-[var(--ink-muted)]">
                The newest responses across all forms.
              </p>
            </div>
            <Link
              href="/dashboard/forms"
              className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-[var(--brand)] transition-colors hover:text-[var(--brand-ink)]"
            >
              View forms
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {recentResponses.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--line)] px-6 py-10 text-center">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--brand-soft)] text-[var(--brand)]">
                <Users className="h-4 w-4" />
              </span>
              <p className="mt-3 text-sm font-semibold text-[var(--ink)]">
                No registrations yet
              </p>
              <p className="mt-1 max-w-[260px] text-[12px] text-[var(--ink-muted)]">
                Once students start responding, their names and forms will show
                up here.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {recentResponses.map((response, index) => {
                const name = response.respondent_name || "µLearner";
                const initials = name
                  .split(" ")
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((part) => part[0]?.toUpperCase())
                  .join("");
                return (
                  <div
                    key={response.id ?? `${response.form_id}-${index}`}
                    className="flex items-center gap-3 rounded-2xl border border-transparent p-2.5 transition-colors hover:border-[var(--line)] hover:bg-[var(--bg-soft)]"
                  >
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--brand-soft)] text-[11px] font-semibold text-[var(--brand)]">
                      {initials || "µ"}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px] font-semibold text-[var(--ink)]">
                        {name}
                      </span>
                      <span className="block truncate text-[10.5px] text-[var(--ink-muted)]">
                        {response.respondent_email || "No email provided"} ·{" "}
                        {formTitleById.get(response.form_id) ?? "RSVP form"}
                      </span>
                    </span>
                    <span className="shrink-0 text-right text-[10px] tabular-nums text-[var(--ink-muted)]">
                      {formatDateTime(response.submitted_at)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Activity + quick actions */}
      <div className="mt-6 grid gap-4 sm:mt-8 lg:grid-cols-[1.35fr_0.65fr]">
        <section className="portal-rise portal-rise-delay-2 rounded-3xl border border-[var(--line)] bg-[var(--bg-elev)] p-5 shadow-[var(--shadow)] sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold tracking-[-0.01em] text-[var(--ink)]">
                Recent events
              </h2>
              <p className="mt-1 text-[12px] text-[var(--ink-muted)]">
                The latest additions to the chapter archive.
              </p>
            </div>
            <Link
              href="/dashboard/events"
              className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-[var(--brand)] transition-colors hover:text-[var(--brand-ink)]"
            >
              View all
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {recentEvents.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--line)] px-6 py-12 text-center">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--brand-soft)] text-[var(--brand)]">
                <CalendarDays className="h-5 w-5" />
              </span>
              <p className="mt-3 text-sm font-semibold text-[var(--ink)]">
                No events yet
              </p>
              <p className="mt-1 max-w-[260px] text-[12px] text-[var(--ink-muted)]">
                Publish your first event to light up the public chapter site.
              </p>
              <Link
                href="/dashboard/events"
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[var(--brand)] px-4 py-2 text-[11px] font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                Add event
              </Link>
            </div>
          ) : (
            <div className="space-y-2.5">
              {recentEvents.map((event) => (
                <Link
                  key={event.id}
                  href={`/dashboard/events/${event.id}`}
                  className="group flex items-center gap-3 rounded-2xl border border-transparent p-2 transition-all duration-300 hover:border-[var(--line)] hover:bg-[var(--bg-soft)] sm:gap-4"
                >
                  <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--bg-soft)] sm:h-16 sm:w-16">
                    {event.poster_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={event.poster_url}
                        alt={event.title ?? "Event poster"}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center text-[var(--ink-muted)]">
                        <ImageIcon className="h-5 w-5" />
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-[13px] font-semibold text-[var(--ink)] sm:text-sm">
                        {event.title}
                      </p>
                      {event.is_featured && (
                        <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-[var(--ink-muted)] sm:text-[12px]">
                      {event.tag} &middot; {event.event_month}{" "}
                      {event.event_date_label}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.12em] ${
                      event.status === "published"
                        ? "bg-emerald-100 text-emerald-700"
                        : event.status === "draft"
                          ? "bg-amber-100 text-amber-700"
                          : "bg-[var(--bg-soft)] text-[var(--ink-muted)]"
                    }`}
                  >
                    {event.status}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>

        <div className="space-y-4">
          <section className="portal-rise portal-rise-delay-3 rounded-3xl border border-[var(--line)] bg-[var(--bg-elev)] p-5 shadow-[var(--shadow)] sm:p-6">
            <h2 className="font-display text-lg font-semibold tracking-[-0.01em] text-[var(--ink)]">
              Quick actions
            </h2>
            <div className="mt-4 space-y-2">
              {quickActions.map((action) => {
                const Icon = action.icon;
                return (
                  <Link
                    key={action.label}
                    href={action.href}
                    className="group flex items-start gap-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3.5 transition-all duration-300 hover:-translate-y-0.5 hover:border-[var(--line-strong)] hover:bg-[var(--bg-elev)]"
                  >
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand)]">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--ink)]">
                        {action.label}
                        <ArrowUpRight className="h-3 w-3 text-[var(--brand)] opacity-0 transition-all duration-300 group-hover:opacity-100" />
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-relaxed text-[var(--ink-muted)]">
                        {action.copy}
                      </span>
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>

          <section className="portal-rise portal-rise-delay-4 rounded-3xl border border-[var(--line)] bg-[var(--bg-elev)] p-5 shadow-[var(--shadow)] sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-semibold tracking-[-0.01em] text-[var(--ink)]">
                Needs attention
              </h2>
              {attentionItems.length > 0 ? (
                <AlertCircle className="h-4 w-4 text-amber-500" />
              ) : (
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              )}
            </div>

            {attentionItems.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-4">
                <p className="text-[12px] font-semibold text-[var(--ink)]">
                  Everything is in good shape
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-[var(--ink-muted)]">
                  No drafts, closed forms, or empty forms waiting on you right
                  now.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-2.5">
                {attentionItems.map((item) => (
                  <Link
                    key={item.label}
                    href={item.href}
                    className="group flex items-start justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-3 transition-colors hover:border-[var(--line-strong)]"
                  >
                    <span className="min-w-0">
                      <span className="block text-[12px] font-semibold text-[var(--ink)]">
                        {item.label}
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-relaxed text-[var(--ink-muted)]">
                        {item.copy}
                      </span>
                    </span>
                    <span className="mt-0.5 inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--brand-soft)] px-2.5 py-1 text-[10px] font-semibold tabular-nums text-[var(--brand)]">
                      {item.count}
                      <ArrowUpRight className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Pipeline strip */}
      <section className="portal-rise mt-6 rounded-3xl border border-[var(--line)] bg-[var(--bg-elev)] p-5 shadow-[var(--shadow)] sm:mt-8 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-md">
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[var(--brand)]">
              How it flows
            </p>
            <h2 className="mt-2 font-display text-xl font-semibold tracking-[-0.02em] text-[var(--ink)]">
              From upload to the public site.
            </h2>
          </div>
          <div className="grid flex-1 gap-2.5 sm:grid-cols-3 lg:max-w-[720px]">
            {[
              { icon: ImageIcon, label: "Media", copy: "Poster is uploaded" },
              { icon: Database, label: "Archive", copy: "Details are stored" },
              { icon: Globe, label: "Public feed", copy: "Site updates" },
            ].map((step, index) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.label}
                  className="flex items-center gap-3 rounded-2xl border border-[var(--line)] bg-[var(--bg)] px-3.5 py-3"
                >
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--brand-soft)] text-[var(--brand)]">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span>
                    <span className="block text-[11px] font-semibold text-[var(--ink)]">
                      {index + 1}. {step.label}
                    </span>
                    <span className="block text-[10px] text-[var(--ink-muted)]">
                      {step.copy}
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </PortalShell>
  );
}
