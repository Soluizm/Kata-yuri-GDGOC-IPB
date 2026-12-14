import crypto from "crypto";

// Alfabet tanpa karakter ambigu (O/0, I/1/L) agar mudah dibaca pembeli
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/**
 * Menghasilkan kode tracking acak non-urutan (contoh: PO-8K4M9X)
 * untuk mencegah tebak-tebakan urutan ID (Kerentanan #5 Privasi Publik).
 */
export function generateTrackingCode(prefix = "PO"): string {
  const bytes = crypto.randomBytes(6);
  let token = "";
  for (let i = 0; i < 6; i++) {
    token += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return `${prefix}-${token}`;
}

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const MAX_PROOF_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export function getFileExtensionFromMime(mime: string): string {
  switch (mime) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    default:
      return "bin";
  }
}
