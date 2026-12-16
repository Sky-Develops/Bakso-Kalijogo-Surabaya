import { redirect } from "next/navigation";
import { getAdminProfile } from "@/lib/admin-auth";
import { getDefaultAdminHome } from "@/lib/permissions";
import { PendingView } from "@/components/pending-view";

export const dynamic = "force-dynamic";

export default async function PendingPage() {
  const { user, profile } = await getAdminProfile();

  if (!user) {
    redirect("/admin/login");
  }

  if (profile?.isActive) {
    redirect(getDefaultAdminHome(profile.role));
  }

  return (
    <PendingView
      email={profile?.email ?? user.email ?? null}
      fullName={profile?.fullName ?? null}
    />
  );
}
