/**
 * Print order inquiry configuration.
 *
 * Delivery options (first configured option is used):
 *   1. Custom Cloudflare Pages Function endpoint (e.g. '/api/order')
 *   2. Web3Forms free Access Key (https://web3forms.com/)
 *   3. Formspree endpoint URL (https://formspree.io/f/xxxxxxxx)
 *   4. Fallback: pre-filled mailto: link to `recipientEmail`
 */
export const ORDER_CONFIG = {
  // Flip to true when ready to accept live print orders
  ordersEnabled: false,
  comingSoonLabel: 'Order Print — Coming Soon',

  recipientEmail: 'info@rexbenning.com',

  // Cloudflare Pages Function endpoint (deployed from functions/api/order.js)
  apiEndpoint: '/api/order',

  // Or paste a Web3Forms access key here
  web3formsAccessKey: '',

  // Or paste a Formspree endpoint URL
  formspreeEndpoint: '',

  // Print options shown in the inquiry form
  sizes: [
    '4" × 5"',
    '8.5" × 11"',
    '13" × 19"'
  ],

  papers: [
    'Gloss',
    'Matte'
  ],

  borders: [
    'With border',
    'Borderless'
  ]
}

