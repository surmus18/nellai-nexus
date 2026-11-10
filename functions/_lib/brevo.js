const BREVO_EMAILS_URL = 'https://api.brevo.com/v3/smtp/email';

export async function sendBrevoEmail(env, message) {
  const apiKey = env?.BREVO_API_KEY;
  if (typeof apiKey !== 'string' || !apiKey.trim()) {
    return {
      configured: false,
      httpCode: 503,
      response: { message: 'Email service is not configured' }
    };
  }

  const response = await fetch(BREVO_EMAILS_URL, {
    method: 'POST',
    headers: {
      'api-key': apiKey,
      'Content-Type': 'application/json',
      Accept: 'application/json'
    },
    body: JSON.stringify(message)
  });

  let result;
  try {
    result = await response.json();
  } catch {
    result = null;
  }

  return {
    configured: true,
    httpCode: response.status,
    response: result,
    ok: response.ok
  };
}
