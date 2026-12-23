import { NextResponse } from "next/server";
import { getCurrentPortalMember, isFullPortalMember } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { normalizeSlug } from "@/lib/types";

export async function GET() {
  const member = await getCurrentPortalMember();
  if (!member) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  let query = admin
    .from("events")
    .select("*")
    .order("event_sort_date", { ascending: false });

  if (!isFullPortalMember(member)) {
    const allowed = member.allowed_event_ids ?? [];
    if (allowed.length === 0) return NextResponse.json({ events: [] });
    query = query.in("id", allowed);
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ events: data ?? [] });
}

export async function POST(request: Request) {
  const member = await getCurrentPortalMember();
  if (!member) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isFullPortalMember(member)) {
    return NextResponse.json(
      { error: "Only chapter portal members can create new events." },
      { status: 403 }
    );
  }

  const body = (await request.json()) as {
    title?: string;
    slug?: string;
    tag?: string;
    academic_year?: string;
    event_month?: string;
    event_date_label?: string;
    event_sort_date?: string;
    description?: string;
    poster_url?: string;
    is_featured?: boolean;
    status?: "draft" | "published" | "archived";
  };

  if (
    !body.title?.trim() ||
    !body.description?.trim() ||
    !body.poster_url?.trim() ||
    !body.event_month?.trim() ||
    !body.event_date_label?.trim()
  ) {
    return NextResponse.json(
      { error: "Title, month, date, description, and a poster are required." },
      { status: 400 }
    );
  }

  const slug =
    normalizeSlug(body.slug || body.title) || `event-${Date.now().toString(36)}`;

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("events")
    .insert({
      title: body.title.trim(),
      slug,
      tag: body.tag?.trim() || "Workshop",
      academic_year: body.academic_year?.trim() || "2025-26",
      event_month: body.event_month.trim(),
      event_date_label: body.event_date_label.trim(),
      event_sort_date: body.event_sort_date || new Date().toISOString().slice(0, 10),
      description: body.description.trim(),
      poster_url: body.poster_url.trim(),
      is_featured: Boolean(body.is_featured),
      status: body.status ?? "published",
      created_by: member.user_id,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ event: data }, { status: 201 });
}
