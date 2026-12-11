import { redirect } from "next/navigation";
import { getCurrentPortalMember } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function RootPage() {
  const member = await getCurrentPortalMember();
  redirect(member ? "/dashboard" : "/login");
}
