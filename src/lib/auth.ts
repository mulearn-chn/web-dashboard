import { randomBytes } from "node:crypto";
import { cache } from "react";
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

export function isFullPortalMember(member: PortalMember): boolean {
  return member.role === "admin" || member.role === "documentation";
}

export function canAccessEvent(
  member: PortalMember,
  eventId: string | null | undefined
): boolean {
  if (isFullPortalMember(member)) return true;
  if (!eventId) return false;
  return Boolean(member.allowed_event_ids?.includes(eventId));
}

/**
 * Ensures a Supabase Auth user exists for the given email.
 * If no password is supplied, generates a temporary password for new accounts.
 * Returns { userId, generatedPassword } (generatedPassword is null if user already existed).
 */
export async function ensureAuthUser(
  email: string,
  fullName: string,
  password?: string
): Promise<{ userId: string | null; generatedPassword: string | null }> {
  const admin = createSupabaseAdminClient();
  const cleanPassword = password?.trim();
  const initialPassword =
    cleanPassword && cleanPassword.length >= 6
      ? cleanPassword
      : "Chn!" + randomBytes(18).toString("base64url");

  const { data, error } = await admin.auth.admin.createUser({
    email: email.trim().toLowerCase(),
    password: initialPassword,
    email_confirm: true,
    user_metadata: fullName ? { full_name: fullName } : undefined,
  });

  if (error) {
    // If the user already has a Supabase Auth account, don't fail the invite
    if (/already|exists|registered/i.test(error.message)) {
      return { userId: null, generatedPassword: null };
    }
    throw new Error(error.message);
  }

  return {
    userId: data.user?.id ?? null,
    generatedPassword: initialPassword,
  };
}

// React's cache is scoped to the current server render. Never cache a user
// or role across requests, including when a membership has just been revoked.
const verifiedUser = cache(async () => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  return error ? null : data.user;
});

/**
 * Resolves the signed-in user's portal_members record (or event_admins invites)
 * and auto-links user_id on first login.
 */
export async function getCurrentPortalMember(): Promise<PortalMember | null> {
  if (!isPortalConfigured()) return null;

  const user = await verifiedUser();

  if (!user?.email || !user.email_confirmed_at) return null;
  const email = user.email.trim().toLowerCase();

  const admin = createSupabaseAdminClient();
  const { data: byUserId, error: idError } = await admin
    .from("portal_members")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (idError) {
    throw new Error("Could not check portal membership.");
  }

  if (byUserId) {
    return byUserId.user_id === user.id ? byUserId as PortalMember : null;
  }

  // Legacy invitations may use mixed case. Verify each match literally
  // and only claim a membership if the row is still unlinked.
  const pattern = email.replace(/[\\%_]/g, "\\$&");
  const [{ data: byEmail, error: emailError }, { data: invites, error: inviteError }] =
    await Promise.all([
      admin.from("portal_members").select("*").ilike("email", pattern).maybeSingle(),
      admin.from("event_admins").select("id,event_id,email,full_name,organization,created_at")
        .ilike("email", pattern),
    ]);
  if (emailError) throw new Error("Could not check portal membership.");
  if (byEmail?.email?.toLowerCase() === email) {
    if (byEmail.user_id) return byEmail.user_id === user.id ? byEmail as PortalMember : null;
    const { data: linked, error } = await admin.from("portal_members")
      .update({ user_id: user.id }).eq("id", byEmail.id).eq("email", byEmail.email)
      .is("user_id", null).select("*").maybeSingle();
    if (error || linked?.user_id !== user.id) return null;
    return linked as PortalMember;
  }
  if (inviteError || !invites?.length) return null;
  const eventInvites = invites.filter(row => row.email?.toLowerCase() === email);
  if (!eventInvites.length) return null;

  const allowedEventIds = Array.from(
    new Set(eventInvites.map((row) => row.event_id as string).filter(Boolean))
  );

  return {
    id: `event_admin_${user.id}`,
    user_id: user.id,
    email: user.email,
    full_name:
      (eventInvites[0]?.full_name as string)?.trim() ||
      user.email.split("@")[0] ||
      "Event Admin",
    role: "event_admin",
    created_at:
      (eventInvites[0]?.created_at as string) || new Date().toISOString(),
    allowed_event_ids: allowedEventIds,
  };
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

  const user = await verifiedUser();

  if (user) {
    redirect("/login?error=no-member");
  }

  redirect("/login");
}
