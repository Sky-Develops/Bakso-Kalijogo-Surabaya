import { createClient } from "@/utils/supabase/server";
import {
  ALL_ROLES,
  can,
  canAccessAdminPath,
  Feature,
  MANAGER_ROLES,
  normalizeRole,
  Role,
} from "./permissions";

export type AdminRole = Role;

export type AdminProfile = {
  id: string;
  fullName: string | null;
  email: string | null;
  role: Role;
  isActive: boolean;
};

export const ALL_ADMIN_ROLES: readonly Role[] = ALL_ROLES;
export { MANAGER_ROLES, canAccessAdminPath, can, normalizeRole };

export async function getAdminProfile() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { supabase, user: null, profile: null };

  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  const role = normalizeRole(data?.role);
  const profile =
    data && role
      ? ({
          id: data.id as string,
          fullName: (data.full_name as string | null) ?? null,
          email: (data.email as string | null) ?? user.email ?? null,
          role,
          isActive: Boolean(data.is_active),
        } satisfies AdminProfile)
      : null;

  return { supabase, user, profile };
}

export async function requireAdminRole(
  allowedRoles: readonly Role[] = ALL_ROLES,
  feature?: Feature
) {
  const { supabase, user, profile } = await getAdminProfile();

  if (!user) {
    return {
      supabase,
      user: null,
      profile: null,
      error: "Login staf dibutuhkan.",
      status: 401 as const,
    };
  }

  if (!profile) {
    return {
      supabase,
      user,
      profile: null,
      error: "Profil akun tidak ditemukan. Hubungi pemilik toko.",
      status: 403 as const,
    };
  }

  if (!profile.isActive) {
    return {
      supabase,
      user,
      profile,
      error: "Akun kamu menunggu persetujuan admin.",
      status: 403 as const,
    };
  }

  const hasRole = allowedRoles.includes(profile.role);
  const hasFeature = feature ? can(profile.role, feature) : true;

  if (!hasRole || !hasFeature) {
    return {
      supabase,
      user,
      profile,
      error: `Kamu tidak punya izin untuk aksi ini (role: ${profile.role}).`,
      status: 403 as const,
    };
  }

  return { supabase, user, profile, error: null, status: null };
}
