import { getSupabaseAdminClient } from "../supabase";

export async function isDuplicateReceipt(
  receiptRefNo: string | null,
  currentMessageId?: string
): Promise<boolean> {
  const ref = receiptRefNo?.trim();
  if (!ref) return false; // kosong = ditangani sebagai "perlu klarifikasi"

  const pattern = ref.replace(/[\\%_]/g, "\\$&");
  const db = getSupabaseAdminClient();

  let orders = db.from("orders").select("id").ilike("receipt_ref_no", pattern);
  let messages = db
    .from("incoming_messages")
    .select("id")
    .ilike("ai_extracted_json->vision_payment->>receipt_ref_no", pattern)
    .neq("hitl_status", "REJECTED");

  if (currentMessageId) {
    orders = orders.neq("message_id", currentMessageId);
    messages = messages.neq("id", currentMessageId);
  }

  const [a, b] = await Promise.all([orders.limit(1), messages.limit(1)]);
  const error = a.error ?? b.error;
  if (error) throw new Error(`Gagal cek bukti ganda: ${error.message}`);

  return Boolean(a.data?.length || b.data?.length);
}