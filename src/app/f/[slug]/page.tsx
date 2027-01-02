import { cache } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isPortalConfigured } from "@/lib/auth";
import { FormVisit } from "@/components/FormVisit";
import { PublicRsvpForm } from "@/components/PublicRsvpForm";
import type { FormField } from "@/lib/types";

export const dynamic = "force-dynamic";

const loadForm = cache(async (slug: string) => {
  if (!isPortalConfigured()) return null;

  const admin = createSupabaseAdminClient();
  const { data: form } = await admin
    .from("rsvp_forms")
    .select(
      "id,title,description,subdomain_slug,banner_url,organized_by,organizer_logo_url,accent_color,fields,max_responses,is_open,event_id"
    )
    .eq("subdomain_slug", slug.toLowerCase())
    .maybeSingle();

  return form;
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const form = await loadForm(slug).catch(() => null);

  if (!form) {
    return { title: "Form not found | µLearn CHN" };
  }

  return {
    title: `${form.title} | µLearn CHN`,
    description:
      form.description?.slice(0, 160) ||
      `Register for ${form.title} with µLearn CHN, College of Engineering Chengannur.`,
  };
}

export default async function PublicFormPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const form = await loadForm(slug);

  if (!form) {
    notFound();
  }

  const admin = createSupabaseAdminClient();

  let isFull = false;
  if (form.max_responses) {
    const { count, error: countError } = await admin
      .from("rsvp_responses")
      .select("id", { count: "exact", head: true })
      .eq("form_id", form.id);
    if (countError || count == null) {
      return (
        <main className="mx-auto max-w-xl px-6 py-24 text-center">
          <p>We couldn&apos;t check availability. Please try again in a moment.</p>
          <a className="mt-4 inline-block underline" href={`/f/${form.subdomain_slug}`}>Try again</a>
        </main>
      );
    }
    isFull = count >= form.max_responses;
  }

  let eventTitle: string | null = null;
  let eventDate: string | null = null;

  let tracking = false;
  if (form.event_id) {
    const [{ data: event }, { data: metrics }] = await Promise.all([
      admin.from("events")
        .select("title,event_month,event_date_label,event_sort_date,status")
        .eq("id", form.event_id)
        .maybeSingle(),
      admin.from("event_insight_settings")
        .select("tracking_since")
        .eq("event_id", form.event_id)
        .maybeSingle(),
    ]);
    tracking = event?.status === "published" && Boolean(metrics?.tracking_since);

    if (event) {
      eventTitle = event.title;
      eventDate = [event.event_month, event.event_date_label]
        .filter(Boolean)
        .join(" ");
    }
  }

  return (
    <>
    {tracking && <FormVisit eventId={form.event_id} slug={form.subdomain_slug} />}
    <PublicRsvpForm
      slug={form.subdomain_slug}
      title={form.title}
      description={form.description ?? ""}
      bannerUrl={form.banner_url}
      organizedBy={form.organized_by ?? "µLearn CHN"}
      organizerLogoUrl={form.organizer_logo_url ?? null}
      accentColor={form.accent_color ?? null}
      fields={(form.fields as FormField[]) ?? []}
      isOpen={Boolean(form.is_open)}
      isFull={isFull}
      eventTitle={eventTitle}
      eventDate={eventDate}
    />
    </>
  );
}
