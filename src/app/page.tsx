import { redirect } from "next/navigation";
import { getCurrentPortalMember } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function RootPage() {
  const member = await getCurrentPortalMember();
  redirect(!member ? "/login" : member.role === "event_admin" ? "/dashboard/events" : "/dashboard");
}
