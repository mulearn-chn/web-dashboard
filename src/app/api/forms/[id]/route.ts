import { NextResponse } from "next/server";
import { canAccessEvent, getCurrentPortalMember, isFullPortalMember } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { normalizeSlug, RESERVED_SUBDOMAINS, SUBDOMAIN_REGEX } from "@/lib/types";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const member = await getCurrentPortalMember();
  if (!member) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const admin = createSupabaseAdminClient();

  let query = admin.from("rsvp_forms").select("*").eq("id", id);
  if (!isFullPortalMember(member)) query = query.in("event_id", member.allowed_event_ids ?? []);
  const { data: form, error: formErr } = await query.maybeSingle();

  if (formErr || !form) {
    return NextResponse.json({ error: "Form not found." }, { status: 404 });
  }
  if (!canAccessEvent(member, form.event_id as string | null)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { data: responses, error: resErr } = await admin.from("rsvp_responses")
    .select("*").eq("form_id", id).order("submitted_at", { ascending: false });
  if (resErr) {
    return NextResponse.json({ error: "Could not load responses." }, { status: 500 });
  }

  return NextResponse.json({ form, responses: responses ?? [] });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const member = await getCurrentPortalMember();
  if (!member) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = (await request.json()) as Record<string, unknown>;
  const updates: Record<string, unknown> = {};

  if (typeof body.subdomain_slug === "string") {
    const slug = normalizeSlug(body.subdomain_slug);
    if (!SUBDOMAIN_REGEX.test(slug) || RESERVED_SUBDOMAINS.has(slug)) {
      return NextResponse.json(
        { error: "Invalid or reserved subdomain slug." },
        { status: 400 }
      );
    }
    updates.subdomain_slug = slug;
  }

  for (const key of [
    "title",
    "description",
    "event_id",
    "banner_url",
    "organized_by",
    "organizer_logo_url",
    "accent_color",
    "fields",
    "max_responses",
    "is_open",
  ]) {
    if (key in body) updates[key] = body[key];
  }

  const admin = createSupabaseAdminClient();
  const scoped = !isFullPortalMember(member);
  if (scoped && "event_id" in updates &&
      !canAccessEvent(member, typeof updates.event_id === "string" ? updates.event_id : null)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  let query = admin.from("rsvp_forms").update(updates).eq("id", id);
  if (scoped) query = query.in("event_id", member.allowed_event_ids ?? []);
  const { data, error } = await query.select("*").maybeSingle();
  if (error) return NextResponse.json({ error: "Could not update form." }, { status: 400 });
  if (!data) return NextResponse.json({ error: "Form not found." }, { status: 404 });
  return NextResponse.json({ form: data });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const member = await getCurrentPortalMember();
  if (!member) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const admin = createSupabaseAdminClient();
  let query = admin.from("rsvp_forms").delete().eq("id", id);
  if (!isFullPortalMember(member)) query = query.in("event_id", member.allowed_event_ids ?? []);
  const { data, error } = await query.select("id").maybeSingle();
  if (!error && !data) return NextResponse.json({ error: "Form not found." }, { status: 404 });
  if (error) {
    return NextResponse.json({ error: "Could not delete form." }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
