import { NextResponse } from "next/server";
import { DEMO_BATCH_ID, DEMO_BATCH_SLUG, DEMO_SELLER_ID } from "@/lib/auth";
import { getSupabaseAdminClient } from "@/lib/supabase";

/**
 * POST /api/demo/reset
 * Mengembalikan data demo `Dapur Nadhira Batch #12` (slug: dapur-nadhira)
 * ke kondisi awal yang bersih (1 batch, 5 produk, 1 order sah PO-12-A101,
 * dan 5 pesan campuran di Smart Triage Inbox).
 */
export async function POST() {
  try {
    const supabase = getSupabaseAdminClient();

    // 1. Bersihkan batch demo lama (ON DELETE CASCADE membersihkan products, incoming_messages, orders, audit_logs)
    const { error: deleteErr } = await supabase
      .from("po_batches")
      .delete()
      .eq("slug", DEMO_BATCH_SLUG);

    if (deleteErr) {
      return NextResponse.json(
        { error: "Gagal membersihkan data demo lama.", detail: deleteErr.message },
        { status: 500 }
      );
    }

    // 2. Buat ulang Batch PO Demo
    const today = new Date();
    const closeDate = new Date(today.getTime() + 5 * 24 * 60 * 60 * 1000);
    const openDateStr = today.toISOString().slice(0, 10);
    const closeDateStr = closeDate.toISOString().slice(0, 10);

    const { error: batchErr } = await supabase.from("po_batches").insert({
      id: DEMO_BATCH_ID,
      seller_id: DEMO_SELLER_ID,
      seller_name: "Dapur Nadhira",
      slug: DEMO_BATCH_SLUG,
      title: "PO Batch #12 — Dimsum & Dessert Weekend",
      description:
        "Pre-order buatan rumahan fresh setiap Jumat. Minimal DP 50% untuk penguncian kuota produksi.",
      open_date: openDateStr,
      close_date: closeDateStr,
      min_dp_percent: 50,
      status: "OPEN",
    });

    if (batchErr) {
      return NextResponse.json(
        { error: "Gagal membuat ulang batch demo.", detail: batchErr.message },
        { status: 500 }
      );
    }

    // 3. Seed 5 varian produk (Matcha Dessert Box sisa 2 untuk skenario Over-Quota & Race Condition!)
    const { error: prodErr } = await supabase.from("products").insert([
      {
        id: "22222222-2222-2222-2222-222222222201",
        batch_id: DEMO_BATCH_ID,
        name: "Matcha Dessert Box",
        variant: "Premium",
        price: 45000,
        quota_total: 10,
        quota_remaining: 2,
      },
      {
        id: "22222222-2222-2222-2222-222222222202",
        batch_id: DEMO_BATCH_ID,
        name: "Choco Lava Box",
        variant: "Dark Choco",
        price: 40000,
        quota_total: 10,
        quota_remaining: 8,
      },
      {
        id: "22222222-2222-2222-2222-222222222203",
        batch_id: DEMO_BATCH_ID,
        name: "Dimsum Ayam (isi 10)",
        variant: "Pedas",
        price: 30000,
        quota_total: 20,
        quota_remaining: 12,
      },
      {
        id: "22222222-2222-2222-2222-222222222204",
        batch_id: DEMO_BATCH_ID,
        name: "Dimsum Ayam (isi 10)",
        variant: "Original",
        price: 28000,
        quota_total: 20,
        quota_remaining: 15,
      },
      {
        id: "22222222-2222-2222-2222-222222222205",
        batch_id: DEMO_BATCH_ID,
        name: "Brownies Fudgy",
        variant: "Almond Cheese",
        price: 55000,
        quota_total: 8,
        quota_remaining: 5,
      },
    ]);

    if (prodErr) {
      return NextResponse.json(
        { error: "Gagal mengisi ulang katalog produk demo.", detail: prodErr.message },
        { status: 500 }
      );
    }

    // 4. Seed 1 pesan & order sah sebelumnya (untuk uji anti-duplikat REF-BCA-20261213-001)
    const approvedMsgId = "33333333-3333-3333-3333-333333333300";

    const { error: approvedMsgErr } = await supabase
      .from("incoming_messages")
      .insert({
        id: approvedMsgId,
        batch_id: DEMO_BATCH_ID,
        tracking_code: "PO-12-A101",
        customer_name: "Budi Santoso",
        customer_email: "budi.demo@example.com",
        raw_message:
          "Halo kak pesan Dimsum Ori 2 box dan Brownies 1 ya, ambil pagi. Ini bukti transfer lunas.",
        intent_class: "NEW_ORDER",
        risk_status: "READY_TO_APPROVE",
        hitl_status: "APPROVED",
        seller_reply: "Terima kasih Kak Budi, pesanan sudah disetujui dan lunas!",
      });

    if (approvedMsgErr) {
      return NextResponse.json(
        { error: "Gagal membuat pesan approved demo.", detail: approvedMsgErr.message },
        { status: 500 }
      );
    }

    const { error: orderErr } = await supabase.from("orders").insert({
      message_id: approvedMsgId,
      batch_id: DEMO_BATCH_ID,
      tracking_code: "PO-12-A101",
      customer_name: "Budi Santoso",
      customer_email: "budi.demo@example.com",
      items_json: [
        {
          product_id: "22222222-2222-2222-2222-222222222204",
          name: "Dimsum Ayam (isi 10)",
          variant: "Original",
          qty: 2,
          unit_price: 28000,
        },
        {
          product_id: "22222222-2222-2222-2222-222222222205",
          name: "Brownies Fudgy",
          variant: "Almond Cheese",
          qty: 1,
          unit_price: 55000,
        },
      ],
      total_amount: 111000,
      dp_paid: 111000,
      payment_status: "LUNAS",
      pickup_slot: "PAGI",
      custom_notes: "Tambahkan sendok plastik",
      receipt_ref_no: "REF-BCA-20261213-001",
    });

    if (orderErr) {
      return NextResponse.json(
        { error: "Gagal membuat order demo.", detail: orderErr.message },
        { status: 500 }
      );
    }

    // 5. Seed 5 pesan campuran di Smart Triage Inbox
    const { error: inboxErr } = await supabase.from("incoming_messages").insert([
      {
        batch_id: DEMO_BATCH_ID,
        tracking_code: "PO-12-R201",
        customer_name: "Sinta Dewi",
        customer_email: "sinta.demo@example.com",
        raw_message:
          "Kak pesan Choco Lava 2 box sama Dimsum Pedas 1 box, ambil sore jam 4. Sudah DP Rp60.000 ya.",
        intent_class: "NEW_ORDER",
        risk_status: "READY_TO_APPROVE",
        risk_reasons: [],
        ai_draft_reply:
          "Halo Kak Sinta! Pesanan 2x Choco Lava Box & 1x Dimsum Pedas (total Rp110.000, DP Rp60.000) sudah terverifikasi dan siap diproduksi.",
        hitl_status: "PENDING",
      },
      {
        batch_id: DEMO_BATCH_ID,
        tracking_code: "PO-12-X9K2",
        customer_name: "Raka Pratama",
        customer_email: "raka.demo@example.com",
        raw_message:
          "Kak pesan Matcha Dessert Box 4 sama Dimsum Pedas 2, jangan pakai saus kacang ya (alergi), ambil sore. Ini aku tf DP Rp100.000 dulu.",
        intent_class: "NEW_ORDER",
        risk_status: "RISK_ALERT",
        risk_reasons: [
          "OVER_QUOTA: Matcha Dessert Box diminta 4, sisa kuota hanya 2.",
          "DP_KURANG: Transfer Rp100.000, minimal DP 50% adalah Rp120.000 (kurang Rp20.000).",
        ],
        ai_draft_reply:
          "Halo Kak Raka, mohon maaf sisa kuota Matcha Dessert Box tinggal 2 box. Jika diubah ke 2 Matcha + 2 Dimsum Pedas (total Rp150.000), DP Rp100.000 Kakak langsung mencukupi. Apakah bersedia disesuaikan?",
        hitl_status: "PENDING",
      },
      {
        batch_id: DEMO_BATCH_ID,
        tracking_code: "PO-12-C303",
        customer_name: "Nadia Putri",
        customer_email: "nadia.demo@example.com",
        raw_message:
          "Kak mau pesan Dimsum 3 box ya buat besok, nanti bayar pas ambil boleh?",
        intent_class: "NEW_ORDER",
        risk_status: "NEEDS_CLARIFICATION",
        risk_reasons: [
          "VARIAN_BELUM_JELAS: Belum memilih varian Dimsum (Pedas / Original).",
          "BELUM_ADA_DP: Belum melampirkan bukti transfer minimal DP 50%.",
        ],
        ai_draft_reply:
          "Halo Kak Nadia! Untuk 3 box Dimsum mau varian Pedas atau Original ya? Mohon konfirmasi juga slot ambil (Pagi/Sore) & bukti DP 50% agar kuota bisa kami kunci.",
        hitl_status: "PENDING",
      },
      {
        batch_id: DEMO_BATCH_ID,
        tracking_code: "PO-12-D404",
        customer_name: "Dimas Aditya",
        customer_email: "dimas.demo@example.com",
        raw_message:
          "Kak ini bukti transfer pelunasan pesanan aku ya (No Ref: REF-BCA-20261213-001).",
        intent_class: "PAYMENT_PROOF",
        risk_status: "RISK_ALERT",
        risk_reasons: [
          "DUPLICATE_RECEIPT: Nomor referensi REF-BCA-20261213-001 sudah pernah digunakan pada order PO-12-A101 (Budi Santoso).",
        ],
        ai_draft_reply:
          "Halo Kak Dimas, sistem mendeteksi nomor referensi bukti transfer ini sudah pernah tercatat pada transaksi sebelumnya. Mohon kirimkan bukti transfer terbaru ya Kak.",
        hitl_status: "PENDING",
      },
      {
        batch_id: DEMO_BATCH_ID,
        tracking_code: "PO-12-Q505",
        customer_name: "Tari Lestari",
        customer_email: "tari.demo@example.com",
        raw_message:
          "Kak ini produknya halal dan bisa kirim kurir ke area Dramaga IPB ga?",
        intent_class: "INQUIRY_ONLY",
        risk_status: "READY_TO_APPROVE",
        risk_reasons: [],
        ai_draft_reply:
          "Halo Kak Tari! Semua menu Dapur Nadhira 100% halal & fresh buatan rumahan. Kami melayani slot ambil Pagi/Sore dan kirim kurir ke area Dramaga IPB. Silakan langsung pesan di halaman PO ya!",
        hitl_status: "PENDING",
      },
    ]);

    if (inboxErr) {
      return NextResponse.json(
        { error: "Gagal mengisi ulang pesan inbox demo.", detail: inboxErr.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Data demo Dapur Nadhira Batch #12 berhasil di-reset ke kondisi awal.",
      batch_slug: DEMO_BATCH_SLUG,
      counts: {
        products: 5,
        approved_orders: 1,
        pending_inbox_messages: 5,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    const status = message.includes("Missing NEXT_PUBLIC_SUPABASE_URL") ? 503 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
