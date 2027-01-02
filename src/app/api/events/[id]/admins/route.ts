import { NextResponse } from "next/server";
import { canAccessEvent, ensureAuthUser, getCurrentPortalMember, isFullPortalMember } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const member = await getCurrentPortalMember();
  if (!member) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!canAccessEvent(member, id)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("event_admins")
    .select("*")
    .eq("event_id", id)
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: "Could not load collaborators." }, { status: 500 });
  }

  return NextResponse.json({ admins: data ?? [] });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const member = await getCurrentPortalMember();
  if (!member) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isFullPortalMember(member)) {
    return NextResponse.json(
      { error: "Only chapter portal members can invite event admins." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const body = (await request.json()) as {
    email?: string;
    full_name?: string;
    organization?: string;
    password?: string;
  };

  const email = body.email?.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json(
      { error: "A valid email address is required." },
      { status: 400 }
    );
  }

  if (body.password && body.password.trim().length > 0 && body.password.trim().length < 6) {
    return NextResponse.json(
      { error: "Password must be at least 6 characters." },
      { status: 400 }
    );
  }

  const fullName = body.full_name?.trim() ?? "";
  let authResult: { userId: string | null; generatedPassword: string | null };
  try {
    authResult = await ensureAuthUser(email, fullName, body.password);
  } catch {
    return NextResponse.json(
      { error: "Could not create the login. Check the email and password requirements." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("event_admins")
    .insert({
      event_id: id,
      email,
      full_name: fullName,
      organization: body.organization?.trim() ?? "",
      invited_by: member.user_id,
    })
    .select("*")
    .single();

  if (error) {
    const msg = error.code === "23505"
      ? `${email} is already an admin for this event.`
      : "Could not add collaborator.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  return NextResponse.json(
    { admin: data, password: authResult.generatedPassword },
    { status: 201 }
  );
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const member = await getCurrentPortalMember();
  if (!member) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isFullPortalMember(member)) {
    return NextResponse.json(
      { error: "Only chapter portal members can remove event admins." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const { searchParams } = new URL(request.url);
  const adminId = searchParams.get("adminId");
  if (!adminId) {
    return NextResponse.json({ error: "adminId is required." }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from("event_admins")
    .delete()
    .eq("id", adminId)
    .eq("event_id", id);

  if (error) {
    return NextResponse.json({ error: "Could not remove collaborator." }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
