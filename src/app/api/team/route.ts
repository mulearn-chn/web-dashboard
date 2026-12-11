import { NextResponse } from "next/server";
import { getCurrentPortalMember } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { PortalRole } from "@/lib/types";

export async function GET() {
  const member = await getCurrentPortalMember();
  if (!member) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("portal_members")
    .select("*")
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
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
  };

  if (!body.email?.trim() || !body.full_name?.trim()) {
    return NextResponse.json(
      { error: "Email and full name are required." },
      { status: 400 }
    );
  }

  const role: PortalRole = body.role === "admin" ? "admin" : "documentation";
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("portal_members")
    .insert({
      email: body.email.trim().toLowerCase(),
      full_name: body.full_name.trim(),
      role,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ member: data }, { status: 201 });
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
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
