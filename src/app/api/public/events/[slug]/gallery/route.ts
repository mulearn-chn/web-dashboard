import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isPortalConfigured } from "@/lib/auth";
import { validGallery } from "@/lib/gallery";

const headers = { "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" };

export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!isPortalConfigured()) return new Response(null, { status: 503, headers });
  const { data, error } = await createSupabaseAdminClient()
    .from("events")
    .select("id, gallery_urls")
    .eq("slug", slug)
    .in("status", ["published", "archived"])
    .maybeSingle();
  if (error) return new Response(null, { status: 503, headers });
  if (!data) return new Response(null, { status: 404, headers });
  if (!validGallery(data.gallery_urls, data.id, process.env.CLOUDINARY_CLOUD_NAME)) {
    return new Response(null, { status: 503, headers });
  }
  return Response.json({ gallery_urls: data.gallery_urls }, { headers });
}
