import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { getDefaultAdminHome, normalizeRole } from "@/lib/permissions";

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const nextParam = requestUrl.searchParams.get("next") || "/admin";
  const nextPath = nextParam.startsWith("/admin") ? nextParam : "/admin";

  if (!code) {
    return NextResponse.redirect(new URL("/admin/login?error=oauth_failed", requestUrl.origin));
  }

  const supabase = await createClient();
  const { data: sessionData, error: exchangeError } =
    await supabase.auth.exchangeCodeForSession(code);

  if (exchangeError || !sessionData.user) {
    return NextResponse.redirect(new URL("/admin/login?error=oauth_failed", requestUrl.origin));
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", sessionData.user.id)
    .maybeSingle();

  if (profileError || !profile) {
    return NextResponse.redirect(new URL("/admin/login?error=no_profile", requestUrl.origin));
  }

  if (!profile.is_active) {
    return NextResponse.redirect(new URL("/admin/pending", requestUrl.origin));
  }

  const role = normalizeRole(profile.role);
  if (!role) {
    return NextResponse.redirect(new URL("/admin/unauthorized", requestUrl.origin));
  }

  const destination = role === "DAPUR" ? getDefaultAdminHome(role) : nextPath;
  return NextResponse.redirect(new URL(destination, requestUrl.origin));
}
