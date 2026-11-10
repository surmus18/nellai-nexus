/**
 * Nellai Nexus enquiry dispatcher.
 * The browser submits enquiry details to the same-origin Cloudflare Function;
 * the Brevo API key and mail delivery stay server-side.
 */
async function sendNellaiEnquiry(payload) {
  const response = await fetch('/mail', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...payload, template: 'website_enquiry_v1' })
  });
  const result = await response.json();
  if (!response.ok || result.status !== 1) {
    throw new Error(result.error || result.message || 'Email dispatch failed');
  }
  return result.brevo;
}
