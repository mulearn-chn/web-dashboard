import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  isUploadedFile,
  type FormAnswer,
  type FormField,
  type UploadedFile,
} from "@/lib/types";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_FILES_PER_FIELD = 5;

function isCloudinaryUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" &&
      (parsed.hostname === "res.cloudinary.com" ||
        parsed.hostname.endsWith(".cloudinary.com"))
    );
  } catch {
    return false;
  }
}

function cleanFileList(value: unknown): UploadedFile[] {
  const items = Array.isArray(value) ? value : value ? [value] : [];
  return items
    .filter(isUploadedFile)
    .filter((file) => isCloudinaryUrl(file.url))
    .slice(0, MAX_FILES_PER_FIELD)
    .map((file) => ({
      url: file.url,
      name: String(file.name).slice(0, 180),
      size: Math.max(0, Number(file.size) || 0),
      type: String(file.type || "application/octet-stream"),
    }));
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const admin = createSupabaseAdminClient();

  const { data: form, error: formError } = await admin
    .from("rsvp_forms")
    .select("id,fields,is_open")
    .eq("subdomain_slug", slug.toLowerCase())
    .maybeSingle();

  if (formError) return NextResponse.json({ error: "Please try again shortly." }, { status: 503 });
  if (!form) return NextResponse.json({ error: "Form not found." }, { status: 404 });

  const body = await request.json().catch(() => null);
  if (!body?.answers || typeof body.answers !== "object" || Array.isArray(body.answers) ||
      (body.submissionId != null && (typeof body.submissionId !== "string" ||
        !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(body.submissionId)))) {
    return NextResponse.json({ error: "Invalid submission." }, { status: 400 });
  }

  if (!form.is_open && !body.submissionId) {
    return NextResponse.json({ error: "Registrations are closed for this form." }, { status: 403 });
  }

  const fields = (form.fields as FormField[]) ?? [];
  const rawAnswers: Record<string, unknown> = body.answers;
  const cleanAnswers: Record<string, FormAnswer> = {};

  for (const field of fields) {
    const raw = rawAnswers[field.id];

    if (field.type === "file") {
      const files = cleanFileList(raw);
      if (field.required && files.length === 0) {
        return NextResponse.json(
          { error: `Please upload a file for “${field.label}”.` },
          { status: 400 }
        );
      }
      if (!field.multiple && files.length > 1) {
        return NextResponse.json(
          { error: `Only one file is allowed for “${field.label}”.` },
          { status: 400 }
        );
      }
      if (files.length > 0) {
        cleanAnswers[field.id] =
          field.multiple || files.length > 1 ? files : files[0];
      }
      continue;
    }

    if (field.type === "checkbox" || field.type === "multiselect") {
      const options = (field.options ?? []).filter(Boolean);
      if (field.type === "checkbox" && options.length === 0) {
        const checked =
          raw === true || raw === "true" || raw === "on" || raw === "Yes";
        if (field.required && !checked) {
          return NextResponse.json(
            { error: `Please tick “${field.label}”.` },
            { status: 400 }
          );
        }
        if (checked) cleanAnswers[field.id] = "Yes";
        continue;
      }

      const values = Array.isArray(raw) ? raw : raw ? [raw] : [];
      if (values.some(value => typeof value !== "string" || !options.includes(value))) {
        return NextResponse.json({ error: "Choose only the listed options." }, { status: 400 });
      }
      const selected = [...new Set<string>(values)];
      if (field.required && selected.length === 0) {
        return NextResponse.json(
          { error: `Please choose at least one option for “${field.label}”.` },
          { status: 400 }
        );
      }
      if (selected.length > 0) cleanAnswers[field.id] = selected;
      continue;
    }

    const value = String(raw ?? "").trim();
    if (field.required && !value) {
      return NextResponse.json(
        { error: `“${field.label}” is required.` },
        { status: 400 }
      );
    }

    if (value && field.type === "email" && !EMAIL_REGEX.test(value)) {
      return NextResponse.json(
        { error: `Please enter a valid email for “${field.label}”.` },
        { status: 400 }
      );
    }

    if (value && field.type === "url") {
      try {
        const parsed = new URL(value);
        if (!["http:", "https:"].includes(parsed.protocol)) throw new Error();
      } catch {
        return NextResponse.json(
          { error: `Please enter a valid link for “${field.label}”.` },
          { status: 400 }
        );
      }
    }

    if (value) cleanAnswers[field.id] = value.slice(0, 5000);
  }

  const emailField = fields.find((field) => field.type === "email" && cleanAnswers[field.id]);
  const nameField =
    fields.find(
      (field) =>
        /name/i.test(field.label) &&
        !["file", "checkbox", "radio", "select", "date"].includes(field.type)
    ) ?? fields.find((field) => field.type === "text");

  const email = emailField ? String(cleanAnswers[emailField.id] ?? "") : "";
  const name = nameField ? String(cleanAnswers[nameField.id] ?? "") : "";

  const { error: insertError } = await admin.from("rsvp_responses").insert({
    form_id: form.id,
    submission_id: body.submissionId ?? null,
    respondent_name: name,
    respondent_email: email,
    answers: cleanAnswers,
  });

  // The BEFORE INSERT trigger locks the form and rechecks availability.
  // An exact retry of a committed request succeeds even after the last seat fills.
  if (insertError && insertError.code !== "PR001") {
    switch (insertError.code) {
      case "PR002":
        return NextResponse.json({ error: "This response was already sent with different answers." }, { status: 409 });
      case "PR003":
        return NextResponse.json({ error: "Registrations are closed for this form." }, { status: 403 });
      case "PR004":
        return NextResponse.json({ error: "Already registered. We have your registration for this event." }, { status: 409 });
      case "PR005":
        return NextResponse.json({ error: "This form has reached its maximum capacity." }, { status: 409 });
      default:
        return NextResponse.json({ error: "We could not save your answers. Please try again." }, { status: 503 });
    }
  }

  return NextResponse.json(
    { ok: true, message: "Response recorded!" },
    { status: 201 }
  );
}
