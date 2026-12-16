import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  canAccessAdminPath,
  getDefaultAdminHome,
  normalizeRole,
} from "@/lib/permissions";

/** Public admin paths that do not require an authenticated active session */
const PUBLIC_ADMIN_PATHS = [
  "/admin/login",
  "/admin/unauthorized",
  "/admin/reset-password",
  "/admin/pending",
];

export async function updateSession(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isAdminPath = pathname.startsWith("/admin");

  if (!isAdminPath) {
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co";
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-anon-key";

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(
        cookiesToSet: Array<{
          name: string;
          value: string;
          options?: Parameters<typeof supabaseResponse.cookies.set>[2];
        }>
      ) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  // IMPORTANT: Avoid writing any logic between createServerClient and
  // supabase.auth.getUser().
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isPublicAdminPath = PUBLIC_ADMIN_PATHS.some((p) => pathname === p);

  // 1. Not logged in
  if (!user) {
    if (pathname === "/admin/pending") {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/admin/login";
      return NextResponse.redirect(loginUrl);
    }
    if (!isPublicAdminPath) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/admin/login";
      return NextResponse.redirect(loginUrl);
    }
    return supabaseResponse;
  }

  // 2. Logged in — allow reset-password and unauthorized directly
  if (pathname === "/admin/reset-password" || pathname === "/admin/unauthorized") {
    return supabaseResponse;
  }

  // Fetch authoritative role & activation status from profiles
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  const role = normalizeRole(profile?.role);
  const isActive = Boolean(profile?.is_active);

  // 3. Inactive or missing profile -> /admin/pending
  if (!profile || !isActive || !role) {
    if (pathname !== "/admin/pending") {
      const pendingUrl = request.nextUrl.clone();
      pendingUrl.pathname = "/admin/pending";
      return NextResponse.redirect(pendingUrl);
    }
    return supabaseResponse;
  }

  // 4. Active user visiting /admin/login or /admin/pending -> redirect to default home
  if (pathname === "/admin/login" || pathname === "/admin/pending") {
    const homeUrl = request.nextUrl.clone();
    homeUrl.pathname = getDefaultAdminHome(role);
    return NextResponse.redirect(homeUrl);
  }

  // 5. Role lacks permission for requested admin path -> /admin/unauthorized
  if (!canAccessAdminPath(role, pathname)) {
    const unauthorizedUrl = request.nextUrl.clone();
    unauthorizedUrl.pathname = "/admin/unauthorized";
    return NextResponse.redirect(unauthorizedUrl);
  }

  return supabaseResponse;
}
