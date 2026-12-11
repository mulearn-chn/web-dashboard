import { NextResponse } from "next/server";
import { getCurrentPortalMember } from "@/lib/auth";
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

  const [{ data: form, error: formErr }, { data: responses, error: resErr }] =
    await Promise.all([
      admin.from("rsvp_forms").select("*").eq("id", id).single(),
      admin
        .from("rsvp_responses")
        .select("*")
        .eq("form_id", id)
        .order("submitted_at", { ascending: false }),
    ]);

  if (formErr || !form) {
    return NextResponse.json({ error: "Form not found." }, { status: 404 });
  }
  if (resErr) {
    return NextResponse.json({ error: resErr.message }, { status: 500 });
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
    "fields",
    "max_responses",
    "is_open",
  ]) {
    if (key in body) updates[key] = body[key];
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("rsvp_forms")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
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
  const { error } = await admin.from("rsvp_forms").delete().eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
