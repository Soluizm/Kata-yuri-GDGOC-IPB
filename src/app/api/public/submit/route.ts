import { NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdminClient } from "@/lib/supabase";
import { checkRateLimit, extractClientIp } from "@/lib/rate-limit";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_PROOF_FILE_BYTES,
  generateTrackingCode,
  getFileExtensionFromMime,
} from "@/lib/tracking";

const SubmitSchema = z.object({
  batch_slug: z
    .string()
    .trim()
    .min(1, "Slug batch PO wajib diisi.")
    .max(100),
  customer_name: z
    .string()
    .trim()
    .min(2, "Nama pembeli minimal 2 karakter.")
    .max(120),
  customer_email: z
    .string()
    .trim()
    .email("Format alamat email tidak valid.")
    .max(160),
  raw_message: z
    .string()
    .trim()
    .min(3, "Pesan / rincian pesanan minimal 3 karakter.")
    .max(2000, "Pesan maksimal 2000 karakter."),
  user_id: z
    .string()
    .uuid("Format user_id tidak valid.")
    .nullable()
    .optional(),
});

/**
 * POST /api/public/submit
 * Menerima pesanan/pertanyaan/revisi dari Portal Pembeli (/po/[slug])
 * mendukung Mode Tamu (user_id = null) maupun Mode Teridentifikasi (user_id terisi).
 * Mendukung multipart/form-data (dengan foto bukti DP) maupun application/json.
 *
 * CATATAN KEAMANAN:
 * - Rate-limit 5 submit / menit / IP (anti-spam).
 * - Validasi file ketat: JPG/PNG/WebP <= 5 MB.
 * - Kuota TIDAK PERNAH dipotong di sini (baru dipotong pasca-Approve HITL!).
 */
export async function POST(request: Request) {
  const startedAt = Date.now();

  try {
    // 1. Rate Limit per IP
    const clientIp = extractClientIp(request);
    const limit = checkRateLimit(`public-submit:${clientIp}`, 5, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          error: `Terlalu banyak pengiriman. Mohon tunggu ${limit.retryAfterSeconds} detik sebelum mengirim lagi.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(limit.retryAfterSeconds) },
        }
      );
    }

    // 2. Parse multipart/form-data atau JSON
    const contentType = request.headers.get("content-type") ?? "";
    let payloadRaw: Record<string, unknown>;
    let proofFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const rawUserId = formData.get("user_id");
      payloadRaw = {
        batch_slug: String(formData.get("batch_slug") ?? ""),
        customer_name: String(formData.get("customer_name") ?? ""),
        customer_email: String(formData.get("customer_email") ?? ""),
        raw_message: String(formData.get("raw_message") ?? ""),
        user_id:
          typeof rawUserId === "string" && rawUserId.trim().length > 0
            ? rawUserId.trim()
            : null,
      };
      const maybeFile = formData.get("proof_image");
      if (maybeFile instanceof File && maybeFile.size > 0) {
        proofFile = maybeFile;
      }
    } else if (contentType.includes("application/json")) {
      const json = (await request.json()) as Record<string, unknown>;
      payloadRaw = {
        batch_slug: json.batch_slug ?? "",
        customer_name: json.customer_name ?? "",
        customer_email: json.customer_email ?? "",
        raw_message: json.raw_message ?? "",
        user_id:
          typeof json.user_id === "string" && json.user_id.trim().length > 0
            ? json.user_id.trim()
            : null,
      };
    } else {
      return NextResponse.json(
        { error: "Content-Type harus multipart/form-data atau application/json." },
        { status: 415 }
      );
    }

    // 3. Validasi field menggunakan Zod
    const parsed = SubmitSchema.safeParse(payloadRaw);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data masukan belum valid.",
          issues: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    // 4. Validasi file bukti transfer (jika ada)
    if (proofFile) {
      if (
        !ALLOWED_IMAGE_MIME_TYPES.includes(
          proofFile.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number]
        )
      ) {
        return NextResponse.json(
          { error: "Format foto bukti transfer harus JPG, PNG, atau WebP." },
          { status: 400 }
        );
      }
      if (proofFile.size > MAX_PROOF_FILE_BYTES) {
        return NextResponse.json(
          { error: "Ukuran foto bukti transfer maksimal 5 MB." },
          { status: 400 }
        );
      }
    }

    const supabase = getSupabaseAdminClient();
    const { batch_slug, customer_name, customer_email, raw_message, user_id } =
      parsed.data;

    // 5. Pastikan Batch PO ada & berstatus OPEN
    const { data: batch, error: batchError } = await supabase
      .from("po_batches")
      .select("id, slug, title, status")
      .eq("slug", batch_slug.toLowerCase())
      .maybeSingle();

    if (batchError) {
      return NextResponse.json(
        { error: "Gagal memeriksa batch PO.", detail: batchError.message },
        { status: 500 }
      );
    }
    if (!batch) {
      return NextResponse.json(
        { error: `Batch PO '${batch_slug}' tidak ditemukan.` },
        { status: 404 }
      );
    }
    if (batch.status !== "OPEN") {
      return NextResponse.json(
        { error: "Maaf, periode Pre-Order untuk batch ini sudah ditutup." },
        { status: 400 }
      );
    }

    // 6. Generate tracking_code acak unik
    let trackingCode = generateTrackingCode("PO");
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data: existing } = await supabase
        .from("incoming_messages")
        .select("id")
        .eq("tracking_code", trackingCode)
        .maybeSingle();
      if (!existing) break;
      trackingCode = generateTrackingCode("PO");
    }

    // 7. Upload foto bukti transfer ke Supabase Storage (jika ada)
    let proofImageUrl: string | null = null;
    if (proofFile) {
      const ext = getFileExtensionFromMime(proofFile.type);
      const storagePath = `${batch.id}/${trackingCode}-${Date.now()}.${ext}`;
      const arrayBuffer = await proofFile.arrayBuffer();

      const { error: uploadError } = await supabase.storage
        .from("payment-proofs")
        .upload(storagePath, Buffer.from(arrayBuffer), {
          contentType: proofFile.type,
          upsert: false,
        });

      if (uploadError) {
        return NextResponse.json(
          {
            error: "Gagal mengunggah foto bukti transfer ke penyimpanan.",
            detail: uploadError.message,
          },
          { status: 500 }
        );
      }

      const { data: publicUrlData } = supabase.storage
        .from("payment-proofs")
        .getPublicUrl(storagePath);
      proofImageUrl = publicUrlData.publicUrl;
    }

    // 8. Simpan ke incoming_messages (tanpa potong kuota!)
    const { data: inserted, error: insertError } = await supabase
      .from("incoming_messages")
      .insert({
        batch_id: batch.id,
        user_id: user_id ?? null,
        tracking_code: trackingCode,
        customer_name,
        customer_email,
        raw_message,
        proof_image_url: proofImageUrl,
        intent_class: "UNCLASSIFIED",
        risk_status: "PENDING",
        hitl_status: "PENDING",
      })
      .select("id, tracking_code, hitl_status, created_at")
      .single();

    if (insertError || !inserted) {
      return NextResponse.json(
        {
          error: "Gagal menyimpan pesan pesanan.",
          detail: insertError?.message,
        },
        { status: 500 }
      );
    }

    // 9. Catat audit log awal penerimaan pesan
    await supabase.from("audit_logs").insert({
      message_id: inserted.id,
      actor: "SYSTEM",
      tool_name: "public_message_received",
      input_summary: {
        batch_slug: batch.slug,
        mode: user_id ? "IDENTIFIED" : "GUEST",
        has_proof_image: Boolean(proofImageUrl),
      },
      output_summary: {
        tracking_code: inserted.tracking_code,
        hitl_status: inserted.hitl_status,
      },
      duration_ms: Date.now() - startedAt,
    });

    // TODO (Issue #7 & #8): Pemicu otomatis POST /api/agent/triage & Resend Email Tracking

    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ??
      "http://localhost:3000";

    return NextResponse.json(
      {
        success: true,
        message_id: inserted.id,
        tracking_code: inserted.tracking_code,
        track_url: `${appUrl}/track/${inserted.tracking_code}`,
        hitl_status: inserted.hitl_status,
        has_proof_image: Boolean(proofImageUrl),
        created_at: inserted.created_at,
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    const status = message.includes("Missing NEXT_PUBLIC_SUPABASE_URL") ? 503 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
