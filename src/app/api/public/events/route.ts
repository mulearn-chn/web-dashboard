import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isPortalConfigured } from "@/lib/auth";

type PublicEventRow = {
  id: string;
  title: string;
  slug: string;
  tag: string | null;
  academic_year: string | null;
  event_month: string | null;
  event_date_label: string | null;
  event_sort_date: string | null;
  description: string | null;
  poster_url: string | null;
  is_featured: boolean | null;
  status: string;
};

type LinkedFormRow = {
  id: string;
  event_id: string | null;
  subdomain_slug: string;
  is_open: boolean;
  max_responses: number | null;
};

export async function GET() {
  if (!isPortalConfigured()) {
    return NextResponse.json(
      { events: [], configured: false },
      { headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("events")
    .select(
      "id,title,slug,tag,academic_year,event_month,event_date_label,event_sort_date,description,poster_url,is_featured,status"
    )
    .in("status", ["published", "archived"])
    .order("event_sort_date", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const events = (data ?? []) as PublicEventRow[];

  // Attach the RSVP form linked to each event so the public site can show a
  // Register button that points at the real form.
  const { data: forms } = await admin
    .from("rsvp_forms")
    .select("id,event_id,subdomain_slug,is_open,max_responses")
    .not("event_id", "is", null);

  const formRows = (forms ?? []) as LinkedFormRow[];
  const formIds = formRows.map((form) => form.id);

  const counts = new Map<string, number>();
  if (formIds.length > 0) {
    const { data: responses } = await admin
      .from("rsvp_responses")
      .select("form_id")
      .in("form_id", formIds);

    for (const row of responses ?? []) {
      const id = row.form_id as string;
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }

  const isFull = (form: LinkedFormRow) =>
    Boolean(
      form.max_responses && (counts.get(form.id) ?? 0) >= form.max_responses
    );

  const formByEvent = new Map<string, LinkedFormRow>();
  for (const form of formRows) {
    if (!form.event_id) continue;
    const existing = formByEvent.get(form.event_id);
    // Prefer a usable form (open and not full) when several are linked.
    const score = (candidate: LinkedFormRow) =>
      Number(candidate.is_open && !isFull(candidate));
    if (!existing || score(form) > score(existing)) {
      formByEvent.set(form.event_id, form);
    }
  }

  const enriched = events.map((event) => {
    const form = formByEvent.get(event.id);
    const registrationOpen = form ? form.is_open && !isFull(form) : false;
    return {
      ...event,
      registration_slug: form?.subdomain_slug ?? null,
      registration_open: registrationOpen,
      registration_url: form ? `/f/${form.subdomain_slug}` : null,
    };
  });

  return NextResponse.json(
    { events: enriched, configured: true },
    {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "s-maxage=60, stale-while-revalidate=300",
      },
    }
  );
}
