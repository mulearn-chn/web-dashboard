import { CalendarDays } from "lucide-react";
import { isFullPortalMember, requirePortalMember } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { PortalShell } from "@/components/PortalShell";
import { EventsManager } from "@/components/EventsManager";
import { PageHeader } from "@/components/PageHeader";
import type { PortalEvent } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function EventsPage() {
  const member = await requirePortalMember();
  const fullAccess = isFullPortalMember(member);
  const admin = createSupabaseAdminClient();
  let query = admin
    .from("events")
    .select("*")
    .order("event_sort_date", { ascending: false });

  if (!fullAccess) {
    const allowed = member.allowed_event_ids ?? [];
    query = allowed.length > 0 ? query.in("id", allowed) : query.limit(0);
  }

  const { data } = await query;

  const events = (data as PortalEvent[]) ?? [];

  return (
    <PortalShell member={member}>
      <PageHeader
        eyebrow="Chapter archive"
        title={
          <>
            Events &amp; <span className="text-[var(--brand)]">posters</span>
          </>
        }
        description="Upload posters, publish events, and keep the public chapter feed and archive in sync — every entry here is visible to students."
        action={
          <div className="inline-flex items-center gap-2.5 rounded-full border border-[var(--line)] bg-[var(--bg-elev)] px-4 py-2.5 shadow-[var(--shadow)]">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--brand-soft)] text-[var(--brand)]">
              <CalendarDays className="h-4 w-4" />
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-display text-[15px] font-semibold text-[var(--ink)]">
                {events.length}
              </span>
              <span className="mt-1 text-[9px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                In archive
              </span>
            </span>
          </div>
        }
      />
      <EventsManager initialEvents={events} canCreateOrInvite={fullAccess} />
    </PortalShell>
  );
}
