// Envoi d'emails transactionnels via Brevo (côté serveur uniquement).
export async function sendBrevoEmail(opts: {
  to: string; subject: string; html: string; text: string; senderName: string;
}): Promise<{ ok: boolean; error?: string }> {
  const key = process.env.BREVO_API_KEY;
  if (!key) return { ok: false, error: 'BREVO_API_KEY manquante' };
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: opts.senderName.slice(0, 70), email: process.env.BREVO_SENDER_EMAIL || 'notifications@outam.app' },
      to: [{ email: opts.to }],
      subject: opts.subject,
      htmlContent: opts.html,
      textContent: opts.text,
    }),
  });
  if (!res.ok) return { ok: false, error: `Brevo ${res.status}: ${(await res.text()).slice(0, 300)}` };
  return { ok: true };
}
