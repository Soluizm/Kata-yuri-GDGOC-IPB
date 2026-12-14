import { z } from "zod";

// Data produk dalam pre-order
export const ProductSchema = z.object({
  name: z.string().min(1, "Nama produk wajib diisi"),
  quantity: z.number().int().positive(),
  unitPrice: z.number().nonnegative(),
});

// Data pesanan PO
export const OrderSchema = z.object({
  customerName: z.string().min(1),
  products: z.array(ProductSchema).min(1),
  notes: z.string().optional(),
});

// Data biaya tambahan
export const PricingSchema = z.object({
  subtotal: z.number().nonnegative(),
  additionalCost: z.number().nonnegative().default(0),
  total: z.number().nonnegative(),
});

// Tipe data TypeScript
export type Product = z.infer<typeof ProductSchema>;
export type Order = z.infer<typeof OrderSchema>;
export type Pricing = z.infer<typeof PricingSchema>;


// ==========================================
// AI AGENT SCHEMAS
// ==========================================

// Kategori pesan pembeli
export const IntentSchema = z.enum([
  "NEW_ORDER",
  "PAYMENT_PROOF",
  "ORDER_REVISION",
  "INQUIRY_ONLY",
  "URGENT_COMPLAINT",
]);

export type Intent = z.infer<typeof IntentSchema>;

// Slot waktu pengambilan
export const TimeSlotSchema = z.enum([
  "PAGI",
  "SORE",
  "KURIR",
]);

// Produk yang diekstrak AI dari pesan
// Dibedakan dari ProductSchema yang sudah ada
export const ParsedProductSchema = z.object({
  name: z.string().min(1),
  variant: z.string().optional(),
  quantity: z.number().int().positive(),
  notes: z.string().optional(),
  allergyNotes: z.string().optional(),
});

export type ParsedProduct = z.infer<
  typeof ParsedProductSchema
>;

// Hasil ekstraksi pesanan
export const OrderExtractionSchema = z.object({
  customerName: z.string().optional(),
  products: z.array(ParsedProductSchema),
  timeSlot: TimeSlotSchema.optional(),
  additionalNotes: z.string().optional(),
});

export type OrderExtraction = z.infer<
  typeof OrderExtractionSchema
>;

// Hasil klasifikasi AI
export const ClassificationSchema = z.object({
  intent: IntentSchema,
  confidence: z.number().min(0).max(1),
  extractedOrder: OrderExtractionSchema.optional(),
  requiresHumanReview: z.boolean(),
  reason: z.string().optional(),
});

export type Classification = z.infer<
  typeof ClassificationSchema
>;

// Hasil ekstraksi bukti transfer
export const PaymentVisionSchema = z.object({
  senderName: z.string().nullable(),
  amount: z.number().nonnegative().nullable(),
  transferDate: z.string().nullable(),
  bankName: z.string().nullable(),
  receiptRefNo: z.string().nullable(),
  confidence: z.number().min(0).max(1),
  needsClarification: z.boolean(),
  clarificationReason: z.string().nullable(),
});

export type PaymentVision = z.infer<
  typeof PaymentVisionSchema
>;
