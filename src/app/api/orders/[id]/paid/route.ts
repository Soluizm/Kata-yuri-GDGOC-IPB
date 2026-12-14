import { NextResponse } from "next/server";
import { z } from "zod";
import { resolveSellerActor } from "@/lib/auth";
import { getSupabaseAdminClient } from "@/lib/supabase";

const UuidSchema = z.string().uuid("Format ID order tidak valid.");

const MarkPaidBodySchema = z
  .object({
    receipt_ref_no: z.string().trim().max(120).nullable().optional(),
    note: z.string().trim().max(300).nullable().optional(),
  })
  .optional();

/**
 * PATCH /api/orders/[id]/paid
 * Menandai order resmi ([id] = order_id) dari status UNPAID/DP menjadi LUNAS
 * dengan menyamakan dp_paid = total_amount, lalu mencatat audit_logs.
 */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const startedAt = Date.now();

  try {
    const { id: orderId } = await context.params;
    const idCheck = UuidSchema.safeParse(orderId);
    if (!idCheck.success) {
      return NextResponse.json(
        { error: idCheck.error.issues[0]?.message ?? "ID order tidak valid." },
        { status: 400 }
      );
    }

    const rawText = await request.text();
    let bodyJson: unknown = undefined;
    if (rawText.trim().length > 0) {
      try {
        bodyJson = JSON.parse(rawText);
      } catch {
        return NextResponse.json(
          { error: "Body JSON tidak valid." },
          { status: 400 }
        );
      }
    }

    const parsed = MarkPaidBodySchema.safeParse(bodyJson);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data pelunasan belum valid.",
          issues: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const actor = await resolveSellerActor(request);
    const supabase = getSupabaseAdminClient();

    const { data: order, error: fetchError } = await supabase
      .from("orders")
      .select(
        "id, message_id, batch_id, tracking_code, total_amount, dp_paid, payment_status, receipt_ref_no"
      )
      .eq("id", orderId)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json(
        { error: "Gagal memuat data pesanan.", detail: fetchError.message },
        { status: 500 }
      );
    }
    if (!order) {
      return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
    }

    const { data: batch } = await supabase
      .from("po_batches")
      .select("id, seller_id")
      .eq("id", order.batch_id)
      .maybeSingle();

    if (!batch || batch.seller_id !== actor.userId) {
      return NextResponse.json(
        { error: "Anda tidak memiliki izin untuk melunasi pesanan pada batch ini." },
        { status: 403 }
      );
    }

    if (order.payment_status === "LUNAS") {
      return NextResponse.json({
        success: true,
        already_paid: true,
        order: {
          ...order,
          remaining_balance: 0,
        },
      });
    }

    const updatePayload: Record<string, unknown> = {
      dp_paid: order.total_amount,
      payment_status: "LUNAS",
    };
    if (parsed.data?.receipt_ref_no) {
      updatePayload.receipt_ref_no = parsed.data.receipt_ref_no;
    }

    const { data: updated, error: updateError } = await supabase
      .from("orders")
      .update(updatePayload)
      .eq("id", orderId)
      .select(
        "id, message_id, batch_id, tracking_code, customer_name, total_amount, dp_paid, payment_status, order_status, receipt_ref_no"
      )
      .single();

    if (updateError || !updated) {
      return NextResponse.json(
        { error: "Gagal memperbarui status pembayaran.", detail: updateError?.message },
        { status: 500 }
      );
    }

    await supabase.from("audit_logs").insert({
      message_id: order.message_id,
      order_id: updated.id,
      actor: "HUMAN_ADMIN",
      tool_name: "mark_order_paid",
      input_summary: {
        seller_id: actor.userId,
        previous_payment_status: order.payment_status,
        previous_dp_paid: order.dp_paid,
        note: parsed.data?.note ?? null,
      },
      output_summary: {
        payment_status: updated.payment_status,
        dp_paid: updated.dp_paid,
        total_amount: updated.total_amount,
      },
      duration_ms: Date.now() - startedAt,
    });

    return NextResponse.json({
      success: true,
      order: {
        ...updated,
        remaining_balance: 0,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    const status = message.includes("Missing NEXT_PUBLIC_SUPABASE_URL") ? 503 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
