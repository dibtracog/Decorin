/** @jsxImportSource preact */
/**
 * DecorIn — UPI QR on the Thank you page (checkout UI extension, API 2026-10, Preact).
 *
 * Shown only when the customer chose a manual payment method (your "UPI (Scan & Pay)").
 * The order already exists in Shopify as "Payment pending". The customer presses
 * "Pay with UPI", the QR appears, and the UPI note carries the order's confirmation
 * number so you can match the payment in your UPI app to the order in Shopify admin.
 *
 * UPI note formula:  <prefix> <confirmation number> Rs<amount>
 *            e.g.    DecorIn X7K2P9QAB Rs499.00
 */
import '@shopify/ui-extensions/preact';
import { render } from 'preact';
import { useState } from 'preact/hooks';

const DEFAULT_PAYEE = 'DecorIn';
// Same public number as the store's WhatsApp chat button; override it in the block settings.
const DEFAULT_WHATSAPP = '+91 91492 96348';

export default async () => {
  render(<UpiPayment />, document.body);
};

export function buildWhatsAppLink(number, message) {
  const digits = String(number || '').replace(/\D/g, '');
  return digits ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}` : '';
}

// UPI apps expect %20 for spaces (not "+"). Optional tr (ref) & mc (4-digit MCC) improve NPCI intent compatibility.
export function buildUpiQuery({ upiId, payee, amount, note, reference, merchantCode }) {
  const parts = [
    `pa=${upiId}`,
    `pn=${encodeURIComponent(payee)}`,
    `am=${amount}`,
    'cu=INR',
    `tn=${encodeURIComponent(note)}`,
  ];
  const cleanRef = String(reference || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 35);
  if (cleanRef) parts.push(`tr=${encodeURIComponent(cleanRef)}`);
  const cleanMc = String(merchantCode || '').replace(/\D/g, '').slice(0, 4);
  if (cleanMc.length === 4) parts.push(`mc=${cleanMc}`);
  return parts.join('&');
}

export function buildUpiLink(params, scheme = 'upi://pay') {
  return `${scheme}?${buildUpiQuery(params)}`;
}

// Shopify Checkout UI Extensions sanitize non-https URL schemes (upi://, tez://, phonepe://, paytmmp://).
// Route buttons through the store's own https:// launcher (/cart?view=upi), which immediately fires the UPI intent.
export function buildLauncherLink(storefrontUrl, appKey, { upiId, payee, amount, note, reference, merchantCode }) {
  const base = (typeof storefrontUrl === 'string' && storefrontUrl.startsWith('https://')
    ? storefrontUrl
    : 'https://decorinofficial.myshopify.com').replace(/\/+$/, '');
  const parts = [
    'view=upi',
    `app=${encodeURIComponent(appKey)}`,
    `pa=${encodeURIComponent(upiId)}`,
    `pn=${encodeURIComponent(payee)}`,
    `am=${encodeURIComponent(amount)}`,
    `tn=${encodeURIComponent(note)}`,
  ];
  const cleanRef = String(reference || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 35);
  if (cleanRef) parts.push(`tr=${encodeURIComponent(cleanRef)}`);
  const cleanMc = String(merchantCode || '').replace(/\D/g, '').slice(0, 4);
  if (cleanMc.length === 4) parts.push(`mc=${cleanMc}`);
  return `${base}/cart?${parts.join('&')}`;
}

const UPI_APPS = [
  { key: 'gpay', scheme: 'tez://upi/pay' },
  { key: 'phonepe', scheme: 'phonepe://pay' },
  { key: 'paytm', scheme: 'paytmmp://pay' },
  { key: 'other_app', scheme: 'upi://pay' },
];

function UpiPayment() {
  const [showQr, setShowQr] = useState(false);

  const selectedPayments = shopify.selectedPaymentOptions.value || [];
  const total = shopify.cost.totalAmount.value;
  const confirmation = shopify.orderConfirmation.value;
  const settings = shopify.settings.value || {};
  const t = (key, options = undefined) => shopify.i18n.translate(key, options);

  // Only for orders paid with a manual payment method, in rupees
  const isManual = selectedPayments.some((option) => option.type === 'manualPayment');
  if (!isManual || !total || total.currencyCode !== 'INR') return null;

  // The UPI ID is set in Shopify admin (Checkout editor > Thank you > this block), not in code.
  const upiId = String(settings.upi_id || '').trim();
  if (!upiId) return null;
  const payee = String(settings.payee_name || DEFAULT_PAYEE).trim();
  const prefix = String(settings.note_prefix || DEFAULT_PAYEE).trim();

  const amount = Number(total.amount).toFixed(2);
  const reference =
    (confirmation && confirmation.number) ||
    (confirmation && confirmation.order && confirmation.order.id.split('/').pop()) ||
    '';
  const note = `${prefix} ${reference} Rs${amount}`.trim();
  const merchantCode = String(settings.merchant_code || '').trim();
  const upiParams = { upiId, payee, amount, note, reference, merchantCode };
  const upiLink = buildUpiLink(upiParams);
  const rawOrigin = shopify.shop && (
    typeof shopify.shop.storefrontUrl === 'string'
      ? shopify.shop.storefrontUrl
      : shopify.shop.storefrontUrl && shopify.shop.storefrontUrl.value
  );
  const storefrontUrl = rawOrigin && rawOrigin.startsWith('https://')
    ? rawOrigin
    : 'https://decorinofficial.myshopify.com';
  const amountLabel = shopify.i18n.formatCurrency(Number(total.amount), { currency: 'INR' });
  const waNumber = settings.whatsapp_number === undefined || settings.whatsapp_number === null
    ? DEFAULT_WHATSAPP
    : String(settings.whatsapp_number).trim();
  const proofLink = buildWhatsAppLink(waNumber, t('proof_message', { reference: reference || '-', amount: `Rs ${amount}`, note }));

  return (
    <s-section heading={t('title')}>
      <s-stack gap="base">
        <s-paragraph color="subdued">{t('intro', { amount: amountLabel })}</s-paragraph>

        {!showQr ? (
          <s-stack gap="base">
            <s-button variant="primary" inlineSize="fill" onClick={() => setShowQr(true)}>
              {t('pay_button', { amount: amountLabel })}
            </s-button>
            {proofLink ? <PaymentProof link={proofLink} t={t} /> : null}
          </s-stack>
        ) : (
          <s-stack gap="base">
            <s-stack alignItems="center">
              <s-box maxInlineSize="260px" inlineSize="100%">
                <s-qr-code content={upiLink} size="fill" border="base" accessibilityLabel={t('qr_label', { amount: amountLabel })} />
              </s-box>
            </s-stack>
            <s-text type="strong">{t('scan')}</s-text>

            <s-stack gap="small-200">
              <s-text color="subdued">{t('pay_on_phone')}</s-text>
              <s-stack direction="inline" gap="small-200">
                {UPI_APPS.map((app) => (
                  <s-button
                    key={app.key}
                    variant={app.key === 'other_app' ? 'secondary' : 'primary'}
                    href={buildLauncherLink(storefrontUrl, app.key, upiParams)}
                    target="_blank"
                  >
                    {t(app.key)}
                  </s-button>
                ))}
              </s-stack>
            </s-stack>

            <s-divider />
            <s-stack direction="inline" gap="base" justifyContent="space-between">
              <s-text color="subdued">{t('upi_id')}</s-text>
              <s-text type="strong">{upiId}</s-text>
            </s-stack>
            <s-stack direction="inline" gap="base" justifyContent="space-between">
              <s-text color="subdued">{t('reference')}</s-text>
              <s-text type="strong">{note}</s-text>
            </s-stack>

            <s-banner tone="info" heading={t('processing_title')}>
              <s-paragraph>{t('processing_body')}</s-paragraph>
            </s-banner>
            {proofLink ? <PaymentProof link={proofLink} t={t} /> : null}
            <s-button variant="secondary" onClick={() => setShowQr(false)}>{t('hide')}</s-button>
          </s-stack>
        )}
      </s-stack>
    </s-section>
  );
}

/** "Paid? Send proof on WhatsApp": opens a chat pre-filled with the order reference and amount. */
function PaymentProof({ link, t }) {
  return (
    <s-box border="base" borderRadius="base" padding="base">
      <s-stack gap="small-200">
        <s-text type="strong">{t('proof_title')}</s-text>
        <s-paragraph color="subdued">{t('proof_body')}</s-paragraph>
        <s-button variant="secondary" inlineSize="fill" href={link} target="_blank">{t('proof_button')}</s-button>
      </s-stack>
    </s-box>
  );
}
