import { formatAnswer, type FormField, type RsvpResponse } from "./types";

function sanitizeCell(raw: string): string {
  // Prefix formula-triggering leading characters to keep Excel/Google Sheets exports safe
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildResponsesCsv(
  fields: FormField[],
  responses: RsvpResponse[],
  includeBom = true
): string {
  const headers = ["Submitted At", ...fields.map((f) => f.label)];

  const rows = responses.map((res) => [
    new Date(res.submitted_at).toISOString(),
    ...fields.map((f) => formatAnswer(res.answers?.[f.id])),
  ]);

  const lines = [headers, ...rows].map((row) =>
    row.map((cell) => sanitizeCell(String(cell ?? ""))).join(",")
  );

  return `${includeBom ? "\uFEFF" : ""}${lines.join("\r\n")}`;
}
