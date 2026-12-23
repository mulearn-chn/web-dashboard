import { notFound } from "next/navigation";
import { canAccessEvent, isFullPortalMember, requirePortalMember } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { PortalShell } from "@/components/PortalShell";
import { EventDashboard } from "@/components/EventDashboard";
import type { EventAdmin, PortalEvent, RsvpForm, RsvpResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function EventDetailDashboardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const member = await requirePortalMember();

  if (!canAccessEvent(member, id)) {
    notFound();
  }

  const admin = createSupabaseAdminClient();
  const [{ data: event }, { data: forms }, { data: admins }] = await Promise.all([
    admin.from("events").select("*").eq("id", id).maybeSingle(),
    admin
      .from("rsvp_forms")
      .select("*")
      .eq("event_id", id)
      .order("created_at", { ascending: false }),
    admin
      .from("event_admins")
      .select("*")
      .eq("event_id", id)
      .order("created_at", { ascending: true }),
  ]);

  if (!event) {
    notFound();
  }

  const formList = (forms as RsvpForm[]) ?? [];
  const formIds = formList.map((f) => f.id);

  const initialResponses: Record<string, RsvpResponse[]> = {};
  if (formIds.length > 0) {
    const { data: respRows } = await admin
      .from("rsvp_responses")
      .select("*")
      .in("form_id", formIds)
      .order("submitted_at", { ascending: false });

    for (const row of (respRows as RsvpResponse[]) ?? []) {
      if (!initialResponses[row.form_id]) initialResponses[row.form_id] = [];
      initialResponses[row.form_id].push(row);
    }
  }

  const enrichedForms = formList.map((f) => ({
    ...f,
    response_count: initialResponses[f.id]?.length ?? 0,
  }));

  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3001";

  return (
    <PortalShell member={member}>
      <EventDashboard
        initialEvent={event as PortalEvent}
        initialForms={enrichedForms}
        initialResponses={initialResponses}
        initialAdmins={(admins as EventAdmin[]) ?? []}
        rootDomain={rootDomain}
        canManageAdmins={isFullPortalMember(member)}
      />
    </PortalShell>
  );
}
