/**
 * Cloudflare Pages Function: POST /api/order
 *
 * Receives print inquiry submissions from PrintOrderModal and sends an email
 * via the Resend HTTP API (zero npm dependencies required).
 *
 * Required Cloudflare Pages Environment Variable (Production & Preview):
 *   RESEND_API_KEY    - API key from https://resend.com (mark as Encrypted/Secret)
 *
 * Optional Cloudflare Pages Environment Variables:
 *   ORDER_TO_EMAIL    - Recipient email (defaults to info@rexbenning.com)
 *   ORDER_FROM_EMAIL  - Verified sender in Resend (defaults to Rex Benning Photography <orders@rexbenning.com>)
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  })
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function cleanText(value, maxLength = 500) {
  return String(value ?? '').trim().slice(0, maxLength)
}

export async function onRequestPost(context) {
  const { request, env } = context

  let body
  try {
    body = await request.json()
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid request payload.' }, 400)
  }

  // Silently accept honeypot bot submissions without sending email
  if (cleanText(body?.botcheck, 100)) {
    return jsonResponse({ ok: true })
  }

  const name = cleanText(body?.name, 120)
  const email = cleanText(body?.email, 200)
  const gallery = cleanText(body?.gallery, 200)
  const photoTitle = cleanText(body?.photoTitle, 200)
  const photoFilename = cleanText(body?.photoFilename, 260)
  const size = cleanText(body?.size, 80)
  const paper = cleanText(body?.paper, 80)
  const border = cleanText(body?.border, 80)
  const quantity = Math.min(50, Math.max(1, parseInt(body?.quantity, 10) || 1))
  const notes = cleanText(body?.notes, 2000)

  const address = body?.address || {}
  const line1 = cleanText(address.line1, 200)
  const line2 = cleanText(address.line2, 200)
  const city = cleanText(address.city, 120)
  const provinceState = cleanText(address.provinceState, 120)
  const postalCode = cleanText(address.postalCode, 40)
  const country = cleanText(address.country, 120)

  if (!name || !email || !EMAIL_PATTERN.test(email)) {
    return jsonResponse({ ok: false, error: 'Please enter a valid name and email address.' }, 400)
  }

  if (!photoTitle && !photoFilename) {
    return jsonResponse({ ok: false, error: 'Missing photo selection.' }, 400)
  }

  if (!line1 || !city || !provinceState || !postalCode || !country) {
    return jsonResponse({ ok: false, error: 'Please fill in your complete shipping address.' }, 400)
  }

  const resendApiKey = env?.RESEND_API_KEY
  if (!resendApiKey) {
    return jsonResponse(
      { ok: false, error: 'Order email service is not configured yet.' },
      503
    )
  }

  const toEmail = env?.ORDER_TO_EMAIL || 'info@rexbenning.com'
  const fromEmail = env?.ORDER_FROM_EMAIL || 'Rex Benning Photography <orders@rexbenning.com>'
  const photoLabel = photoTitle || photoFilename
  const subject = `Print Inquiry: ${photoLabel}${gallery ? ` (${gallery})` : ''}`

  const addressLines = [
    line1,
    line2,
    [city, provinceState, postalCode].filter(Boolean).join(', '),
    country
  ].filter(Boolean)

  const textLines = [
    `New Print Inquiry — ${photoLabel}`,
    '',
    `Gallery: ${gallery || 'Unknown'}`,
    `Photo: ${photoTitle || 'Untitled'}${photoFilename ? ` (${photoFilename})` : ''}`,
    `Size: ${size}`,
    `Paper: ${paper}`,
    `Border: ${border}`,
    `Quantity: ${quantity}`,
    '',
    `Customer: ${name}`,
    `Email: ${email}`,
    '',
    'Shipping Address:',
    ...addressLines
  ]

  if (notes) {
    textLines.push('', 'Notes:', notes)
  }

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; color: #1f1f22; max-width: 600px; line-height: 1.5;">
      <h2 style="margin: 0 0 16px; color: #111;">New Print Inquiry</h2>
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
        <tr><td style="padding: 6px 12px 6px 0; color: #666; width: 140px;"><strong>Gallery</strong></td><td style="padding: 6px 0;">${escapeHtml(gallery || 'Unknown')}</td></tr>
        <tr><td style="padding: 6px 12px 6px 0; color: #666;"><strong>Photo</strong></td><td style="padding: 6px 0;">${escapeHtml(photoTitle || 'Untitled')}${photoFilename ? ` <span style="color:#666;">(${escapeHtml(photoFilename)})</span>` : ''}</td></tr>
        <tr><td style="padding: 6px 12px 6px 0; color: #666;"><strong>Size</strong></td><td style="padding: 6px 0;">${escapeHtml(size)}</td></tr>
        <tr><td style="padding: 6px 12px 6px 0; color: #666;"><strong>Paper</strong></td><td style="padding: 6px 0;">${escapeHtml(paper)}</td></tr>
        <tr><td style="padding: 6px 12px 6px 0; color: #666;"><strong>Border</strong></td><td style="padding: 6px 0;">${escapeHtml(border)}</td></tr>
        <tr><td style="padding: 6px 12px 6px 0; color: #666;"><strong>Quantity</strong></td><td style="padding: 6px 0;">${escapeHtml(quantity)}</td></tr>
      </table>

      <h3 style="margin: 0 0 8px; font-size: 15px; color: #111;">Customer &amp; Shipping</h3>
      <p style="margin: 0 0 12px;">
        <strong>${escapeHtml(name)}</strong><br />
        <a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a>
      </p>
      <p style="margin: 0 0 16px;">
        ${addressLines.map((line) => escapeHtml(line)).join('<br />')}
      </p>
      ${notes ? `<h3 style="margin: 0 0 6px; font-size: 15px; color: #111;">Notes</h3><p style="margin: 0; white-space: pre-line;">${escapeHtml(notes)}</p>` : ''}
    </div>
  `.trim()

  try {
    const resendResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [toEmail],
        reply_to: email,
        subject,
        text: textLines.join('\n'),
        html
      })
    })

    if (!resendResponse.ok) {
      const errBody = await resendResponse.text()
      console.error('Resend API error:', resendResponse.status, errBody)
      return jsonResponse(
        { ok: false, error: 'Failed to send inquiry email. Please try again or email directly.' },
        502
      )
    }

    return jsonResponse({ ok: true })
  } catch (error) {
    console.error('Order email request failed:', error)
    return jsonResponse(
      { ok: false, error: 'Unable to reach email service. Please try again or email directly.' },
      502
    )
  }
}
