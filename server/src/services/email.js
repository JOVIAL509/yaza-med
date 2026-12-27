const API_URL = 'https://api.brevo.com/v3/smtp/email';

function getSender() {
  const apiKey = process.env.BREVO_API_KEY;
  const configuredFrom = process.env.EMAIL_FROM?.trim();

  if (!apiKey || !configuredFrom) {
    const error = new Error('Email delivery is not configured. Set BREVO_API_KEY and EMAIL_FROM on the API service.');
    error.status = 503;
    throw error;
  }

  const from = configuredFrom.replace(/^["']|["']$/g, '');
  const match = from.match(/^(.*?)\\s*<([^<>]+)>$/);
  if (match) {
    return { apiKey, sender: { name: match[1].replace(/^["']|["']$/g, '').trim(), email: match[2].trim() } };
  }
  return { apiKey, sender: { name: process.env.EMAIL_FROM_NAME || 'Yaza Med', email: from } };
}

async function sendTransactionalEmail({ email, subject, text, html }) {
  const { apiKey, sender } = getSender();
  let response;
  try {
    response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'api-key': apiKey,
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        sender,
        to: [{ email }],
        subject,
        textContent: text,
        htmlContent: html
      }),
      signal: AbortSignal.timeout(15_000)
    });
  } catch {
    const error = new Error('The email provider could not be reached. Please try again.');
    error.status = 502;
    throw error;
  }

  if (!response.ok) {
    const error = new Error(`The email provider rejected the request (HTTP ${response.status}).`);
    error.status = 502;
    throw error;
  }
}

const escapeHtml = value => String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

export async function sendVerificationCode({ email, firstName, code, expiresMinutes }) {
  const safeName = escapeHtml(firstName);
  await sendTransactionalEmail({
    email,
    subject: `${code} is your Yaza Med verification code`,
    text: `Hi ${firstName}, your Yaza Med verification code is ${code}. It expires in ${expiresMinutes} minutes. If you did not request this, you can ignore this email.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:24px auto;padding:28px;border:1px solid #e8e9e3;border-radius:12px;color:#193c38"><p style="font-size:12px;letter-spacing:2px;color:#668056;font-weight:bold">YAZA MED</p><h1 style="font-size:24px">Verify your email</h1><p>Hi ${safeName}, use this code to finish creating your account:</p><p style="font-size:34px;letter-spacing:9px;font-weight:bold;background:#f3f5ed;padding:18px;text-align:center;border-radius:8px">${code}</p><p>This code expires in ${expiresMinutes} minutes. If you did not request it, you can ignore this email.</p></div>`
  });
}

export async function sendPasswordResetCode({ email, firstName, code, expiresMinutes }) {
  const greeting = firstName || 'there';
  const safeName = escapeHtml(greeting);
  await sendTransactionalEmail({
    email,
    subject: `${code} is your Yaza Med password reset code`,
    text: `Hi ${greeting}, use this code to reset your Yaza Med password: ${code}. It expires in ${expiresMinutes} minutes. If you did not request this, ignore this email.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:24px auto;padding:28px;border:1px solid #e8e9e3;border-radius:12px;color:#193c38"><p style="font-size:12px;letter-spacing:2px;color:#668056;font-weight:bold">YAZA MED</p><h1 style="font-size:24px">Reset your password</h1><p>Hi ${safeName}, use this code to choose a new password:</p><p style="font-size:34px;letter-spacing:9px;font-weight:bold;background:#f3f5ed;padding:18px;text-align:center;border-radius:8px">${code}</p><p>This code expires in ${expiresMinutes} minutes. If you did not request a password reset, you can safely ignore this email.</p></div>`
  });
}
