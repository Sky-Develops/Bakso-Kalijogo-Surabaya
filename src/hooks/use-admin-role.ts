"use client";

import { useEffect, useState } from "react";
import { Role } from "@/lib/permissions";

export type CurrentAdminInfo = {
  id: string;
  fullName: string | null;
  email: string | null;
  role: Role;
  isActive: boolean;
};

export function useAdminRole() {
  const [admin, setAdmin] = useState<CurrentAdminInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { profile?: CurrentAdminInfo } | null) => {
        if (!active) return;
        setAdmin(data?.profile ?? null);
      })
      .catch(() => {
        if (!active) return;
        setAdmin(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return {
    admin,
    role: admin?.role ?? null,
    loadingRole: loading,
  };
}
