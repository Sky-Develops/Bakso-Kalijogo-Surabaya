import { AdminShell } from "@/components/admin-shell";
import { getAdminProfile } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await getAdminProfile();

  return (
    <AdminShell
      role={profile?.isActive ? profile.role : null}
      fullName={profile?.fullName ?? null}
    >
      {children}
    </AdminShell>
  );
}
