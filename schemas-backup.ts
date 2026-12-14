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