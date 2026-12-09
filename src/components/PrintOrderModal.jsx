import { useState, useEffect } from 'react'
import { ORDER_CONFIG } from '../config/orderConfig'
import './PrintOrderModal.css'

function buildAddressBlock(form) {
  const streetLines = [form.addressLine1.trim(), form.addressLine2.trim()].filter(Boolean)
  const cityLine = [form.city.trim(), form.provinceState.trim(), form.postalCode.trim()]
    .filter(Boolean)
    .join(', ')
  return [...streetLines, cityLine, form.country.trim()].filter(Boolean).join('\n')
}

function buildInquirySummary({ galleryName, photo, form }) {
  const address = buildAddressBlock(form)
  const lines = [
    `Print Inquiry — ${photo.title || photo.filename}`,
    '',
    `Gallery: ${galleryName || 'Unknown'}`,
    `Photo: ${photo.title || 'Untitled'} (${photo.filename || ''})`,
    `Size: ${form.size}`,
    `Paper: ${form.paper}`,
    `Border: ${form.border}`,
    `Quantity: ${form.quantity}`,
    '',
    `Name: ${form.name}`,
    `Email: ${form.email}`,
    '',
    'Shipping Address:',
    address
  ]

  if (form.notes.trim()) {
    lines.push('', 'Notes:', form.notes.trim())
  }

  return lines.join('\n')
}

function buildMailtoHref({ galleryName, photo, form }) {
  const subject = `Print Inquiry: ${photo.title || photo.filename}${galleryName ? ` (${galleryName})` : ''}`
  const body = buildInquirySummary({ galleryName, photo, form })
  return `mailto:${ORDER_CONFIG.recipientEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

function PrintOrderModal({ photo, galleryName, onClose }) {
  const [form, setForm] = useState({
    size: ORDER_CONFIG.sizes[0] || '4" × 5"',
    paper: ORDER_CONFIG.papers[0] || 'Gloss',
    border: ORDER_CONFIG.borders[0] || 'With border',
    quantity: 1,
    name: '',
    email: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    provinceState: '',
    postalCode: '',
    country: '',
    notes: '',
    botcheck: ''
  })
  const [status, setStatus] = useState('idle') // 'idle' | 'submitting' | 'success' | 'mailto' | 'error'
  const [errorMessage, setErrorMessage] = useState('')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown, true)
    return () => window.removeEventListener('keydown', handleKeyDown, true)
  }, [onClose])

  if (!photo) return null

  const previewSrc = photo.thumbnail || photo.featured || photo.fullsize
  const mailtoHref = buildMailtoHref({ galleryName, photo, form })

  const handleChange = (field) => (e) => {
    const value = field === 'quantity' ? Math.max(1, parseInt(e.target.value, 10) || 1) : e.target.value
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(buildInquirySummary({ galleryName, photo, form }))
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      // Clipboard API unavailable
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    // Honeypot check
    if (form.botcheck) {
      setStatus('success')
      return
    }

    const apiEndpoint = ORDER_CONFIG.apiEndpoint?.trim()
    const web3formsKey = ORDER_CONFIG.web3formsAccessKey?.trim()
    const formspreeUrl = ORDER_CONFIG.formspreeEndpoint?.trim()

    // Fallback to mailto: if no direct form provider is configured yet
    if (!apiEndpoint && !web3formsKey && !formspreeUrl) {
      window.location.href = mailtoHref
      setStatus('mailto')
      return
    }

    setStatus('submitting')
    setErrorMessage('')

    const subject = `Print Inquiry: ${photo.title || photo.filename}${galleryName ? ` (${galleryName})` : ''}`
    const summaryText = buildInquirySummary({ galleryName, photo, form })
    const shippingAddress = buildAddressBlock(form)

    try {
      if (apiEndpoint) {
        const response = await fetch(apiEndpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json'
          },
          body: JSON.stringify({
            subject,
            gallery: galleryName || '',
            photoTitle: photo.title || '',
            photoFilename: photo.filename || '',
            size: form.size,
            paper: form.paper,
            border: form.border,
            quantity: form.quantity,
            name: form.name,
            email: form.email,
            address: {
              line1: form.addressLine1.trim(),
              line2: form.addressLine2.trim(),
              city: form.city.trim(),
              provinceState: form.provinceState.trim(),
              postalCode: form.postalCode.trim(),
              country: form.country.trim()
            },
            shippingAddress,
            notes: form.notes.trim(),
            botcheck: form.botcheck,
            message: summaryText
          })
        })

        const contentType = response.headers.get('content-type') || ''
        if (!contentType.includes('application/json')) {
          throw new Error(
            'Order endpoint is only active on Cloudflare Pages (not plain Vite dev).'
          )
        }

        const data = await response.json()
        if (!response.ok || !data.ok) {
          throw new Error(data.error || 'Could not send inquiry.')
        }
      } else if (web3formsKey) {
        const response = await fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json'
          },
          body: JSON.stringify({
            access_key: web3formsKey,
            subject,
            from_name: form.name,
            replyto: form.email,
            gallery: galleryName || '',
            photo_title: photo.title || '',
            photo_filename: photo.filename || '',
            print_size: form.size,
            paper: form.paper,
            border: form.border,
            quantity: String(form.quantity),
            customer_name: form.name,
            customer_email: form.email,
            shipping_address: shippingAddress,
            notes: form.notes.trim(),
            message: summaryText
          })
        })

        const data = await response.json()
        if (!response.ok || !data.success) {
          throw new Error(data.message || 'Could not send inquiry.')
        }
      } else if (formspreeUrl) {
        const response = await fetch(formspreeUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json'
          },
          body: JSON.stringify({
            _subject: subject,
            email: form.email,
            name: form.name,
            gallery: galleryName || '',
            photo_title: photo.title || '',
            photo_filename: photo.filename || '',
            print_size: form.size,
            paper: form.paper,
            border: form.border,
            quantity: form.quantity,
            shipping_address: shippingAddress,
            notes: form.notes.trim()
          })
        })

        if (!response.ok) {
          throw new Error('Could not send inquiry.')
        }
      }

      setStatus('success')
    } catch (err) {
      setErrorMessage(err?.message || 'Unable to submit right now.')
      setStatus('error')
    }
  }

  return (
    <div
      className="print-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="print-modal-title"
      onClick={onClose}
    >
      <div className="print-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="print-modal-header">
          <div>
            <h2 id="print-modal-title" className="print-modal-heading">Order a Print</h2>
            <p className="print-modal-subtitle">
              Each print is personally produced by Rex. Send your preferences and I’ll reply with pricing and delivery options.
            </p>
          </div>
          <button
            type="button"
            className="print-modal-close"
            onClick={onClose}
            aria-label="Close print order form"
          >
            ✕
          </button>
        </div>

        {/* Selected photo preview */}
        <div className="print-photo-summary">
          {previewSrc && (
            <img
              src={previewSrc}
              alt={photo.title || photo.filename}
              className="print-photo-thumb"
            />
          )}
          <div className="print-photo-info">
            <span className="print-photo-title">{photo.title || photo.filename}</span>
            {galleryName && <span className="print-photo-gallery">{galleryName}</span>}
            {photo.filename && <span className="print-photo-file">{photo.filename}</span>}
          </div>
        </div>

        {status === 'success' ? (
          <div className="print-modal-feedback is-success">
            <h3>Inquiry Sent</h3>
            <p>
              Thank you, {form.name}! Your print request for <strong>{photo.title || photo.filename}</strong> ({form.size}, {form.paper}, {form.border}, qty {form.quantity}) has been sent. I’ll reply to <strong>{form.email}</strong> shortly.
            </p>
            <button type="button" className="print-submit-btn" onClick={onClose}>
              Back to Photo
            </button>
          </div>
        ) : status === 'mailto' ? (
          <div className="print-modal-feedback is-success">
            <h3>Ready to Send via Email</h3>
            <p>
              Your email app should now be open with your print inquiry pre-filled to <strong>{ORDER_CONFIG.recipientEmail}</strong>.
            </p>
            <div className="print-feedback-actions">
              <a href={mailtoHref} className="print-submit-btn">
                Open Email Again
              </a>
              <button type="button" className="print-secondary-btn" onClick={handleCopySummary}>
                {copied ? 'Copied!' : 'Copy Details'}
              </button>
              <button type="button" className="print-secondary-btn" onClick={onClose}>
                Close
              </button>
            </div>
          </div>
        ) : (
          <form className="print-order-form" onSubmit={handleSubmit}>
            {/* Honeypot field to reduce spam */}
            <input
              type="text"
              name="botcheck"
              value={form.botcheck}
              onChange={handleChange('botcheck')}
              className="print-honeypot"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
            />

            <div className="print-form-grid">
              <label className="print-field">
                <span>Size</span>
                <select value={form.size} onChange={handleChange('size')}>
                  {ORDER_CONFIG.sizes.map((size) => (
                    <option key={size} value={size}>{size}</option>
                  ))}
                </select>
              </label>

              <label className="print-field">
                <span>Paper</span>
                <select value={form.paper} onChange={handleChange('paper')}>
                  {ORDER_CONFIG.papers.map((paper) => (
                    <option key={paper} value={paper}>{paper}</option>
                  ))}
                </select>
              </label>

              <label className="print-field">
                <span>Border</span>
                <select value={form.border} onChange={handleChange('border')}>
                  {ORDER_CONFIG.borders.map((option) => (
                    <option key={option} value={option}>{option}</option>
                  ))}
                </select>
              </label>

              <label className="print-field">
                <span>Quantity</span>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={form.quantity}
                  onChange={handleChange('quantity')}
                  required
                />
              </label>
            </div>

            <div className="print-form-grid">
              <label className="print-field">
                <span>Your Name *</span>
                <input
                  type="text"
                  value={form.name}
                  onChange={handleChange('name')}
                  placeholder="Jane Doe"
                  autoComplete="name"
                  required
                />
              </label>

              <label className="print-field">
                <span>Your Email *</span>
                <input
                  type="email"
                  value={form.email}
                  onChange={handleChange('email')}
                  placeholder="jane@example.com"
                  autoComplete="email"
                  required
                />
              </label>
            </div>

            <div className="print-address-section">
              <p className="print-section-label">Shipping Address</p>

              <label className="print-field">
                <span>Street Address *</span>
                <input
                  type="text"
                  value={form.addressLine1}
                  onChange={handleChange('addressLine1')}
                  placeholder="123 Main St"
                  autoComplete="address-line1"
                  required
                />
              </label>

              <label className="print-field">
                <span>Apt / Suite / Unit (optional)</span>
                <input
                  type="text"
                  value={form.addressLine2}
                  onChange={handleChange('addressLine2')}
                  placeholder="Apt 4B"
                  autoComplete="address-line2"
                />
              </label>

              <div className="print-form-grid">
                <label className="print-field">
                  <span>City *</span>
                  <input
                    type="text"
                    value={form.city}
                    onChange={handleChange('city')}
                    placeholder="Ottawa"
                    autoComplete="address-level2"
                    required
                  />
                </label>

                <label className="print-field">
                  <span>Province / State *</span>
                  <input
                    type="text"
                    value={form.provinceState}
                    onChange={handleChange('provinceState')}
                    placeholder="ON"
                    autoComplete="address-level1"
                    required
                  />
                </label>

                <label className="print-field">
                  <span>Postal / ZIP Code *</span>
                  <input
                    type="text"
                    value={form.postalCode}
                    onChange={handleChange('postalCode')}
                    placeholder="K1A 0B1"
                    autoComplete="postal-code"
                    required
                  />
                </label>

                <label className="print-field">
                  <span>Country *</span>
                  <input
                    type="text"
                    value={form.country}
                    onChange={handleChange('country')}
                    placeholder="Canada"
                    autoComplete="country-name"
                    required
                  />
                </label>
              </div>
            </div>

            <label className="print-field">
              <span>Notes (optional)</span>
              <textarea
                rows={2}
                value={form.notes}
                onChange={handleChange('notes')}
                placeholder="Any special requests or delivery instructions..."
              />
            </label>

            {status === 'error' && (
              <div className="print-error-banner">
                <span>{errorMessage}</span>
                <a href={mailtoHref} className="print-error-mailto">
                  Email directly instead →
                </a>
              </div>
            )}

            <div className="print-form-actions">
              <button type="button" className="print-secondary-btn" onClick={onClose}>
                Cancel
              </button>
              <button
                type="submit"
                className="print-submit-btn"
                disabled={status === 'submitting'}
              >
                {status === 'submitting' ? 'Sending...' : 'Send Print Inquiry'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}

export default PrintOrderModal

