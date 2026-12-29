import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/modules/identity-access/infrastructure/supabase-server-client";

export const POST = async () => {
  try {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ success: true });
  }
};
