import { getSupabaseAdminClient } from "./supabase";
import type { OrderItem, PoBatch, Product } from "./types";

export interface RequestedProduct {
  name: string;
  variant?: string;
  quantity: number;
}

type Batch = Pick<PoBatch, "status" | "close_date" | "min_dp_percent">;

const words = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

function findProduct(products: Product[], req: RequestedProduct) {
  const asked = words(`${req.name} ${req.variant ?? ""}`);
  const full = (p: Product) =>
    words(`${p.name} ${p.variant === "Original" ? "" : p.variant}`);

  const candidates = products.filter((p) => {
    const known = words(`${p.name} ${p.variant}`);
    return (
      words(p.name).every((w) => asked.includes(w)) &&
      asked.every((w) => known.includes(w))
    );
  });
  if (candidates.length === 1) return candidates[0];

  const exact = candidates.filter((p) => full(p).every((w) => asked.includes(w))
    && asked.every((w) => full(p).includes(w)));
  return exact.length === 1 ? exact[0] : null;
}

export function calculatePricing(
  products: Product[],
  batch: Batch,
  requested: RequestedProduct[]
) {
  const problems: string[] = [];
  const items: OrderItem[] = [];
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

  if (batch.status !== "OPEN" || batch.close_date < today) {
    problems.push("Periode PO sudah ditutup.");
  }
  if (requested.length === 0) problems.push("Tidak ada produk yang terbaca.");

  for (const req of requested) {
    const product = findProduct(products, req);
    if (!product) {
      problems.push(`Produk "${req.name} ${req.variant ?? ""}" tidak ditemukan atau variannya belum jelas.`);
      continue;
    }
    const existing = items.find((i) => i.product_id === product.id);
    if (existing) existing.qty += req.quantity;
    else
      items.push({
        product_id: product.id,
        name: product.name,
        variant: product.variant,
        qty: req.quantity,
        unit_price: product.price,
      });
  }

  for (const item of items) {
    const left = products.find((p) => p.id === item.product_id)!.quota_remaining;
    if (item.qty > left) {
      problems.push(`Kuota ${item.name} (${item.variant}) tinggal ${left}, diminta ${item.qty}.`);
    }
  }

  const total = items.reduce((sum, i) => sum + i.qty * i.unit_price, 0);
  return {
    items,
    calculated_total: total,
    min_dp_required: Math.ceil((total * batch.min_dp_percent) / 100),
    problems,
  };
}

export async function checkPricing(batchId: string, requested: RequestedProduct[]) {
  const db = getSupabaseAdminClient();

  const batch = await db
    .from("po_batches")
    .select("status, close_date, min_dp_percent")
    .eq("id", batchId)
    .single();
  if (batch.error) throw new Error(`Gagal ambil batch: ${batch.error.message}`);

  const products = await db.from("products").select("*").eq("batch_id", batchId);
  if (products.error) throw new Error(`Gagal ambil produk: ${products.error.message}`);

  return calculatePricing(products.data as Product[], batch.data as Batch, requested);
}