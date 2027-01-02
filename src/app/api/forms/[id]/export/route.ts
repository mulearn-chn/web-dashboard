import { NextResponse } from "next/server";
import { canAccessEvent, getCurrentPortalMember } from "@/lib/auth";
import { buildResponsesCsv } from "@/lib/csv";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { FormField, RsvpResponse } from "@/lib/types";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const url = new URL(request.url);
  const token = url.searchParams.get("token");
  const forSheets = url.searchParams.get("format") === "sheets";

  const admin = createSupabaseAdminClient();
  const { data: form, error: formError } = await admin
    .from("rsvp_forms")
    .select("id,event_id,title,subdomain_slug,fields,export_token")
    .eq("id", id)
    .maybeSingle();

  if (formError || !form) {
    return NextResponse.json({ error: "Form not found." }, { status: 404 });
  }

  // Allow either signed-in portal members OR Google Sheets IMPORTDATA with matching export_token
  const tokenValid = Boolean(token && token === form.export_token);
  if (!tokenValid) {
    const member = await getCurrentPortalMember();
    if (!member) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!canAccessEvent(member, form.event_id)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  const { data: responses, error: resError } = await admin
    .from("rsvp_responses")
    .select("*")
    .eq("form_id", id)
    .order("submitted_at", { ascending: false });

  if (resError) {
    return NextResponse.json({ error: "Could not export responses." }, { status: 500 });
  }

  const csv = buildResponsesCsv(
    (form.fields as FormField[]) ?? [],
    (responses as RsvpResponse[]) ?? [],
    !forSheets
  );

  const safeFilename = `${form.subdomain_slug || "rsvp"}-responses.csv`;
  const headers: Record<string, string> = {
    "Content-Type": "text/csv; charset=utf-8",
    "Cache-Control": "no-store",
  };
  if (!forSheets) {
    headers["Content-Disposition"] = `attachment; filename="${safeFilename}"`;
  }

  return new NextResponse(csv, { status: 200, headers });
}
