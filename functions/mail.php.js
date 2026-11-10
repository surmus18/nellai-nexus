import mailConfig from '../mail_config.json' with { type: 'json' };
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
    const refId = String(data.refId || `NN-${new Date().toISOString().slice(0, 7).replace('-', '')}-${Math.floor(1000 + Math.random() * 9000)}`).trim();
    const values = {
      refId: escapeHtml(refId),
      name: escapeHtml(data.name || 'Guest Customer'),
      phone: escapeHtml(data.phone || 'N/A'),
      service: escapeHtml(data.service || 'General Event Service'),
      date: escapeHtml(data.date || 'Flexible'),
      venue: escapeHtml(data.venue || 'Tirunelveli'),
      guests: escapeHtml(data.guests || 'N/A'),
      notes: escapeHtml(data.notes || 'None')
    };
    const htmlContent = `
    <div style='font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 6px; overflow: hidden;'>
        <div style='background: #16215c; color: #ffffff; padding: 20px; border-bottom: 4px solid #d81b60;'>
            <h2 style='margin: 0; font-size: 22px; letter-spacing: 1px;'>NELLAI NEXUS</h2>
            <p style='margin: 4px 0 0 0; font-size: 13px; color: #f472b6;'>New Event Enquiry Received</p>
        </div>
        <div style='padding: 24px;'>
            <p style='font-size: 14px; color: #334155; margin-top: 0;'>A new customer has submitted an event enquiry on <strong>nellainexus.in</strong>.</p>
            <table style='width: 100%; border-collapse: collapse; margin: 18px 0; font-size: 13px;'>
                <tr style='background: #f8fafc; border-bottom: 1px solid #e2e8f0;'>
                    <td style='padding: 10px; font-weight: bold; color: #475569; width: 35%;'>Reference ID:</td>
                    <td style='padding: 10px; color: #d81b60; font-weight: bold; font-family: monospace;'>${values.refId}</td>
                </tr>
                <tr style='border-bottom: 1px solid #e2e8f0;'>
                    <td style='padding: 10px; font-weight: bold; color: #475569;'>Customer Name:</td>
                    <td style='padding: 10px; color: #0f172a; font-weight: bold;'>${values.name}</td>
                </tr>
                <tr style='background: #f8fafc; border-bottom: 1px solid #e2e8f0;'>
                    <td style='padding: 10px; font-weight: bold; color: #475569;'>Phone Number:</td>
                    <td style='padding: 10px;'><a href='tel:${values.phone}' style='color: #2563eb; font-weight: bold; text-decoration: none;'>${values.phone}</a></td>
                </tr>
                <tr style='border-bottom: 1px solid #e2e8f0;'>
                    <td style='padding: 10px; font-weight: bold; color: #475569;'>Service Required:</td>
                    <td style='padding: 10px; color: #0f172a; font-weight: bold;'>${values.service}</td>
                </tr>
                <tr style='background: #f8fafc; border-bottom: 1px solid #e2e8f0;'>
                    <td style='padding: 10px; font-weight: bold; color: #475569;'>Event Date:</td>
                    <td style='padding: 10px; color: #0f172a;'>${values.date}</td>
                </tr>
                <tr style='border-bottom: 1px solid #e2e8f0;'>
                    <td style='padding: 10px; font-weight: bold; color: #475569;'>Venue / City:</td>
                    <td style='padding: 10px; color: #0f172a;'>${values.venue}</td>
                </tr>
                <tr style='background: #f8fafc; border-bottom: 1px solid #e2e8f0;'>
                    <td style='padding: 10px; font-weight: bold; color: #475569;'>Guest Count:</td>
                    <td style='padding: 10px; color: #0f172a;'>${values.guests}</td>
                </tr>
                <tr>
                    <td style='padding: 10px; font-weight: bold; color: #475569;'>Notes / Message:</td>
                    <td style='padding: 10px; color: #0f172a;'>${values.notes}</td>
                </tr>
            </table>
            <div style='margin-top: 20px; text-align: center;'>
                <a href='https://wa.me/91${values.phone}' style='background: #059669; color: #ffffff; padding: 10px 20px; text-decoration: none; border-radius: 4px; font-size: 13px; font-weight: bold; display: inline-block;'>
                    Chat With Customer on WhatsApp
                </a>
            </div>
        </div>
        <div style='background: #f1f5f9; padding: 14px 24px; font-size: 11px; color: #64748b; border-top: 1px solid #e2e8f0;'>
            <strong>Nellai Nexus Command Hub:</strong> ${escapeHtml(mailConfig.office_address || '196, SM Plaza, Tiruchendur Road, Samathanapuram, Palayamkottai - 627002')} | Hotline: ${escapeHtml(mailConfig.office_phone || '+91 96262 72817')}
        </div>
    </div>
    `;
    const configuredRecipients = mailConfig.admin_notification_emails;
    const adminEmail = mailConfig.admin_notification_email || 'nellainexus@gmail.com';
    const recipients = Array.isArray(configuredRecipients) && configuredRecipients.length
      ? configuredRecipients.map(recipient => ({ email: recipient.email, name: 'Nellai Nexus Admin' }))
      : [{ email: adminEmail, name: 'Nellai Nexus Admin' }];
    const message = {
      sender: {
        name: mailConfig.sender_name || 'Nellai Nexus',
        email: mailConfig.sender_email || 'nellainexus@gmail.com'
      },
      to: recipients,
      subject: `New Event Enquiry [${values.refId}]: ${values.service} - ${values.name}`,
      htmlContent
    };
    const result = await sendBrevoEmail(context.env, message);
    const brevo = { http_code: result.httpCode, response: result.response };
    if (!result.configured) {
      return json({ status: 0, message: result.response.message, ref_id: refId, brevo }, result.httpCode);
    }
    return json({ status: 1, message: 'Enquiry logged successfully', ref_id: refId, brevo });
  } catch (err) {
    return json({ status: 0, error: err.message }, 500);
  }
}
