import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerClient } from "@supabase/ssr";
import { MANAGER_ROLES, requireAdminRole } from "@/lib/admin-auth";
import { Role } from "@/lib/permissions";
import { PermissionError, toUserMessage } from "@/lib/supabase-errors";

const USERNAME_REGEX = /^[A-Z0-9@.]+$/;

const createUserSchema = z.object({
  email: z.string().email("Format email tidak valid"),
  password: z.string().min(6, "Password minimal 6 karakter"),
  fullName: z.string().optional(),
  phone: z.string().optional(),
  username: z
    .string()
    .optional()
    .refine((val) => !val || USERNAME_REGEX.test(val), {
      message: "Username hanya boleh huruf kapital (A-Z), angka, titik (.), dan @.",
    }),
  role: z.enum(["OWNER", "ADMIN", "KASIR", "DAPUR"]).default("KASIR"),
  isActive: z.boolean().default(true),
});

const updateUserSchema = z
  .object({
    id: z.string().uuid("ID pengguna tidak valid."),
    role: z.enum(["OWNER", "ADMIN", "KASIR", "DAPUR"]).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => data.role !== undefined || data.isActive !== undefined, {
    message: "Tidak ada perubahan yang dikirim.",
  });

export async function GET() {
  const { supabase, profile, error: authError, status: authStatus } = await requireAdminRole(
    MANAGER_ROLES,
    "users"
  );
  if (authError || !profile) {
    return NextResponse.json(
      { error: authError || "Akses ditolak." },
      { status: authStatus || 403 }
    );
  }

  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, email, phone, username, role, is_active, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json(
      { error: toUserMessage(error, profile.role) },
      { status: error.code === "42501" ? 403 : 500 }
    );
  }

  return NextResponse.json({
    users: data ?? [],
    currentUserId: profile.id,
    currentRole: profile.role,
  });
}

export async function PATCH(request: Request) {
  const { supabase, profile, error: authError, status: authStatus } = await requireAdminRole(
    MANAGER_ROLES,
    "users"
  );
  if (authError || !profile) {
    return NextResponse.json(
      { error: authError || "Akses ditolak." },
      { status: authStatus || 403 }
    );
  }

  const body = await request.json();
  const parsed = updateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data tidak valid." },
      { status: 400 }
    );
  }

  const { id, role, isActive } = parsed.data;

  if (id === profile.id) {
    return NextResponse.json(
      { error: "Kamu tidak dapat mengubah role atau status akun sendiri." },
      { status: 400 }
    );
  }

  const { data: target, error: targetError } = await supabase
    .from("profiles")
    .select("id, role, is_active")
    .eq("id", id)
    .maybeSingle();

  if (targetError) {
    return NextResponse.json(
      { error: toUserMessage(targetError, profile.role) },
      { status: 500 }
    );
  }
  if (!target) {
    return NextResponse.json({ error: "Pengguna tidak ditemukan." }, { status: 404 });
  }

  if (profile.role !== "OWNER") {
    if (target.role === "OWNER" || target.role === "ADMIN") {
      return NextResponse.json(
        { error: "Hanya OWNER yang dapat mengubah akun OWNER atau ADMIN." },
        { status: 403 }
      );
    }
    if (role && (role === "OWNER" || role === "ADMIN")) {
      return NextResponse.json(
        { error: "ADMIN hanya dapat menetapkan role KASIR atau DAPUR." },
        { status: 403 }
      );
    }
  }

  const updates: { role?: Role; is_active?: boolean } = {};
  if (role !== undefined) updates.role = role;
  if (isActive !== undefined) updates.is_active = isActive;

  try {
    const { data, error } = await supabase
      .from("profiles")
      .update(updates)
      .eq("id", id)
      .select("id, full_name, email, phone, username, role, is_active, created_at")
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { error: toUserMessage(error, profile.role) },
        { status: error.code === "42501" ? 403 : 400 }
      );
    }
    if (!data) {
      throw new PermissionError(profile.role);
    }

    return NextResponse.json({ user: data });
  } catch (err) {
    return NextResponse.json(
      { error: toUserMessage(err, profile.role) },
      { status: err instanceof PermissionError ? 403 : 500 }
    );
  }
}

export async function POST(request: Request) {
  const { supabase, profile, error: authError, status: authStatus } = await requireAdminRole(
    MANAGER_ROLES,
    "users"
  );
  if (authError || !profile) {
    return NextResponse.json(
      { error: authError || "Akses ditolak." },
      { status: authStatus || 403 }
    );
  }

  const body = await request.json();
  const parsed = createUserSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data tidak valid." },
      { status: 400 }
    );
  }

  const { email, password, fullName, phone, username, role, isActive } = parsed.data;

  if (profile.role !== "OWNER" && (role === "OWNER" || role === "ADMIN")) {
    return NextResponse.json(
      { error: "ADMIN hanya dapat mendaftarkan akun KASIR atau DAPUR." },
      { status: 403 }
    );
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co";
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-anon-key";

  const isolatedClient = createServerClient(url, key, {
    cookies: {
      getAll() {
        return [];
      },
      setAll() {},
    },
  });

  const { data: signUpData, error: signUpError } = await isolatedClient.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName || "",
      },
    },
  });

  if (signUpError) {
    return NextResponse.json(
      { error: toUserMessage(signUpError, profile.role) },
      { status: 400 }
    );
  }

  if (signUpData.user) {
    const { error: profileError } = await supabase.from("profiles").upsert(
      {
        id: signUpData.user.id,
        email,
        phone: phone || null,
        username: username ? username.toUpperCase() : null,
        full_name: fullName || null,
        role,
        is_active: isActive,
      },
      { onConflict: "id" }
    );

    if (profileError) {
      return NextResponse.json(
        { error: toUserMessage(profileError, profile.role) },
        { status: profileError.code === "42501" ? 403 : 500 }
      );
    }
  }

  return NextResponse.json(
    {
      ok: true,
      message: `Akun baru (${email}) dengan peran ${role} berhasil didaftarkan.`,
      user: {
        id: signUpData.user?.id,
        email,
        role,
        is_active: isActive,
      },
    },
    { status: 201 }
  );
}
