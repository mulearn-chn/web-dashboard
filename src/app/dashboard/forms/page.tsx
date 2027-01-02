import { FileSpreadsheet } from "lucide-react";
import { isFullPortalMember, requirePortalMember } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { PortalShell } from "@/components/PortalShell";
import { FormsManager } from "@/components/FormsManager";
import { PageHeader } from "@/components/PageHeader";
import type { RsvpForm } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function FormsPage() {
  const member = await requirePortalMember();
  const fullAccess = isFullPortalMember(member);
  const admin = createSupabaseAdminClient();
  const allowed = member.allowed_event_ids ?? [];

  let formsQuery = admin
    .from("rsvp_forms")
    .select("*, rsvp_responses(count)")
    .order("created_at", { ascending: false });
  let eventsQuery = admin
    .from("events")
    .select("id, title, status, event_month, event_date_label")
    .order("event_sort_date", { ascending: false });

  if (!fullAccess) {
    formsQuery =
      allowed.length > 0 ? formsQuery.in("event_id", allowed) : formsQuery.limit(0);
    eventsQuery =
      allowed.length > 0 ? eventsQuery.in("id", allowed) : eventsQuery.limit(0);
  }

  const [{ data: forms, error }, { data: events }] = await Promise.all([
    formsQuery,
    eventsQuery,
  ]);
  if (error) {
    return (
      <PortalShell member={member}>
        <p role="alert">Could not load forms and registration counts.{" "}
          <a href="/dashboard/forms" className="underline">Try again</a>
        </p>
      </PortalShell>
    );
  }

  const enrichedForms: RsvpForm[] = (forms ?? []).map(({ rsvp_responses, ...form }) => ({
    ...form,
    response_count: rsvp_responses?.[0]?.count ?? 0,
  } as RsvpForm));

  const totalResponses = enrichedForms.reduce(
    (sum, form) => sum + (form.response_count ?? 0),
    0
  );

  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3001";

  return (
    <PortalShell member={member}>
      <PageHeader
        eyebrow="Unified Forms Studio"
        title={
          <>
            All Forms &amp; <span className="text-[var(--brand)]">Data Collection</span>
          </>
        }
        description="View every event RSVP and standalone data collection form in one place, inspect responses, and create new data collection forms. Event-specific RSVP forms are created from each event’s dashboard."
        action={
          <div className="inline-flex items-center gap-2.5 rounded-full border border-[var(--line)] bg-[var(--bg-elev)] px-4 py-2.5 shadow-[var(--shadow)]">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--brand-soft)] text-[var(--brand)]">
              <FileSpreadsheet className="h-4 w-4" />
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-display text-[15px] font-semibold text-[var(--ink)]">
                {totalResponses}
              </span>
              <span className="mt-1 text-[9px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                Registrations
              </span>
            </span>
          </div>
        }
      />
      <FormsManager
        initialForms={enrichedForms}
        events={events ?? []}
        rootDomain={rootDomain}
      />
    </PortalShell>
  );
}
