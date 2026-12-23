import { NextResponse } from "next/server";
import { canAccessEvent, getCurrentPortalMember, isFullPortalMember } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  normalizeSlug,
  RESERVED_SUBDOMAINS,
  SUBDOMAIN_REGEX,
  type FormField,
} from "@/lib/types";

export async function GET() {
  const member = await getCurrentPortalMember();
  if (!member) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  let query = admin
    .from("rsvp_forms")
    .select("*")
    .order("created_at", { ascending: false });

  if (!isFullPortalMember(member)) {
    const allowed = member.allowed_event_ids ?? [];
    if (allowed.length === 0) return NextResponse.json({ forms: [] });
    query = query.in("event_id", allowed);
  }

  const { data: forms, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const { data: counts } = await admin
    .from("rsvp_responses")
    .select("form_id");

  const countMap = new Map<string, number>();
  for (const row of counts ?? []) {
    const id = row.form_id as string;
    countMap.set(id, (countMap.get(id) ?? 0) + 1);
  }

  const enriched = (forms ?? []).map((f) => ({
    ...f,
    response_count: countMap.get(f.id as string) ?? 0,
  }));

  return NextResponse.json({ forms: enriched });
}

export async function POST(request: Request) {
  const member = await getCurrentPortalMember();
  if (!member) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as {
    title?: string;
    description?: string;
    event_id?: string | null;
    subdomain_slug?: string;
    banner_url?: string | null;
    organized_by?: string;
    organizer_logo_url?: string | null;
    accent_color?: string | null;
    fields?: FormField[];
    max_responses?: number | null;
    is_open?: boolean;
  };

  if (!isFullPortalMember(member) && !canAccessEvent(member, body.event_id)) {
    return NextResponse.json(
      { error: "You can only create forms for events you administrate." },
      { status: 403 }
    );
  }

  if (!body.title?.trim()) {
    return NextResponse.json({ error: "Form title is required." }, { status: 400 });
  }

  const slug = normalizeSlug(body.subdomain_slug || body.title);
  if (!SUBDOMAIN_REGEX.test(slug)) {
    return NextResponse.json(
      {
        error:
          "Subdomain must be 3–50 lowercase letters, numbers, or hyphens (cannot start/end with a hyphen).",
      },
      { status: 400 }
    );
  }

  if (RESERVED_SUBDOMAINS.has(slug)) {
    return NextResponse.json(
      { error: `Subdomain "${slug}" is reserved. Choose another name.` },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("rsvp_forms")
    .insert({
      title: body.title.trim(),
      description: body.description?.trim() ?? "",
      event_id: body.event_id || null,
      subdomain_slug: slug,
      banner_url: body.banner_url?.trim() || null,
      organized_by: body.organized_by?.trim() || "µLearn CHN",
      organizer_logo_url: body.organizer_logo_url?.trim() || null,
      accent_color: body.accent_color?.trim() || null,
      fields: Array.isArray(body.fields) ? body.fields : [],
      max_responses:
        body.max_responses && Number(body.max_responses) > 0
          ? Number(body.max_responses)
          : null,
      is_open: body.is_open ?? true,
      created_by: member.user_id,
    })
    .select("*")
    .single();

  if (error) {
    const msg = error.message.includes("duplicate")
      ? `Subdomain "${slug}" is already taken.`
      : error.message;
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  return NextResponse.json({ form: { ...data, response_count: 0 } }, { status: 201 });
}
