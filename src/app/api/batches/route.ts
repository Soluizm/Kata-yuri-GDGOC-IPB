import { NextResponse } from "next/server";
import { z } from "zod";
import { resolveSellerActor } from "@/lib/auth";
import { getSupabaseAdminClient } from "@/lib/supabase";

const CreateBatchSchema = z.object({
  seller_name: z.string().trim().min(2, "Nama toko minimal 2 karakter.").max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug hanya boleh huruf kecil, angka, dan tanda hubung (-).")
    .min(3)
    .max(80)
    .optional(),
  title: z.string().trim().min(3, "Judul batch PO minimal 3 karakter.").max(160),
  description: z.string().trim().max(1000).nullable().optional(),
  open_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format open_date harus YYYY-MM-DD.")
    .optional(),
  close_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format close_date harus YYYY-MM-DD."),
  min_dp_percent: z.number().int().min(0).max(100).default(50),
  status: z.enum(["OPEN", "CLOSED"]).default("OPEN"),
});

function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return base || "toko-po";
}

/**
 * GET /api/batches
 * Mengembalikan daftar Batch PO beserta produk untuk seller aktif
 * (mendukung Seller Login via Bearer token maupun Instant Demo Mode).
 */
export async function GET(request: Request) {
  try {
    const actor = await resolveSellerActor(request);
    const supabase = getSupabaseAdminClient();

    const { data: batches, error: batchErr } = await supabase
      .from("po_batches")
      .select(
        "id, seller_id, seller_name, slug, title, description, open_date, close_date, min_dp_percent, status, created_at"
      )
      .eq("seller_id", actor.userId)
      .order("created_at", { ascending: false });

    if (batchErr) {
      return NextResponse.json(
        { error: "Gagal mengambil daftar batch PO.", detail: batchErr.message },
        { status: 500 }
      );
    }

    const batchIds = (batches ?? []).map((b) => b.id);
    let productsByBatch = new Map<string, unknown[]>();

    if (batchIds.length > 0) {
      const { data: products, error: prodErr } = await supabase
        .from("products")
        .select("id, batch_id, name, variant, price, quota_total, quota_remaining, created_at")
        .in("batch_id", batchIds)
        .order("name", { ascending: true })
        .order("variant", { ascending: true });

      if (prodErr) {
        return NextResponse.json(
          { error: "Gagal mengambil daftar produk.", detail: prodErr.message },
          { status: 500 }
        );
      }

      productsByBatch = new Map();
      for (const p of products ?? []) {
        const list = productsByBatch.get(p.batch_id) ?? [];
        list.push(p);
        productsByBatch.set(p.batch_id, list);
      }
    }

    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ??
      "http://localhost:3000";

    const result = (batches ?? []).map((b) => ({
      ...b,
      portal_url: `${appUrl}/po/${b.slug}`,
      products: productsByBatch.get(b.id) ?? [],
    }));

    return NextResponse.json({
      seller_id: actor.userId,
      is_demo: actor.isDemo,
      batches: result,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    const status = message.includes("Missing NEXT_PUBLIC_SUPABASE_URL") ? 503 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

/**
 * POST /api/batches
 * Membuat Batch PO baru & men-generate link unik /po/[slug] untuk seller aktif.
 */
export async function POST(request: Request) {
  try {
    const bodyRaw = await request.json().catch(() => null);
    const parsed = CreateBatchSchema.safeParse(bodyRaw);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Data batch PO belum valid.",
          issues: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const actor = await resolveSellerActor(request);
    const supabase = getSupabaseAdminClient();

    // Generate slug unik jika tidak dikirim atau sudah terpakai
    let candidateSlug = parsed.data.slug ?? slugify(parsed.data.seller_name);
    for (let attempt = 0; attempt < 5; attempt++) {
      const { data: existing } = await supabase
        .from("po_batches")
        .select("id")
        .eq("slug", candidateSlug)
        .maybeSingle();

      if (!existing) break;

      if (parsed.data.slug && attempt === 0) {
        return NextResponse.json(
          { error: `Slug '${candidateSlug}' sudah digunakan. Silakan pilih slug lain.` },
          { status: 409 }
        );
      }
      const suffix = Math.random().toString(36).slice(2, 6);
      candidateSlug = `${slugify(parsed.data.seller_name)}-${suffix}`;
    }

    const { data: created, error: insertErr } = await supabase
      .from("po_batches")
      .insert({
        seller_id: actor.userId,
        seller_name: parsed.data.seller_name,
        slug: candidateSlug,
        title: parsed.data.title,
        description: parsed.data.description ?? null,
        open_date: parsed.data.open_date ?? new Date().toISOString().slice(0, 10),
        close_date: parsed.data.close_date,
        min_dp_percent: parsed.data.min_dp_percent,
        status: parsed.data.status,
      })
      .select(
        "id, seller_id, seller_name, slug, title, description, open_date, close_date, min_dp_percent, status, created_at"
      )
      .single();

    if (insertErr || !created) {
      return NextResponse.json(
        { error: "Gagal membuat batch PO baru.", detail: insertErr?.message },
        { status: 500 }
      );
    }

    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ??
      "http://localhost:3000";

    return NextResponse.json(
      {
        success: true,
        batch: {
          ...created,
          portal_url: `${appUrl}/po/${created.slug}`,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    const status = message.includes("Missing NEXT_PUBLIC_SUPABASE_URL") ? 503 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
