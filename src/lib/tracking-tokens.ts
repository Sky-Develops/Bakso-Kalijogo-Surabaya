export const TRACKING_TOKENS_STORAGE_KEY = "bkj_orders";
export const LEGACY_TRACKING_TOKENS_KEY = "bakso_tracking_tokens";
export const CUSTOMER_PHONE_KEY = "bakso-customer-phone";

export type StoredOrderToken = {
  tracking_token: string;
  order_number: string;
  created_at: string;
};

function normalizeEntries(raw: unknown): StoredOrderToken[] {
  if (!Array.isArray(raw)) return [];
  const entries: StoredOrderToken[] = [];
  const seen = new Set<string>();

  for (const item of raw) {
    if (typeof item === "string") {
      const token = item.trim();
      if (token && !seen.has(token)) {
        seen.add(token);
        entries.push({
          tracking_token: token,
          order_number: "",
          created_at: "",
        });
      }
    } else if (typeof item === "object" && item !== null) {
      const obj = item as Partial<StoredOrderToken>;
      const token = typeof obj.tracking_token === "string" ? obj.tracking_token.trim() : "";
      if (token && !seen.has(token)) {
        seen.add(token);
        entries.push({
          tracking_token: token,
          order_number: typeof obj.order_number === "string" ? obj.order_number : "",
          created_at: typeof obj.created_at === "string" ? obj.created_at : "",
        });
      }
    }
    if (entries.length >= 30) break;
  }

  return entries;
}

export function getSavedOrders(): StoredOrderToken[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(TRACKING_TOKENS_STORAGE_KEY);
    if (raw) {
      return normalizeEntries(JSON.parse(raw));
    }

    const legacyRaw = window.localStorage.getItem(LEGACY_TRACKING_TOKENS_KEY);
    if (legacyRaw) {
      const migrated = normalizeEntries(JSON.parse(legacyRaw));
      if (migrated.length > 0) {
        window.localStorage.setItem(TRACKING_TOKENS_STORAGE_KEY, JSON.stringify(migrated));
      }
      window.localStorage.removeItem(LEGACY_TRACKING_TOKENS_KEY);
      return migrated;
    }

    return [];
  } catch {
    return [];
  }
}

export function getSavedTrackingTokens(): string[] {
  return getSavedOrders().map((entry) => entry.tracking_token);
}

export function saveTrackingOrder(entry: StoredOrderToken): StoredOrderToken[] {
  if (typeof window === "undefined" || !entry.tracking_token) return [];
  try {
    const trimmed = entry.tracking_token.trim();
    if (!trimmed) return getSavedOrders();

    const normalized: StoredOrderToken = {
      tracking_token: trimmed,
      order_number: entry.order_number || "",
      created_at: entry.created_at || new Date().toISOString(),
    };

    const current = getSavedOrders().filter((item) => item.tracking_token !== trimmed);
    const updated = [normalized, ...current].slice(0, 30);
    window.localStorage.setItem(TRACKING_TOKENS_STORAGE_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return [];
  }
}

export function saveTrackingToken(
  token: string,
  orderNumber = "",
  createdAt = new Date().toISOString()
): string[] {
  return saveTrackingOrder({
    tracking_token: token,
    order_number: orderNumber,
    created_at: createdAt,
  }).map((entry) => entry.tracking_token);
}

export function removeTrackingToken(token: string): string[] {
  if (typeof window === "undefined" || !token) return [];
  try {
    const trimmed = token.trim();
    const updated = getSavedOrders().filter((item) => item.tracking_token !== trimmed);
    window.localStorage.setItem(TRACKING_TOKENS_STORAGE_KEY, JSON.stringify(updated));
    return updated.map((entry) => entry.tracking_token);
  } catch {
    return [];
  }
}

export function clearSavedOrders(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(TRACKING_TOKENS_STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_TRACKING_TOKENS_KEY);
  } catch {
    // ignore storage errors
  }
}
