import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    app: "BizOrder AI",
    timestamp: new Date().toISOString(),
    env: {
      supabaseConfigured: isSupabaseConfigured(),
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      resendConfigured: Boolean(process.env.RESEND_API_KEY),
    },
  });
}
