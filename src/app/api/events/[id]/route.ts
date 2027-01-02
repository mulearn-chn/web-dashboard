import { validGallery } from "@/lib/gallery";
import { eventDate } from "@/lib/event-date";
import { NextResponse } from "next/server";
import { canAccessEvent, getCurrentPortalMember, isFullPortalMember } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const member = await getCurrentPortalMember();
  if (!member) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!canAccessEvent(member, id)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = (await request.json()) as Record<string, unknown>;
  const allowed = [
    "title",
    "tag",
    "academic_year",
    "description",
    "poster_url",
    "is_featured",
    "status",
  ];

  const updates: Record<string, unknown> = {};
  if ("gallery_urls" in body) {
    if (!validGallery(body.gallery_urls, id, process.env.CLOUDINARY_CLOUD_NAME)) {
      return NextResponse.json({ error: "Invalid or duplicate gallery photos." }, { status: 400 });
    }
    updates.gallery_urls = body.gallery_urls;
  }
  if ("event_sort_date" in body || "event_month" in body || "event_date_label" in body) {
    const date = eventDate(body.event_sort_date);
    if (!date) {
      return NextResponse.json({ error: "Supply a valid event date to change the date labels." }, { status: 400 });
    }
    Object.assign(updates, date);
  }
  for (const key of allowed) {
    if (key in body) updates[key] = body[key];
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("events")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: "Could not update event." }, { status: 400 });
  }
  return NextResponse.json({ event: data });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const member = await getCurrentPortalMember();
  if (!member) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isFullPortalMember(member)) {
    return NextResponse.json(
      { error: "Only chapter portal members can delete events." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("events").delete().eq("id", id);

  if (error) {
    return NextResponse.json({ error: "Could not delete event." }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
