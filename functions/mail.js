import { sendBrevoEmail } from './_lib/brevo.js';

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: {
    'Content-Type': 'application/json; charset=UTF-8',
    'Access-Control-Allow-Origin': '*'
  }
});

const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[character]));

function buildWebsiteEnquiryHtml(data) {
  const refId = escapeHtml(data.refId);
  const name = escapeHtml(data.name);
  const phone = escapeHtml(data.phone);
  const service = escapeHtml(data.service);
  const date = escapeHtml(data.date);
  const venue = escapeHtml(data.venue);
  const count = escapeHtml(data.guests || 'N/A');
  const notes = escapeHtml(data.notes || 'None');

  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 6px; overflow: hidden;">
      <div style="background: #16215c; color: #ffffff; padding: 20px; border-bottom: 4px solid #d81b60;">
        <h2 style="margin: 0; font-size: 22px; letter-spacing: 1px;">NELLAI NEXUS</h2>
        <p style="margin: 4px 0 0 0; font-size: 13px; color: #f472b6;">New Event Enquiry Received</p>
      </div>
      <div style="padding: 24px;">
        <p style="font-size: 14px; color: #334155; margin-top: 0;">A customer has submitted an event enquiry on <strong>nellainexus.in</strong>.</p>
        <table style="width: 100%; border-collapse: collapse; margin: 18px 0; font-size: 13px;">
          <tr style="background: #f8fafc; border-bottom: 1px solid #e2e8f0;"><td style="padding: 10px; font-weight: bold; width: 35%;">Ref ID:</td><td style="padding: 10px; color: #d81b60; font-weight: bold; font-family: monospace;">${refId}</td></tr>
          <tr style="border-bottom: 1px solid #e2e8f0;"><td style="padding: 10px; font-weight: bold;">Name:</td><td style="padding: 10px; font-weight: bold;">${name}</td></tr>
          <tr style="background: #f8fafc; border-bottom: 1px solid #e2e8f0;"><td style="padding: 10px; font-weight: bold;">Phone:</td><td style="padding: 10px;"><a href="tel:${phone}" style="color: #2563eb; font-weight: bold; text-decoration: none;">${phone}</a></td></tr>
          <tr style="border-bottom: 1px solid #e2e8f0;"><td style="padding: 10px; font-weight: bold;">Service:</td><td style="padding: 10px; font-weight: bold;">${service}</td></tr>
          <tr style="background: #f8fafc; border-bottom: 1px solid #e2e8f0;"><td style="padding: 10px; font-weight: bold;">Date:</td><td style="padding: 10px;">${date}</td></tr>
          <tr style="border-bottom: 1px solid #e2e8f0;"><td style="padding: 10px; font-weight: bold;">Venue:</td><td style="padding: 10px;">${venue}</td></tr>
          <tr style="background: #f8fafc; border-bottom: 1px solid #e2e8f0;"><td style="padding: 10px; font-weight: bold;">Count:</td><td style="padding: 10px;">${count}</td></tr>
          <tr><td style="padding: 10px; font-weight: bold;">Notes:</td><td style="padding: 10px;">${notes}</td></tr>
        </table>
        <div style="text-align: center; margin-top: 20px;">
          <a href="https://wa.me/91${phone}" style="background: #059669; color: #ffffff; padding: 10px 20px; text-decoration: none; border-radius: 4px; font-size: 13px; font-weight: bold; display: inline-block;">Chat with Customer on WhatsApp</a>
        </div>
      </div>
      <div style="background: #f1f5f9; padding: 14px 24px; font-size: 11px; color: #64748b; border-top: 1px solid #e2e8f0;">
        196, SM Plaza, Tiruchendur Road, Samathanapuram, Palayamkottai - 627002. | Call: +91 96262 72817
      </div>
    </div>
  `;
}

function buildLegacyMailHtml(data) {
  const rows = [
    ['Ref ID:', data.refId],
    ['Name:', data.name],
    ['Phone:', data.phone],
    ['Service:', data.service],
    ['Date:', data.date],
    ['Venue:', data.venue],
    ['Guests:', data.guests],
    ['Notes:', data.notes]
  ];
  const tableRows = rows.map(([label, value], index) => `<tr style="${index % 2 === 0 ? 'background: #f8fafc; ' : ''}border-bottom: 1px solid #e2e8f0;"><td style="padding: 10px; font-weight: bold;${index === 0 ? ' width: 35%;' : ''}">${label}</td><td style="padding: 10px;${index === 0 ? ' color: #d81b60; font-weight: bold;' : ''}">${escapeHtml(value)}</td></tr>`).join('');
  return `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 6px; overflow: hidden;">
        <div style="background: #16215c; color: #ffffff; padding: 20px; border-bottom: 4px solid #d81b60;">
          <h2 style="margin: 0; font-size: 22px; letter-spacing: 1px;">NELLAI NEXUS</h2>
          <p style="margin: 4px 0 0 0; font-size: 13px; color: #f472b6;">New Event Enquiry Received</p>
        </div>
        <div style="padding: 24px;">
          <table style="width: 100%; border-collapse: collapse; margin: 18px 0; font-size: 13px;">${tableRows}</table>
          <div style="text-align: center; margin-top: 20px;">
            <a href="https://wa.me/91${escapeHtml(data.phone)}" style="background: #059669; color: #ffffff; padding: 10px 20px; text-decoration: none; border-radius: 4px; font-size: 13px; font-weight: bold; display: inline-block;">Chat with Customer on WhatsApp</a>
          </div>
        </div>
        <div style="background: #f1f5f9; padding: 14px 24px; font-size: 11px; color: #64748b; border-top: 1px solid #e2e8f0;">
          196, SM Plaza, Tiruchendur Road, Samathanapuram, Palayamkottai - 627002. | Call: +91 96262 72817
        </div>
      </div>
    `;
}

export async function onRequestOptions() {
  return new Response(null, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    }
  });
}

export async function onRequestPost(context) {
  try {
    const data = await context.request.json();
    const refId = data.refId || `NN-${Date.now().toString().slice(-6)}`;
    const emailData = {
      refId,
      name: data.name || 'Customer',
      phone: data.phone || 'N/A',
      service: data.service || 'General Enquiry',
      date: data.date || 'Flexible',
      venue: data.venue || 'Tirunelveli',
      guests: data.guests || 'N/A',
      notes: data.notes || 'None'
    };
    const isWebsiteHelper = data.template === 'website_enquiry_v1';
    const message = {
      sender: { name: 'Nellai Nexus', email: 'nellainexus@gmail.com' },
      to: [{ email: 'nellainexus@gmail.com', name: 'Nellai Nexus' }],
      subject: `New Event Enquiry [${refId}]: ${emailData.service} - ${emailData.name}`,
      htmlContent: isWebsiteHelper ? buildWebsiteEnquiryHtml(emailData) : buildLegacyMailHtml(emailData)
    };
    if (isWebsiteHelper) {
      message.replyTo = { email: 'nellainexus@gmail.com', name: emailData.name };
    }

    const result = await sendBrevoEmail(context.env, message);
    if (!result.configured) {
      return json({ status: 0, error: result.response.message }, result.httpCode);
    }
    return json({ status: 1, refId, brevo: result.response });
  } catch (err) {
    return json({ status: 0, error: err.message }, 500);
  }
}
