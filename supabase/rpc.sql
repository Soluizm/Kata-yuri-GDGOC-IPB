-- ============================================================
-- BizOrder AI — Atomic Order Approval & Quota Deduction RPC
-- Mencegah Race Condition & Kuota Minus saat Approve Bersamaan
-- ============================================================

CREATE OR REPLACE FUNCTION public.approve_order_and_deduct_quota(
  p_message_id UUID,
  p_items JSONB,           -- Format: [{"product_id": "uuid", "name": "...", "variant": "...", "qty": 2, "unit_price": 45000}]
  p_dp_paid INT,
  p_pickup_slot TEXT,
  p_custom_notes TEXT,
  p_receipt_ref_no TEXT,
  p_seller_reply TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_msg RECORD;
  v_item JSONB;
  v_prod RECORD;
  v_qty INT;
  v_total_amount INT := 0;
  v_payment_status TEXT := 'UNPAID';
  v_order_id UUID;
BEGIN
  -- 1. Lock & fetch incoming message
  SELECT * INTO v_msg
  FROM public.incoming_messages
  WHERE id = p_message_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pesan tidak ditemukan (id: %)', p_message_id;
  END IF;

  IF v_msg.hitl_status = 'APPROVED' THEN
    RAISE EXCEPTION 'Pesan ini sudah pernah disetujui sebelumnya.';
  END IF;

  -- 2. Lock setiap produk, validasi kuota >= qty, potong kuota, & hitung total DETERMINISTIK dari harga DB!
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_item->>'qty')::INT;
    IF v_qty <= 0 THEN
      RAISE EXCEPTION 'Jumlah (qty) harus lebih dari 0.';
    END IF;

    SELECT * INTO v_prod
    FROM public.products
    WHERE id = (v_item->>'product_id')::UUID
      AND batch_id = v_msg.batch_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Produk tidak ditemukan pada batch PO ini.';
    END IF;

    IF v_prod.quota_remaining < v_qty THEN
      RAISE EXCEPTION 'Kuota tidak mencukupi untuk % (%) — tersisa %, diminta %.',
        v_prod.name, v_prod.variant, v_prod.quota_remaining, v_qty;
    END IF;

    UPDATE public.products
    SET quota_remaining = quota_remaining - v_qty
    WHERE id = v_prod.id;

    v_total_amount := v_total_amount + (v_prod.price * v_qty);
  END LOOP;

  -- 3. Tentukan status pembayaran secara deterministik
  IF p_dp_paid >= v_total_amount AND v_total_amount > 0 THEN
    v_payment_status := 'LUNAS';
  ELSIF p_dp_paid > 0 THEN
    v_payment_status := 'DP';
  ELSE
    v_payment_status := 'UNPAID';
  END IF;

  -- 4. Insert ke tabel orders
  INSERT INTO public.orders (
    message_id, batch_id, user_id, tracking_code,
    customer_name, customer_email, items_json,
    total_amount, dp_paid, payment_status,
    pickup_slot, custom_notes, receipt_ref_no
  )
  VALUES (
    v_msg.id, v_msg.batch_id, v_msg.user_id, v_msg.tracking_code,
    v_msg.customer_name, v_msg.customer_email, p_items,
    v_total_amount, COALESCE(p_dp_paid, 0), v_payment_status,
    COALESCE(p_pickup_slot, 'SORE'), p_custom_notes, NULLIF(TRIM(p_receipt_ref_no), '')
  )
  RETURNING id INTO v_order_id;

  -- 5. Update status HITL incoming_messages
  UPDATE public.incoming_messages
  SET hitl_status = 'APPROVED',
      seller_reply = COALESCE(p_seller_reply, 'Pesanan Anda telah disetujui dan kuota telah dikunci!'),
      updated_at = NOW()
  WHERE id = v_msg.id;

  -- 6. Catat audit log keputusan manusia & eksekusi write tool
  INSERT INTO public.audit_logs (message_id, order_id, actor, tool_name, input_summary, output_summary)
  VALUES (
    v_msg.id,
    v_order_id,
    'HUMAN_ADMIN',
    'commit_order_deduct_quota',
    jsonb_build_object('items', p_items, 'dp_paid', p_dp_paid),
    jsonb_build_object('order_id', v_order_id, 'total_amount', v_total_amount, 'payment_status', v_payment_status)
  );

  RETURN jsonb_build_object(
    'success', true,
    'order_id', v_order_id,
    'total_amount', v_total_amount,
    'payment_status', v_payment_status
  );
END;
$$;

REVOKE ALL ON FUNCTION public.approve_order_and_deduct_quota(uuid, jsonb, integer, text, text, text, text)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.approve_order_and_deduct_quota(uuid, jsonb, integer, text, text, text, text)
  TO service_role;
