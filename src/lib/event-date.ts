// Calendar dates are campus days. Never infer them from the server's clock.
export function eventDate(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  if (value.startsWith("0000-")) return null;
  const date = new Date(value + "T00:00:00Z");
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null;
  return {
    event_sort_date: value,
    event_month: date.toLocaleString("en-US", { month: "short", timeZone: "UTC" }),
    event_date_label: value.slice(8) + "/" + value.slice(5, 7),
  };
}
