export const TRACKING_TOKENS_STORAGE_KEY = "bakso_tracking_tokens";
export const CUSTOMER_PHONE_KEY = "bakso-customer-phone";

export function getSavedTrackingTokens(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(TRACKING_TOKENS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed
        .map((t) => (typeof t === "string" ? t.trim() : ""))
        .filter(Boolean)
        .slice(0, 30);
    }
    return [];
  } catch {
    return [];
  }
}

export function saveTrackingToken(token: string): string[] {
  if (typeof window === "undefined" || !token) return [];
  try {
    const trimmed = token.trim();
    if (!trimmed) return getSavedTrackingTokens();

    const current = getSavedTrackingTokens().filter((t) => t !== trimmed);
    const updated = [trimmed, ...current].slice(0, 30);
    window.localStorage.setItem(TRACKING_TOKENS_STORAGE_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return [];
  }
}

export function removeTrackingToken(token: string): string[] {
  if (typeof window === "undefined" || !token) return [];
  try {
    const trimmed = token.trim();
    const updated = getSavedTrackingTokens().filter((t) => t !== trimmed);
    window.localStorage.setItem(TRACKING_TOKENS_STORAGE_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return [];
  }
}
