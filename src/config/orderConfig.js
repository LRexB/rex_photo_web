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
  // Global switch: when true, galleries tagged with #forsale in description.txt show an active Order Print button.
  // Galleries without #forsale never show the Order Print button.
  ordersEnabled: true,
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

/**
 * Returns true if a gallery has the `#forsale` hashtag in its description.txt.
 */
export function isGalleryForSale(gallery) {
  return Array.isArray(gallery?.tags) && gallery.tags.includes('forsale')
}

