import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isPortalConfigured } from "@/lib/auth";
import { uploadFileToCloudinary } from "@/lib/cloudinary";
import type { FormField, UploadedFile } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isPortalConfigured()) {
    return NextResponse.json({ error: "Uploads are not available right now." }, { status: 503 });
  }

  try {
    const payload = await request.formData();
    const slug = String(payload.get("slug") ?? "").trim().toLowerCase();
    const fieldId = String(payload.get("fieldId") ?? "").trim();
    const file = payload.get("file");

    if (!slug || !fieldId) {
      return NextResponse.json({ error: "Missing form details." }, { status: 400 });
    }

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Choose a file to upload." }, { status: 400 });
    }

    const admin = createSupabaseAdminClient();
    const { data: form, error: formError } = await admin
      .from("rsvp_forms")
      .select("id,fields,is_open,max_responses")
      .eq("subdomain_slug", slug)
      .maybeSingle();

    if (formError || !form) {
      return NextResponse.json({ error: "Form not found." }, { status: 404 });
    }

    if (!form.is_open) {
      return NextResponse.json(
        { error: "Registrations are closed for this form." },
        { status: 403 }
      );
    }

    if (form.max_responses) {
      const { count } = await admin
        .from("rsvp_responses")
        .select("id", { count: "exact", head: true })
        .eq("form_id", form.id);

      if ((count ?? 0) >= form.max_responses) {
        return NextResponse.json(
          { error: "This form has reached its capacity." },
          { status: 409 }
        );
      }
    }

    const fields = (form.fields as FormField[]) ?? [];
    const field = fields.find((item) => item.id === fieldId);

    if (!field || field.type !== "file") {
      return NextResponse.json(
        { error: "This form is not accepting file uploads for that question." },
        { status: 400 }
      );
    }

    const uploaded = await uploadFileToCloudinary(
      file,
      `mulearn-chn/rsvp/${slug}`
    );

    const result: UploadedFile = {
      url: uploaded.url,
      name: file.name.slice(0, 180) || "Attachment",
      size: uploaded.bytes || file.size,
      type: file.type || "application/octet-stream",
    };

    return NextResponse.json({ file: result }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "That file could not be uploaded.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
