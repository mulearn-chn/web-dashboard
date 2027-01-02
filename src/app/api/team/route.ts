import { NextResponse } from "next/server";
import { ensureAuthUser, getCurrentPortalMember } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { PortalRole } from "@/lib/types";

export async function GET() {
  const member = await getCurrentPortalMember();
  if (!member) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (member.role !== "admin") return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("portal_members")
    .select("*")
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: "Could not load team." }, { status: 500 });
  }
  return NextResponse.json({ members: data ?? [] });
}

export async function POST(request: Request) {
  const member = await getCurrentPortalMember();
  if (!member || member.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const body = (await request.json()) as {
    email?: string;
    full_name?: string;
    role?: PortalRole;
    password?: string;
  };

  if (!body.email?.trim() || !body.full_name?.trim()) {
    return NextResponse.json(
      { error: "Email and full name are required." },
      { status: 400 }
    );
  }

  if (body.password && body.password.trim().length > 0 && body.password.trim().length < 6) {
    return NextResponse.json(
      { error: "Password must be at least 6 characters." },
      { status: 400 }
    );
  }

  const email = body.email.trim().toLowerCase();
  const fullName = body.full_name.trim();
  const role: PortalRole = body.role === "admin" ? "admin" : "documentation";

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
    .from("portal_members")
    .insert({
      user_id: authResult.userId,
      email,
      full_name: fullName,
      role,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: "Could not add team member." }, { status: 400 });
  }
  return NextResponse.json(
    { member: data, password: authResult.generatedPassword },
    { status: 201 }
  );
}

export async function DELETE(request: Request) {
  const member = await getCurrentPortalMember();
  if (!member || member.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Member id required." }, { status: 400 });
  }
  if (id === member.id) {
    return NextResponse.json(
      { error: "You cannot remove your own admin account." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("portal_members").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: "Could not remove team member." }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
