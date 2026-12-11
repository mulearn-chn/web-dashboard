import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "./supabase/server";
import { createSupabaseAdminClient } from "./supabase/admin";
import type { PortalMember } from "./types";

export function isPortalConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
      process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

/**
 * Resolves the signed-in user's portal_members record and auto-links user_id on first login.
 */
export async function getCurrentPortalMember(): Promise<PortalMember | null> {
  if (!isPortalConfigured()) return null;

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.email) return null;

  const admin = createSupabaseAdminClient();
  const { data: byUserId, error: idError } = await admin
    .from("portal_members")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (idError) {
    throw new Error(`Database permission/query error: ${idError.message}`);
  }

  if (byUserId) return byUserId as PortalMember;

  const { data: byEmail, error: emailError } = await admin
    .from("portal_members")
    .select("*")
    .ilike("email", user.email)
    .maybeSingle();

  if (emailError) {
    throw new Error(`Database permission/query error: ${emailError.message}`);
  }

  if (!byEmail) return null;

  // Bind user_id on initial login so RLS checks using auth.uid() succeed directly
  if (!byEmail.user_id) {
    await admin
      .from("portal_members")
      .update({ user_id: user.id })
      .eq("id", byEmail.id);
    return { ...(byEmail as PortalMember), user_id: user.id };
  }

  return byEmail as PortalMember;
}

export async function requirePortalMember(): Promise<PortalMember> {
  if (!isPortalConfigured()) {
    redirect("/login?error=config");
  }

  let member: PortalMember | null = null;
  try {
    member = await getCurrentPortalMember();
  } catch {
    redirect("/login?error=db");
  }

  if (member) return member;

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect("/login?error=no-member");
  }

  redirect("/login");
}
