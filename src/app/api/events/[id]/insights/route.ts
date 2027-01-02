import { canAccessEvent, getCurrentPortalMember } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { AdminReport, Sharing } from "@/lib/insights";

type Context = { params: Promise<{ id: string }> };
const reply = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

async function handle(request: Request, { params }: Context) {
  const { id } = await params;
  const member = await getCurrentPortalMember();
  const canPublish = member?.role === "admin";
  if (!member || !canAccessEvent(member, id) || (request.method === "PATCH" && !canPublish)) {
    return reply({ error: "Access denied." }, 403);
  }
  const db = createSupabaseAdminClient();
  const { data: event, error } = await db.from("events").select("slug,status").eq("id", id).maybeSingle();
  if (error || !event) return reply({ error: "Event unavailable." }, 404);
  const { data, error: unavailable } = await db.rpc("event_insights", { p_slug: event.slug, p_public: false });
  const report = data as AdminReport;
  if (unavailable || !report || report.eventId !== id) {
    return reply({ error: "Insights unavailable. Check the event insights migration and try again." }, 503);
  }
  // Edited/deleted questions must not block disabling an old share link.
  const current = new Set(report.charts.map(c => c.key));
  report.settings.charts = report.settings.charts.filter(key => current.has(key));
  if (request.method === "GET") return reply({ report, canPublish });

  const body: Sharing = await request.json().catch(() => null);
  if (!body || [body.shared, body.timing, body.traffic, body.tracking].some(v => typeof v !== "boolean") ||
      !Array.isArray(body.charts) || body.charts.length > 12 ||
      body.charts.some(key => typeof key !== "string" || !report.charts.some(c => c.key === key))) {
    return reply({ error: "Check the selected charts and try again." }, 400);
  }
  if (body.shared && event.status === "draft") return reply({ error: "Publish the event before sharing." }, 400);
  const settings = {
    shared: body.shared, timing: body.timing, tracking: body.tracking,
    traffic: body.tracking && body.traffic, charts: [...new Set(body.charts)],
  };
  const { error: failed } = await db.from("event_insight_settings").upsert({
    event_id: id, shared: settings.shared, timing: settings.timing, traffic: settings.traffic,
    charts: settings.charts,
    tracking_since: settings.tracking ? report.visits?.since ?? new Date().toISOString() : null,
  });
  if (failed) return reply({ error: "Could not save settings. Please retry." }, 503);
  return reply({ settings });
}

export { handle as GET, handle as PATCH };
