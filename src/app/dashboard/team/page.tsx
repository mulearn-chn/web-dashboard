import { redirect } from "next/navigation";
import { Users } from "lucide-react";
import { requirePortalMember } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { PortalShell } from "@/components/PortalShell";
import { TeamManager } from "@/components/TeamManager";
import { PageHeader } from "@/components/PageHeader";
import type { PortalMember } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function TeamPage() {
  const member = await requirePortalMember();
  if (member.role !== "admin") {
    redirect("/dashboard");
  }

  const admin = createSupabaseAdminClient();
  const { data } = await admin
    .from("portal_members")
    .select("*")
    .order("created_at", { ascending: true });

  const members = (data as PortalMember[]) ?? [];

  return (
    <PortalShell member={member}>
      <PageHeader
        eyebrow="Access & permissions"
        title={
          <>
            Team &amp; <span className="text-[var(--brand)]">roles</span>
          </>
        }
        description="Control who can manage the chapter. Admins get full access, while Documentation members can publish events, posters, and RSVP forms."
        action={
          <div className="inline-flex items-center gap-2.5 rounded-full border border-[var(--line)] bg-[var(--bg-elev)] px-4 py-2.5 shadow-[var(--shadow)]">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--brand-soft)] text-[var(--brand)]">
              <Users className="h-4 w-4" />
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-display text-[15px] font-semibold text-[var(--ink)]">
                {members.length}
              </span>
              <span className="mt-1 text-[9px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                Team members
              </span>
            </span>
          </div>
        }
      />
      <TeamManager initialMembers={members} currentId={member.id} />
    </PortalShell>
  );
}
