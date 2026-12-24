import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isPortalConfigured } from "@/lib/auth";

export const dynamic = "force-dynamic";

const headers = { "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" };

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
  rsvp_responses: { count: number }[];
};

export async function GET() {
  if (!isPortalConfigured()) {
    return NextResponse.json(
      { events: [], configured: false },
      { headers }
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
    return NextResponse.json({ error: "Could not load events." }, { status: 503, headers });
  }

  const events = (data ?? []) as PublicEventRow[];

  // Attach the RSVP form linked to each event so the public site can show a
  // Register button that points at the real form.
  const { data: forms, error: formsError } = await admin
    .from("rsvp_forms")
    .select("id,event_id,subdomain_slug,is_open,max_responses,rsvp_responses(count)")
    .not("event_id", "is", null);

  // Keep the schedule and archive available during a registration lookup
  // failure. No form should be advertised until availability is confirmed.
  if (formsError) console.error("Registration availability unavailable", formsError.code);
  const formRows = (formsError ? [] : forms ?? []) as LinkedFormRow[];
  const isFull = (form: LinkedFormRow) =>
    form.max_responses !== null &&
    (form.rsvp_responses?.[0]?.count ?? form.max_responses) >= form.max_responses;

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
    { headers }
  );
}
