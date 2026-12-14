export type IntentClass =
  | "UNCLASSIFIED"
  | "NEW_ORDER"
  | "PAYMENT_PROOF"
  | "ORDER_REVISION"
  | "INQUIRY_ONLY"
  | "URGENT_COMPLAINT";

export type RiskStatus =
  | "PENDING"
  | "READY_TO_APPROVE"
  | "NEEDS_CLARIFICATION"
  | "RISK_ALERT"
  | "REVISION_CONFLICT";

export type HitlStatus =
  | "PENDING"
  | "APPROVED"
  | "CLARIFICATION_SENT"
  | "REJECTED"
  | "RESOLVED";

export type PaymentStatus = "UNPAID" | "DP" | "LUNAS";
export type PickupSlot = "PAGI" | "SORE" | "KURIR";
export type OrderStatus =
  | "CONFIRMED"
  | "IN_PRODUCTION"
  | "READY"
  | "COMPLETED"
  | "ISSUE_FLAGGED"
  | "CANCELLED";

export interface PoBatch {
  id: string;
  seller_id: string;
  seller_name: string;
  slug: string;
  title: string;
  description: string | null;
  open_date: string;
  close_date: string;
  min_dp_percent: number;
  status: "OPEN" | "CLOSED";
  created_at: string;
}

export interface Product {
  id: string;
  batch_id: string;
  name: string;
  variant: string;
  price: number;
  quota_total: number;
  quota_remaining: number;
  created_at: string;
}

export interface OrderItem {
  product_id: string;
  name: string;
  variant: string;
  qty: number;
  unit_price: number;
}

export interface ExtractedVisionPayment {
  sender_name: string | null;
  amount: number | null;
  transfer_date: string | null;
  bank_or_ewallet: string | null;
  receipt_ref_no: string | null;
  is_readable: boolean;
}

export interface AiExtractedPayload {
  items: OrderItem[];
  pickup_slot: PickupSlot | null;
  custom_notes: string | null;
  calculated_total: number;
  min_dp_required: number;
  vision_payment: ExtractedVisionPayment | null;
  customer_history_summary?: string | null;
}

export interface IncomingMessage {
  id: string;
  batch_id: string;
  user_id: string | null;
  tracking_code: string;
  customer_name: string;
  customer_email: string;
  raw_message: string;
  proof_image_url: string | null;
  intent_class: IntentClass;
  risk_status: RiskStatus;
  risk_reasons: string[];
  ai_extracted_json: AiExtractedPayload | null;
  ai_draft_reply: string | null;
  seller_reply: string | null;
  hitl_status: HitlStatus;
  created_at: string;
  updated_at: string;
}

export interface OrderRecord {
  id: string;
  message_id: string;
  batch_id: string;
  user_id: string | null;
  tracking_code: string;
  customer_name: string;
  customer_email: string;
  items_json: OrderItem[];
  total_amount: number;
  dp_paid: number;
  payment_status: PaymentStatus;
  pickup_slot: PickupSlot;
  custom_notes: string | null;
  receipt_ref_no: string | null;
  order_status: OrderStatus;
  created_at: string;
}

export interface AuditLog {
  id: string;
  message_id: string | null;
  order_id: string | null;
  actor: "AI_AGENT" | "HUMAN_ADMIN" | "SYSTEM";
  tool_name: string;
  input_summary: Record<string, unknown>;
  output_summary: Record<string, unknown>;
  duration_ms: number;
  created_at: string;
}
