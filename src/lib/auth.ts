import { getSupabaseAdminClient } from "@/lib/supabase";

export const DEMO_SELLER_ID = "demo-seller-dapur-nadhira";
export const DEMO_BATCH_ID = "11111111-1111-1111-1111-111111111112";
export const DEMO_BATCH_SLUG = "dapur-nadhira";

export interface AuthActor {
  userId: string;
  email: string | null;
  isDemo: boolean;
}

/**
 * Mengekstrak Bearer token dari header Authorization.
 */
export function extractBearerToken(request: Request): string | null {
  const authHeader = request.headers.get("authorization");
  if (!authHeader) return null;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || null;
}

/**
 * Memverifikasi Supabase Auth access token (untuk Mode Teridentifikasi Pembeli & Seller login).
 * Tidak pernah mempercayai user_id dari body/query tanpa verifikasi token ke Supabase Auth.
 */
export async function getAuthenticatedUser(
  request: Request
): Promise<AuthActor | null> {
  const token = extractBearerToken(request);
  if (!token) return null;

  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) {
    return null;
  }

  return {
    userId: data.user.id,
    email: data.user.email ?? null,
    isDemo: false,
  };
}

/**
 * Mendapatkan identitas Seller untuk endpoint dashboard:
 * - Jika ada Bearer token valid → pakai user.id hasil verifikasi Supabase Auth.
 * - Jika tidak ada token → fallback ke Instant Demo Mode (demo-seller-dapur-nadhira)
 *   agar juri & demo video bisa mencoba tanpa login, dibatasi hanya ke data demo.
 */
export async function resolveSellerActor(request: Request): Promise<AuthActor> {
  const authed = await getAuthenticatedUser(request);
  if (authed) return authed;

  return {
    userId: DEMO_SELLER_ID,
    email: "demo@dapurnadhira.local",
    isDemo: true,
  };
}
