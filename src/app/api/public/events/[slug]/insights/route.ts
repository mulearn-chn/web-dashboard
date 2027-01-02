import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { publicReport } from "@/lib/insights";

export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const headers = { "Cache-Control": "no-store" };
  const db = createSupabaseAdminClient();
  const { data, error } = await db.rpc("event_insights", { p_slug: slug, p_public: true });
  if (error) return new Response(null, { status: 503, headers });
  if (!data?.settings?.shared) return new Response(null, { status: 404, headers });
  return Response.json(publicReport(data), { headers });
}
