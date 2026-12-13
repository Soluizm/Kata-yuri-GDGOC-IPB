-- ============================================================
-- BizOrder AI — Synthetic / Dummy Seed Data (100% Data Fiktif)
-- Digunakan untuk Instant Demo Mode (Dapur Nadhira Batch #12)
-- ============================================================

-- Bersihkan data demo sebelumnya (aman dijalankan ulang untuk Reset Demo)
DELETE FROM public.po_batches WHERE slug = 'dapur-nadhira';

-- 1. Buat Batch PO Demo
WITH batch AS (
  INSERT INTO public.po_batches (id, seller_id, seller_name, slug, title, description, close_date, min_dp_percent, status)
  VALUES (
    '11111111-1111-1111-1111-111111111112',
    'demo-seller-dapur-nadhira',
    'Dapur Nadhira',
    'dapur-nadhira',
    'PO Batch #12 — Dimsum & Dessert Weekend',
    'Pre-order buatan rumahan fresh setiap Jumat. Minimal DP 50% untuk penguncian kuota produksi.',
    CURRENT_DATE + INTERVAL '5 days',
    50,
    'OPEN'
  )
  RETURNING id
)
-- 2. Buat 5 Varian Produk (Matcha Box sengaja sisa 2 untuk skenario Over-Quota!)
INSERT INTO public.products (id, batch_id, name, variant, price, quota_total, quota_remaining)
SELECT * FROM (VALUES
  ('22222222-2222-2222-2222-222222222201'::uuid, (SELECT id FROM batch), 'Matcha Dessert Box', 'Premium', 45000, 10, 2),
  ('22222222-2222-2222-2222-222222222202'::uuid, (SELECT id FROM batch), 'Choco Lava Box', 'Dark Choco', 40000, 10, 8),
  ('22222222-2222-2222-2222-222222222203'::uuid, (SELECT id FROM batch), 'Dimsum Ayam (isi 10)', 'Pedas', 30000, 20, 12),
  ('22222222-2222-2222-2222-222222222204'::uuid, (SELECT id FROM batch), 'Dimsum Ayam (isi 10)', 'Original', 28000, 20, 15),
  ('22222222-2222-2222-2222-222222222205'::uuid, (SELECT id FROM batch), 'Brownies Fudgy', 'Almond Cheese', 55000, 8, 5)
) AS v(id, batch_id, name, variant, price, quota_total, quota_remaining);

-- 3. Masukkan 1 Order Sah Sebelumnya (agar uji anti-duplikat receipt_ref_no langsung bekerja!)
INSERT INTO public.incoming_messages (
  id, batch_id, tracking_code, customer_name, customer_email, raw_message,
  intent_class, risk_status, hitl_status, seller_reply
) VALUES (
  '33333333-3333-3333-3333-333333333300',
  '11111111-1111-1111-1111-111111111112',
  'PO-12-A101',
  'Budi Santoso',
  'budi.demo@example.com',
  'Halo kak pesan Dimsum Ori 2 box dan Brownies 1 ya, ambil pagi. Ini bukti transfer lunas.',
  'NEW_ORDER', 'READY_TO_APPROVE', 'APPROVED',
  'Terima kasih Kak Budi, pesanan sudah disetujui dan lunas!'
);

INSERT INTO public.orders (
  message_id, batch_id, tracking_code, customer_name, customer_email,
  items_json, total_amount, dp_paid, payment_status, pickup_slot, custom_notes, receipt_ref_no
) VALUES (
  '33333333-3333-3333-3333-333333333300',
  '11111111-1111-1111-1111-111111111112',
  'PO-12-A101',
  'Budi Santoso',
  'budi.demo@example.com',
  '[{"product_id":"22222222-2222-2222-2222-222222222204","name":"Dimsum Ayam (isi 10)","variant":"Original","qty":2,"unit_price":28000},{"product_id":"22222222-2222-2222-2222-222222222205","name":"Brownies Fudgy","variant":"Almond Cheese","qty":1,"unit_price":55000}]'::jsonb,
  111000, 111000, 'LUNAS', 'PAGI', 'Tambahkan sendok plastik', 'REF-BCA-20261213-001'
);

-- 4. Masukkan 5 Pesan Campuran di Smart Triage Inbox (Mewakili Semua Kelas!)
INSERT INTO public.incoming_messages (
  batch_id, tracking_code, customer_name, customer_email, raw_message,
  intent_class, risk_status, risk_reasons, ai_draft_reply, hitl_status
) VALUES
(
  '11111111-1111-1111-1111-111111111112', 'PO-12-R201', 'Sinta Dewi', 'sinta.demo@example.com',
  'Kak pesan Choco Lava 2 box sama Dimsum Pedas 1 box, ambil sore jam 4. Sudah DP Rp60.000 ya.',
  'NEW_ORDER', 'READY_TO_APPROVE', '[]'::jsonb,
  'Halo Kak Sinta! Pesanan 2x Choco Lava Box & 1x Dimsum Pedas (total Rp110.000, DP Rp60.000) sudah terverifikasi dan siap diproduksi.',
  'PENDING'
),
(
  '11111111-1111-1111-1111-111111111112', 'PO-12-X9K2', 'Raka Pratama', 'raka.demo@example.com',
  'Kak pesan Matcha Dessert Box 4 sama Dimsum Pedas 2, jangan pakai saus kacang ya (alergi), ambil sore. Ini aku tf DP Rp100.000 dulu.',
  'NEW_ORDER', 'RISK_ALERT',
  '["OVER_QUOTA: Matcha Dessert Box diminta 4, sisa kuota hanya 2.", "DP_KURANG: Transfer Rp100.000, minimal DP 50% adalah Rp120.000 (kurang Rp20.000)."]'::jsonb,
  'Halo Kak Raka, mohon maaf sisa kuota Matcha Dessert Box tinggal 2 box. Jika diubah ke 2 Matcha + 2 Dimsum Pedas (total Rp150.000), DP Rp100.000 Kakak langsung mencukupi. Apakah bersedia disesuaikan?',
  'PENDING'
),
(
  '11111111-1111-1111-1111-111111111112', 'PO-12-C303', 'Nadia Putri', 'nadia.demo@example.com',
  'Kak mau pesan Dimsum 3 box ya buat besok, nanti bayar pas ambil boleh?',
  'NEW_ORDER', 'NEEDS_CLARIFICATION',
  '["VARIAN_BELUM_JELAS: Belum memilih varian Dimsum (Pedas / Original).", "BELUM_ADA_DP: Belum melampirkan bukti transfer minimal DP 50%."]'::jsonb,
  'Halo Kak Nadia! Untuk 3 box Dimsum mau varian Pedas atau Original ya? Mohon konfirmasi juga slot ambil (Pagi/Sore) & bukti DP 50% agar kuota bisa kami kunci.',
  'PENDING'
),
(
  '11111111-1111-1111-1111-111111111112', 'PO-12-D404', 'Dimas Aditya', 'dimas.demo@example.com',
  'Kak ini bukti transfer pelunasan pesanan aku ya (No Ref: REF-BCA-20261213-001).',
  'PAYMENT_PROOF', 'RISK_ALERT',
  '["DUPLICATE_RECEIPT: Nomor referensi REF-BCA-20261213-001 sudah pernah digunakan pada order PO-12-A101 (Budi Santoso)."]'::jsonb,
  'Halo Kak Dimas, sistem mendeteksi nomor referensi bukti transfer ini sudah pernah tercatat pada transaksi sebelumnya. Mohon kirimkan bukti transfer terbaru ya Kak.',
  'PENDING'
),
(
  '11111111-1111-1111-1111-111111111112', 'PO-12-Q505', 'Tari Lestari', 'tari.demo@example.com',
  'Kak ini produknya halal dan bisa kirim kurir ke area Dramaga IPB ga?',
  'INQUIRY_ONLY', 'READY_TO_APPROVE', '[]'::jsonb,
  'Halo Kak Tari! Semua menu Dapur Nadhira 100% halal & fresh buatan rumahan. Kami melayani slot ambil Pagi/Sore dan kirim kurir ke area Dramaga IPB. Silakan langsung pesan di halaman PO ya!',
  'PENDING'
);
