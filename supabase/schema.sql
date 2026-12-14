-- ============================================================
-- BizOrder AI — Supabase PostgreSQL Schema (5 Core Tables)
-- Tech League 2026 — GDGoC IPB University
-- Multi-tenant ready (seller_id) + Dual Buyer Mode (user_id nullable)
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. PO Batches (Periode PO per Penjual/Toko)
CREATE TABLE IF NOT EXISTS public.po_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id TEXT NOT NULL,
  seller_name TEXT NOT NULL DEFAULT 'Dapur Nadhira',
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT,
  open_date DATE NOT NULL DEFAULT CURRENT_DATE,
  close_date DATE NOT NULL,
  min_dp_percent INT NOT NULL DEFAULT 50 CHECK (min_dp_percent BETWEEN 0 AND 100),
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'CLOSED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Products (Katalog Menu, Harga Deterministik & Kuota Real-Time)
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID NOT NULL REFERENCES public.po_batches(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  variant TEXT NOT NULL DEFAULT 'Original',
  price INT NOT NULL CHECK (price >= 0),
  quota_total INT NOT NULL CHECK (quota_total >= 0),
  quota_remaining INT NOT NULL CHECK (quota_remaining >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Incoming Messages (Pintu Masuk Portal Pembeli + Hasil Klasifikasi 3 Lapis + HITL)
CREATE TABLE IF NOT EXISTS public.incoming_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID NOT NULL REFERENCES public.po_batches(id) ON DELETE CASCADE,
  user_id UUID NULL, -- NULL = Mode Tamu (Guest), terisi auth.uid() = Mode Teridentifikasi
  tracking_code TEXT NOT NULL UNIQUE,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  raw_message TEXT NOT NULL,
  proof_image_url TEXT NULL,
  intent_class TEXT NOT NULL DEFAULT 'UNCLASSIFIED'
    CHECK (intent_class IN ('UNCLASSIFIED', 'NEW_ORDER', 'PAYMENT_PROOF', 'ORDER_REVISION', 'INQUIRY_ONLY', 'URGENT_COMPLAINT')),
  risk_status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (risk_status IN ('PENDING', 'READY_TO_APPROVE', 'NEEDS_CLARIFICATION', 'RISK_ALERT', 'REVISION_CONFLICT')),
  risk_reasons JSONB NOT NULL DEFAULT '[]'::jsonb,
  ai_extracted_json JSONB NULL,
  ai_draft_reply TEXT NULL,
  seller_reply TEXT NULL,
  hitl_status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (hitl_status IN ('PENDING', 'APPROVED', 'CLARIFICATION_SENT', 'REJECTED', 'RESOLVED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Orders (Pesanan Sah Pasca-Approve HITL — Sumber Invoice PDF & Rekap Dapur CSV)
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id UUID NOT NULL REFERENCES public.incoming_messages(id) ON DELETE RESTRICT,
  batch_id UUID NOT NULL REFERENCES public.po_batches(id) ON DELETE CASCADE,
  user_id UUID NULL, -- NULL = Mode Tamu, terisi = Mode Teridentifikasi (/my-orders)
  tracking_code TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  items_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_amount INT NOT NULL CHECK (total_amount >= 0),
  dp_paid INT NOT NULL DEFAULT 0 CHECK (dp_paid >= 0),
  payment_status TEXT NOT NULL DEFAULT 'DP' CHECK (payment_status IN ('UNPAID', 'DP', 'LUNAS')),
  pickup_slot TEXT NOT NULL DEFAULT 'SORE' CHECK (pickup_slot IN ('PAGI', 'SORE', 'KURIR')),
  custom_notes TEXT NULL,
  receipt_ref_no TEXT NULL,
  order_status TEXT NOT NULL DEFAULT 'CONFIRMED'
    CHECK (order_status IN ('CONFIRMED', 'IN_PRODUCTION', 'READY', 'COMPLETED', 'ISSUE_FLAGGED', 'CANCELLED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Audit Logs (Jejak Tool Calling AI Agent & Keputusan Manusia untuk Live Trace UI)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id UUID NULL REFERENCES public.incoming_messages(id) ON DELETE CASCADE,
  order_id UUID NULL REFERENCES public.orders(id) ON DELETE SET NULL,
  actor TEXT NOT NULL CHECK (actor IN ('AI_AGENT', 'HUMAN_ADMIN', 'SYSTEM')),
  tool_name TEXT NOT NULL,
  input_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  output_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  duration_ms INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for fast queries & anti-duplicate receipt check
CREATE INDEX IF NOT EXISTS idx_products_batch ON public.products(batch_id);
CREATE INDEX IF NOT EXISTS idx_messages_batch_status ON public.incoming_messages(batch_id, hitl_status, intent_class);
CREATE INDEX IF NOT EXISTS idx_messages_user ON public.incoming_messages(user_id) WHERE user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_orders_batch ON public.orders(batch_id);
CREATE INDEX IF NOT EXISTS idx_orders_user ON public.orders(user_id) WHERE user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_orders_receipt_ref ON public.orders(receipt_ref_no) WHERE receipt_ref_no IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_audit_logs_message ON public.audit_logs(message_id, created_at);

-- Row Level Security (aktif di semua tabel public; akses API backend melalui service_role)
ALTER TABLE public.po_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incoming_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Eksplisit grant untuk service_role (dibutuhkan pada proyek Supabase baru dengan default grant opt-in)
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.po_batches,
  public.products,
  public.incoming_messages,
  public.orders,
  public.audit_logs
TO service_role;

-- NOTE: Setelah menjalankan file ini di Supabase SQL Editor,
-- buat Storage Bucket publik bernama: payment-proofs (max file size 5MB, allowed: image/jpeg, image/png, image/webp).
