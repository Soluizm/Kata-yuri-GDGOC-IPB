import { NextResponse } from "next/server";
import { z } from "zod";
import { classifyMessage } from "../../../../lib/agent/classify";
import { isDuplicateReceipt } from "../../../../lib/agent/tools";
import { readReceipt } from "../../../../lib/agent/vision";
import { checkPricing } from "../../../../lib/pricing";
import { getSupabaseAdminClient } from "../../../../lib/supabase";
import type { AiExtractedPayload, RiskStatus } from "../../../../lib/types";

const Body = z.object({ messageId: z.string().uuid() });

async function readProof(url: string) {
  // Hanya boleh ambil gambar dari Storage Supabase proyek sendiri
  const allowed = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/`;
  if (!new URL(url).href.startsWith(allowed)) throw new Error("URL bukti tidak diizinkan");

  const res = await fetch(url);
  if (!res.ok) throw new Error("Gagal mengunduh bukti transfer");
  const base64 = Buffer.from(await res.arrayBuffer()).toString("base64");
  return readReceipt(base64, res.headers.get("content-type") ?? "image/jpeg");
}

export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json({ error: "messageId tidak valid" }, { status: 400 });
  }

  const started = Date.now();
  try {
    const db = getSupabaseAdminClient();
    const { data: msg, error } = await db
      .from("incoming_messages")
      .select("*")
      .eq("id", body.data.messageId)
      .eq("hitl_status", "PENDING")
      .single();
    if (error || !msg) {
      return NextResponse.json({ error: "Pesan tidak ditemukan atau sudah diproses" }, { status: 404 });
    }

    const result = await classifyMessage(msg.raw_message);
    const vision = msg.proof_image_url ? await readProof(msg.proof_image_url) : null;

    const order = result.extractedOrder;
    const products = order?.products ?? [];
    const isOrder = result.intent === "NEW_ORDER" || result.intent === "ORDER_REVISION";
    const pricing = isOrder || products.length > 0
      ? await checkPricing(msg.batch_id, products)
      : null;

    const reasons: string[] = [...(pricing?.problems ?? [])];
    const allergies = products.flatMap((p) => (p.allergyNotes ? [p.allergyNotes] : []));
    const duplicate = vision ? await isDuplicateReceipt(vision.receiptRefNo, msg.id) : false;

    if (duplicate) reasons.push("Nomor referensi bukti transfer sudah pernah dipakai.");
    if (allergies.length) reasons.push(`Ada catatan alergi: ${allergies.join(", ")}`);
    if (result.intent === "URGENT_COMPLAINT") reasons.push("Keluhan mendesak.");
    if (result.intent === "ORDER_REVISION") reasons.push("Permintaan perubahan pesanan.");
    if (result.confidence < 0.7) reasons.push("AI kurang yakin membaca pesan.");
    if (vision?.needsClarification) {
      reasons.push(vision.clarificationReason ?? "Bukti transfer kurang jelas.");
    }
    if (pricing && pricing.min_dp_required > 0) {
      if (!vision) reasons.push("Bukti transfer belum ada.");
      else if ((vision.amount ?? 0) < pricing.min_dp_required) {
        reasons.push("Nominal transfer di bawah DP minimal.");
      }
    }

    let risk: RiskStatus = "READY_TO_APPROVE";
    if (duplicate || allergies.length || result.intent === "URGENT_COMPLAINT") risk = "RISK_ALERT";
    else if (result.intent === "ORDER_REVISION") risk = "REVISION_CONFLICT";
    else if (reasons.length || result.requiresHumanReview) risk = "NEEDS_CLARIFICATION";
    else if (result.intent === "INQUIRY_ONLY") risk = "PENDING";

    const notes = [
      order?.additionalNotes,
      ...products.map((p) => p.notes),
      ...allergies,
    ].filter(Boolean).join("; ");

    const payload: AiExtractedPayload = {
      items: pricing?.items ?? [],
      pickup_slot: order?.timeSlot ?? null,
      custom_notes: notes || null,
      calculated_total: pricing?.calculated_total ?? 0,
      min_dp_required: pricing?.min_dp_required ?? 0,
      vision_payment: vision && {
        sender_name: vision.senderName,
        amount: vision.amount,
        transfer_date: vision.transferDate,
        bank_or_ewallet: vision.bankName,
        receipt_ref_no: vision.receiptRefNo,
        is_readable: !vision.needsClarification,
      },
    };

    const update = await db
      .from("incoming_messages")
      .update({
        intent_class: result.intent,
        risk_status: risk,
        risk_reasons: reasons,
        ai_extracted_json: payload,
        updated_at: new Date().toISOString(),
      })
      .eq("id", msg.id)
      .eq("hitl_status", "PENDING");
    if (update.error) throw new Error(update.error.message);

    const log = await db.from("audit_logs").insert({
      message_id: msg.id,
      actor: "AI_AGENT",
      tool_name: "triage",
      input_summary: { has_proof: Boolean(vision) },
      output_summary: { intent: result.intent, risk_status: risk, reasons },
      duration_ms: Date.now() - started,
    });
    if (log.error) console.error("Audit log gagal:", log.error.message);

    return NextResponse.json({ intent: result.intent, risk_status: risk, reasons, data: payload });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Triage gagal" }, { status: 500 });
  }
}