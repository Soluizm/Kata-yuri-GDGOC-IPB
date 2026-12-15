import { Resend } from "resend";

export async function sendEmail(to: string, subject: string, text: string) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    throw new Error("RESEND_API_KEY atau EMAIL_FROM belum diisi di .env.local");
  }

  const { data, error } = await new Resend(apiKey).emails.send({
    from,
    to,
    subject,
    text,
  });
  if (error) throw new Error(`Gagal kirim email: ${error.message}`);

  return data?.id;
}