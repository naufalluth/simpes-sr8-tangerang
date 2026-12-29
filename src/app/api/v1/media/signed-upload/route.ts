import { NextResponse } from "next/server";
import { z } from "zod";
import { loadUserAuthorizationContext } from "@/modules/identity-access/infrastructure/auth-context-loader";
import { getAuthenticatedStaffUser } from "@/modules/identity-access/infrastructure/staff-session";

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

  const user = await getAuthenticatedStaffUser();
  if (!user) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const authContext = await loadUserAuthorizationContext(user.id);
  if (!authContext || !authContext.isActive) {
    return NextResponse.json({ error: "ACCOUNT_INACTIVE" }, { status: 401 });
  }

  const safeName = parsed.data.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const objectPath = `${parsed.data.folder}/${parsed.data.studentId}/${Date.now()}_${safeName}`;

  // Vendor-neutral storage path reservation (attach S3/R2/local upload handler as needed)
  return NextResponse.json({
    mode: "local",
    storagePath: objectPath,
    signedUploadUrl: null,
    expiresInSeconds: 300,
  });
};
