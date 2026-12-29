import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { z } from "zod";
import { loadUserAuthorizationContext } from "@/modules/identity-access/infrastructure/auth-context-loader";
import { createSupabaseServerClient } from "@/modules/identity-access/infrastructure/supabase-server-client";

const signedUploadSchema = z.object({
  folder: z.enum(["evidence", "certificates", "photos"]),
  studentId: z.string().uuid(),
  fileName: z.string().min(3).max(120),
});

export const POST = async (request: Request) => {
  const body: unknown = await request.json().catch(() => null);
  const parsed = signedUploadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_UPLOAD_REQUEST" }, { status: 400 });
  }

  const safeName = parsed.data.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const objectPath = `${parsed.data.folder}/${parsed.data.studentId}/${Date.now()}_${safeName}`;

  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY ||
    !process.env.DATABASE_URL
  ) {
    return NextResponse.json({
      mode: "demo",
      storagePath: objectPath,
      signedUploadUrl: null,
      expiresInSeconds: 300,
    });
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const authContext = await loadUserAuthorizationContext(user.id);
  if (!authContext || !authContext.isActive) {
    return NextResponse.json({ error: "ACCOUNT_INACTIVE" }, { status: 401 });
  }

  const adminClient = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );

  const { data, error: signErr } = await adminClient.storage
    .from("simpes-private")
    .createSignedUploadUrl(objectPath);

  if (signErr || !data) {
    return NextResponse.json(
      { error: "SIGNED_UPLOAD_FAILED", message: signErr?.message },
      { status: 500 },
    );
  }

  return NextResponse.json({
    mode: "live",
    storagePath: objectPath,
    signedUploadUrl: data.signedUrl,
    token: data.token,
    expiresInSeconds: 300,
  });
};
