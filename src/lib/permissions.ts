export type Role = "OWNER" | "ADMIN" | "KASIR" | "DAPUR";

export const ALL_ROLES: readonly Role[] = ["OWNER", "ADMIN", "KASIR", "DAPUR"] as const;
export const MANAGER_ROLES: readonly Role[] = ["OWNER", "ADMIN"] as const;

export type Feature =
  | "dashboard"
  | "cashier"
  | "orders"
  | "orders.edit_status"
  | "orders.edit_payment"
  | "orders.delete"
  | "orders.delivery_proof"
  | "tables"
  | "tables.manage"
  | "tables.status"
  | "menu"
  | "menu.edit"
  | "categories"
  | "categories.edit"
  | "reports"
  | "settings"
  | "users"
  | "expenses"
  | "inventory"
  | "suppliers";

const PERMISSION_MATRIX: Record<Feature, readonly Role[]> = {
  dashboard: ["OWNER", "ADMIN", "KASIR"],
  cashier: ["OWNER", "ADMIN", "KASIR"],
  orders: ["OWNER", "ADMIN", "KASIR", "DAPUR"],
  "orders.edit_status": ["OWNER", "ADMIN", "KASIR", "DAPUR"],
  "orders.edit_payment": ["OWNER", "ADMIN", "KASIR"],
  "orders.delete": ["OWNER", "ADMIN"],
  "orders.delivery_proof": ["OWNER", "ADMIN", "KASIR"],
  tables: ["OWNER", "ADMIN", "KASIR"],
  "tables.manage": ["OWNER", "ADMIN"],
  "tables.status": ["OWNER", "ADMIN", "KASIR"],
  menu: ["OWNER", "ADMIN", "KASIR"],
  "menu.edit": ["OWNER", "ADMIN"],
  categories: ["OWNER", "ADMIN", "KASIR"],
  "categories.edit": ["OWNER", "ADMIN"],
  reports: ["OWNER", "ADMIN"],
  settings: ["OWNER", "ADMIN"],
  users: ["OWNER", "ADMIN"],
  expenses: ["OWNER", "ADMIN"],
  inventory: ["OWNER", "ADMIN"],
  suppliers: ["OWNER", "ADMIN"],
};

export function normalizeRole(role: unknown): Role | null {
  if (typeof role !== "string") return null;
  const normalized = role.trim().toUpperCase();
  if (
    normalized === "OWNER" ||
    normalized === "ADMIN" ||
    normalized === "KASIR" ||
    normalized === "DAPUR"
  ) {
    return normalized;
  }
  return null;
}

export function can(role: Role | string | null | undefined, feature: Feature): boolean {
  const normalized = normalizeRole(role);
  if (!normalized) return false;
  return PERMISSION_MATRIX[feature].includes(normalized);
}

export function canAccessAdminPath(role: Role | string | null | undefined, pathname: string): boolean {
  const normalized = normalizeRole(role);
  if (!normalized) return false;

  if (pathname === "/admin") return can(normalized, "dashboard");
  if (pathname.startsWith("/admin/cashier")) return can(normalized, "cashier");
  if (pathname.startsWith("/admin/orders")) return can(normalized, "orders");
  if (pathname.startsWith("/admin/tables")) return can(normalized, "tables");
  if (pathname.startsWith("/admin/menu")) return can(normalized, "menu");
  if (pathname.startsWith("/admin/categories")) return can(normalized, "categories");
  if (pathname.startsWith("/admin/reports")) return can(normalized, "reports");
  if (pathname.startsWith("/admin/settings")) return can(normalized, "settings");
  if (pathname.startsWith("/admin/pengguna")) return can(normalized, "users");
  if (pathname.startsWith("/admin/expenses")) return can(normalized, "expenses");
  if (pathname.startsWith("/admin/inventory")) return can(normalized, "inventory");
  if (pathname.startsWith("/admin/suppliers")) return can(normalized, "suppliers");

  return normalized === "OWNER" || normalized === "ADMIN";
}

export function getDefaultAdminHome(role: Role | string | null | undefined): string {
  const normalized = normalizeRole(role);
  if (normalized === "DAPUR") return "/admin/orders";
  return "/admin";
}
