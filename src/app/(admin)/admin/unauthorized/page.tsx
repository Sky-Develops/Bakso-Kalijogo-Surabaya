import { getAdminProfile } from "@/lib/admin-auth";
import { UnauthorizedView } from "@/components/unauthorized-view";

export const dynamic = "force-dynamic";

export default async function UnauthorizedPage() {
  const { user, profile } = await getAdminProfile();

  return (
    <UnauthorizedView
      role={profile?.role ?? null}
      email={profile?.email ?? user?.email ?? null}
      isActive={Boolean(profile?.isActive)}
    />
  );
}
