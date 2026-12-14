import { NextResponse } from "next/server";
import { z } from "zod";
import { resolveSellerActor } from "@/lib/auth";
import { getSupabaseAdminClient } from "@/lib/supabase";

const UuidSchema = z.string().uuid("Format ID pesan tidak valid.");

const ClarifyBodySchema = z.object({
  seller_reply: z
    .string()
    .trim()
    .min(3, "Pesan klarifikasi minimal 3 karakter.")
    .max(1500, "Pesan klarifikasi maksimal 1500 karakter."),
});

/**
 * POST /api/orders/[id]/clarify
 * Mengirim permintaan klarifikasi ke pembeli ([id] = message_id),
 * mengubah hitl_status menjadi CLARIFICATION_SENT tanpa memotong kuota,
 * dan mencatat audit_logs.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const startedAt = Date.now();

  try {
    const { id: messageId } = await context.params;
    const idCheck = UuidSchema.safeParse(messageId);
    if (!idCheck.success) {
      return NextResponse.json(
        { error: idCheck.error.issues[0]?.message ?? "ID pesan tidak valid." },
        { status: 400 }
      );
    }

    const bodyRaw = await request.json().catch(() => null);
    const parsed = ClarifyBodySchema.safeParse(bodyRaw);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Pesan klarifikasi belum valid.",
          issues: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const actor = await resolveSellerActor(request);
    const supabase = getSupabaseAdminClient();

    const { data: msg, error: fetchError } = await supabase
      .from("incoming_messages")
      .select("id, batch_id, tracking_code, hitl_status, customer_email")
      .eq("id", messageId)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json(
        { error: "Gagal memuat pesan.", detail: fetchError.message },
        { status: 500 }
      );
    }
    if (!msg) {
      return NextResponse.json({ error: "Pesan tidak ditemukan." }, { status: 404 });
    }

    const { data: batch } = await supabase
      .from("po_batches")
      .select("id, seller_id")
      .eq("id", msg.batch_id)
      .maybeSingle();

    if (!batch || batch.seller_id !== actor.userId) {
      return NextResponse.json(
        { error: "Anda tidak memiliki izin untuk mengubah pesan pada batch ini." },
        { status: 403 }
      );
    }

    if (msg.hitl_status === "APPROVED") {
      return NextResponse.json(
        { error: "Pesanan yang sudah disetujui (APPROVED) tidak dapat dikembalikan ke klarifikasi." },
        { status: 409 }
      );
    }

    const { data: updated, error: updateError } = await supabase
      .from("incoming_messages")
      .update({
        hitl_status: "CLARIFICATION_SENT",
        seller_reply: parsed.data.seller_reply,
        updated_at: new Date().toISOString(),
      })
      .eq("id", messageId)
      .select("id, tracking_code, hitl_status, seller_reply, updated_at")
      .single();

    if (updateError || !updated) {
      return NextResponse.json(
        { error: "Gagal menyimpan pesan klarifikasi.", detail: updateError?.message },
        { status: 500 }
      );
    }

    await supabase.from("audit_logs").insert({
      message_id: updated.id,
      actor: "HUMAN_ADMIN",
      tool_name: "send_clarification",
      input_summary: {
        seller_id: actor.userId,
        previous_status: msg.hitl_status,
      },
      output_summary: {
        hitl_status: updated.hitl_status,
        seller_reply_preview: parsed.data.seller_reply.slice(0, 120),
      },
      duration_ms: Date.now() - startedAt,
    });

    // TODO (Issue #8 — Role 2): Picu pengiriman Email Resend klarifikasi ke msg.customer_email

    return NextResponse.json({
      success: true,
      message: updated,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    const status = message.includes("Missing NEXT_PUBLIC_SUPABASE_URL") ? 503 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
