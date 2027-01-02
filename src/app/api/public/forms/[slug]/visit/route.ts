import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const session = req.headers.get("x-visit-session");
  if (!session || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(session) ||
      req.headers.get("sec-fetch-site") === "cross-site" || req.headers.get("sec-gpc") === "1") {
    return new Response(null, { status: 400 });
  }
  // The database rechecks event publication and opt-in for every visit.
  const { error } = await createSupabaseAdminClient().rpc("record_event_visit", { p_slug: slug, p_session: session });
  return new Response(null, { status: error ? 503 : 204 });
}
