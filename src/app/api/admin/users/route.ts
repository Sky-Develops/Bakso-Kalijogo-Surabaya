import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminRole } from "@/lib/admin-auth";
import { createServerClient } from "@supabase/ssr";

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
  role: z.enum(["OWNER", "ADMIN", "KASIR", "DAPUR"]).default("ADMIN"),
});

export async function POST(request: Request) {
  // Only OWNER or ADMIN can create accounts
  const { error: authError, status: authStatus } = await requireAdminRole(["OWNER", "ADMIN"]);
  if (authError) {
    return NextResponse.json({ error: authError }, { status: authStatus || 403 });
  }

  const body = await request.json();
  const parsed = createUserSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data tidak valid." },
      { status: 400 }
    );
  }

  const { email, password, fullName, phone, username, role } = parsed.data;

  // Use an isolated client that does NOT read or modify admin session cookies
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
    return NextResponse.json({ error: signUpError.message }, { status: 400 });
  }

  if (signUpData.user) {
    const adminClient = await requireAdminRole();
    const supabase = adminClient.supabase;

    const { error: profileError } = await supabase.from("profiles").upsert(
      {
        id: signUpData.user.id,
        email,
        phone: phone || null,
        username: username ? username.toUpperCase() : null,
        full_name: fullName || null,
        role,
      },
      { onConflict: "id" }
    );

    if (profileError) {
      return NextResponse.json(
        { error: "Akun auth dibuat tapi gagal menyimpan profil: " + profileError.message },
        { status: 500 }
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
      },
    },
    { status: 201 }
  );
}
