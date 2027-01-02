// Tiger Striped Store card payments. Stripe and PayPal turn on only when their
// keys are present in the server settings. Until then the status says not
// configured and the store keeps pay-on-delivery. No card numbers touch this app:
// the buyer is redirected to the provider's own secure checkout page.

const money = (value) => Math.round(Number(value) * 100) / 100;

export function createStorePayments(env = {}) {
  const stripeKey = String(env.STRIPE_SECRET_KEY || '').trim();
  const webhookSecret = String(env.STRIPE_WEBHOOK_SECRET || '').trim();
  const paypalId = String(env.PAYPAL_CLIENT_ID || '').trim();
  const paypalSecret = String(env.PAYPAL_CLIENT_SECRET || '').trim();
  const paypalBase = String(env.PAYPAL_ENV || '').trim().toLowerCase() === 'live'
    ? 'https://api-m.paypal.com'
    : 'https://api-m.sandbox.paypal.com';
  const stripeBase = String(env.STRIPE_API_BASE || 'https://api.stripe.com').trim().replace(/\/+$/, '');
  const AD_TIER_MONTHLY = 2500;
  const AD_TIER_GST = 125;
  const AD_TIER_TOTAL = 2625;
  const AD_TIER_CENTS = 262500;
  const AD_TIER_DAYS = 365;
  const MARKET_BID_CENTS = 525;
  const BUYBACK_FEE_CENTS = 10500;

  const status = () => ({
    ok: true,
    stripe: { configured: Boolean(stripeKey), label: 'Stripe card' },
    paypal: { configured: Boolean(paypalId && paypalSecret), label: 'PayPal' },
    delivery: { configured: true, label: 'Pay on delivery (e-transfer or cash)' },
  });

  const startStripe = async ({ amount, orderIds, description, email, origin }) => {
    if (!stripeKey) return { ok: false, error: 'Stripe is not set up yet.' };
    const cents = Math.round(Number(amount) * 100);
    if (!Number.isFinite(cents) || cents <= 0) return { ok: false, error: 'The amount is not valid.' };
    const form = new URLSearchParams();
    form.set('mode', 'payment');
    form.set('success_url', `${origin}/#/tiger-store?storepaid=stripe`);
    form.set('cancel_url', `${origin}/#/tiger-store?storecancel=stripe`);
    form.set('client_reference_id', String((orderIds && orderIds[0]) || ''));
    if (email) form.set('customer_email', String(email));
    if (description) form.set('line_items[0][price_data][product_data][name]', String(description).slice(0, 200));
    form.set('line_items[0][price_data][currency]', 'cad');
    form.set('line_items[0][price_data][unit_amount]', String(cents));
    form.set('line_items[0][quantity]', '1');
    try {
      const res = await fetch(`${stripeBase}/v1/checkout/sessions`, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${stripeKey}`,
          'content-type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) return { ok: false, error: data?.error?.message || `Stripe replied ${res.status}.` };
      return { ok: true, url: data.url, id: data.id || '' };
    } catch (err) {
      return { ok: false, error: String(err?.message || err) };
    }
  };

  const adTierStatus = () => ({
    ok: true,
    stripe: { configured: Boolean(stripeKey), label: 'Stripe tier check' },
    webhook: { configured: Boolean(webhookSecret) },
    monthly: AD_TIER_MONTHLY,
    gst: AD_TIER_GST,
    total: AD_TIER_TOTAL,
    currency: 'cad',
    periodDays: AD_TIER_DAYS,
    pagesLimit: 5,
  });

  /* The advertising tier is a fixed server price. The browser never sends the
     amount. Stripe receives the account and login in metadata, so the return
     check can prove the payment belongs to the signed-in advertiser. */
  const startAdTier = async ({ contractorId, email, businessName, advertiserKind, origin }) => {
    if (!stripeKey) return { ok: false, error: 'Stripe is not set up yet.' };
    const id = String(contractorId || '').trim();
    if (!id) return { ok: false, error: 'The advertising account is missing.' };
    const base = String(origin || '').replace(/\/+$/, '');
    if (!/^https?:\/\//i.test(base)) return { ok: false, error: 'The return address is not valid.' };
    const isCustomer = advertiserKind === 'customer';
    const name = (String(businessName || '').trim() || 'Business').slice(0, 80);
    const form = new URLSearchParams();
    form.set('mode', 'payment');
    form.set('success_url', `${base}/#/advertising?adtier=paid&session_id={CHECKOUT_SESSION_ID}`);
    form.set('cancel_url', `${base}/#/advertising?adtier=cancel`);
    form.set('client_reference_id', id);
    if (email) form.set('customer_email', String(email).slice(0, 160));
    form.set('line_items[0][price_data][product_data][name]', `Tiger Striped ${isCustomer ? 'business' : 'Main Partner'} advertising — ${name} · 365 days`.slice(0, 200));
    form.set('line_items[0][price_data][currency]', 'cad');
    form.set('line_items[0][price_data][unit_amount]', String(AD_TIER_CENTS));
    form.set('line_items[0][quantity]', '1');
    form.set('metadata[kind]', 'ad_tier');
    form.set('metadata[contractorId]', id.slice(0, 80));
    form.set('metadata[advertiserKind]', isCustomer ? 'customer' : 'partner');
    form.set('metadata[businessName]', name);
    form.set('metadata[advertiserEmail]', String(email || '').toLowerCase().slice(0, 160));
    try {
      const res = await fetch(`${stripeBase}/v1/checkout/sessions`, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${stripeKey}`,
          'content-type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) return { ok: false, error: data?.error?.message || `Stripe replied ${res.status}.` };
      return { ok: true, url: data.url, id: data.id || '' };
    } catch (err) {
      return { ok: false, error: String(err?.message || err) };
    }
  };

  /* One Stripe Checkout Session, checked against the fixed advertising price.
     Both the return check and the webhook use this same rule. */
  const adTierSession = (data) => {
    const raw = data && typeof data === 'object' ? data : {};
    if (String(raw.payment_status || '') !== 'paid') return { ok: false, error: 'Stripe has not marked this payment as paid.' };
    if (String(raw.status || '') !== 'complete') return { ok: false, error: 'Stripe has not completed this checkout.' };
    const meta = raw.metadata && typeof raw.metadata === 'object' ? raw.metadata : {};
    if (String(meta.kind || '') !== 'ad_tier') return { ok: false, error: 'That Stripe payment is not for an advertising tier.' };
    if (Number(raw.amount_total) !== AD_TIER_CENTS || String(raw.currency || '').toLowerCase() !== 'cad') {
      return { ok: false, error: 'The Stripe payment amount does not match the advertising tier.' };
    }
    const id = String(raw.id || '').trim();
    if (!/^[A-Za-z0-9_]{6,200}$/.test(id)) return { ok: false, error: 'The Stripe payment reference is not valid.' };
    return {
      ok: true,
      session: {
        id,
        paymentIntent: String(raw.payment_intent || ''),
        paidAt: raw.created ? new Date(Number(raw.created) * 1000).toISOString() : new Date().toISOString(),
        amountTotal: Number(raw.amount_total) || AD_TIER_CENTS,
        currency: 'cad',
        contractorId: String(meta.contractorId || ''),
        advertiserKind: meta.advertiserKind === 'customer' ? 'customer' : 'partner',
        businessName: String(meta.businessName || '').slice(0, 80),
        advertiserEmail: String(meta.advertiserEmail || '').toLowerCase(),
      },
    };
  };

  const verifyAdTier = async ({ sessionId }) => {
    if (!stripeKey) return { ok: false, error: 'Stripe is not set up yet.' };
    const id = String(sessionId || '').trim();
    if (!/^[A-Za-z0-9_]{6,200}$/.test(id)) return { ok: false, error: 'The Stripe payment reference is not valid.' };
    try {
      const res = await fetch(`${stripeBase}/v1/checkout/sessions/${encodeURIComponent(id)}`, {
        headers: { authorization: `Bearer ${stripeKey}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, error: data?.error?.message || `Stripe replied ${res.status}.` };
      return adTierSession({ ...data, id: data.id || id });
    } catch (err) {
      return { ok: false, error: String(err?.message || err) };
    }
  };

  /* Stripe signs each webhook with HMAC-SHA256 over the exact request body and
     a timestamp. A missing, old or wrong signature is refused before any tier
     is turned on. */
  const verifyWebhookSignature = async ({ payload, header, tolerance = 300 }) => {
    if (!webhookSecret) return { ok: false, error: 'Stripe webhook is not set up yet.' };
    const raw = String(header || '');
    const parts = raw.split(',').map((part) => part.trim()).filter(Boolean);
    let timestamp = '';
    const signatures = [];
    for (const part of parts) {
      const at = part.indexOf('=');
      if (at < 1) continue;
      const key = part.slice(0, at);
      const value = part.slice(at + 1);
      if (key === 't') timestamp = value;
      if (key === 'v1' && value) signatures.push(value);
    }
    const seconds = Number(timestamp);
    if (!timestamp || !Number.isFinite(seconds) || !signatures.length) return { ok: false, error: 'The Stripe signature is missing.' };
    if (Math.abs(Date.now() / 1000 - seconds) > Number(tolerance || 300)) return { ok: false, error: 'The Stripe signature is too old.' };
    try {
      const encoder = new TextEncoder();
      const key = await crypto.subtle.importKey('raw', encoder.encode(webhookSecret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
      const signed = encoder.encode(`${timestamp}.${String(payload || '')}`);
      for (const hex of signatures) {
        if (!/^[0-9a-f]{64}$/i.test(hex)) continue;
        const bytes = new Uint8Array(hex.match(/.{2}/g).map((pair) => parseInt(pair, 16)));
        if (await crypto.subtle.verify('HMAC', key, bytes, signed)) return { ok: true };
      }
      return { ok: false, error: 'The Stripe signature is not valid.' };
    } catch (err) {
      return { ok: false, error: String(err?.message || err) };
    }
  };

  const startPayPal = async ({ amount, orderIds, description, email, origin }) => {
    if (!paypalId || !paypalSecret) return { ok: false, error: 'PayPal is not set up yet.' };
    const total = money(amount);
    if (!Number.isFinite(total) || total <= 0) return { ok: false, error: 'The amount is not valid.' };
    try {
      const tokenRes = await fetch(`${paypalBase}/v1/oauth2/token`, {
        method: 'POST',
        headers: {
          authorization: `Basic ${btoa(`${paypalId}:${paypalSecret}`)}`,
          'content-type': 'application/x-www-form-urlencoded',
        },
        body: 'grant_type=client_credentials',
      });
      const tokenData = await tokenRes.json().catch(() => ({}));
      if (!tokenRes.ok || !tokenData.access_token) return { ok: false, error: tokenData?.error_description || 'PayPal sign-in failed.' };
      const res = await fetch(`${paypalBase}/v2/checkout/orders`, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${tokenData.access_token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          intent: 'CAPTURE',
          purchase_units: [{
            reference_id: String((orderIds && orderIds[0]) || ''),
            description: String(description || 'Tiger Striped Store order').slice(0, 120),
            amount: { currency_code: 'CAD', value: total.toFixed(2) },
          }],
          application_context: {
            brand_name: 'Tiger Striped Store',
            user_action: 'PAY_NOW',
            return_url: `${origin}/#/tiger-store?storepaid=paypal`,
            cancel_url: `${origin}/#/tiger-store?storecancel=paypal`,
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, error: data?.message || data?.details?.[0]?.description || `PayPal replied ${res.status}.` };
      const links = Array.isArray(data.links) ? data.links : [];
      const approve = links.find((l) => l && l.rel === 'approve') || links.find((l) => l && /^https:\/\//.test(String(l.href || '')));
      if (!approve || !approve.href) return { ok: false, error: 'PayPal did not send a payment link.' };
      return { ok: true, url: approve.href, id: data.id || '' };
    } catch (err) {
      return { ok: false, error: String(err?.message || err) };
    }
  };

  const start = async ({ provider, amount, orderIds = [], description = '', email = '', origin = '' }) => {
    const originBase = String(origin || '').replace(/\/$/, '');
    if (provider === 'stripe') return startStripe({ amount, orderIds, description, email, origin: originBase });
    if (provider === 'paypal') return startPayPal({ amount, orderIds, description, email, origin: originBase });
    return { ok: false, error: 'Pick Stripe or PayPal.' };
  };

  /* Check a Stripe PaymentIntent before a public pay link records money. The amount
     and currency are read from Stripe, never from the browser. */
  const verifyPaymentIntent = async ({ id, minCents = 0 }) => {
    if (!stripeKey) return { ok: false, error: 'Stripe is not set up yet.' };
    const ref = String(id || '').trim();
    if (!/^pi_[A-Za-z0-9]+$/.test(ref)) return { ok: false, error: 'That payment reference is not valid.' };
    try {
      const res = await fetch(`${stripeBase}/v1/payment_intents/${encodeURIComponent(ref)}`, {
        headers: { authorization: `Bearer ${stripeKey}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, error: data?.error?.message || `Stripe replied ${res.status}.` };
      if (String(data.status || '') !== 'succeeded') return { ok: false, error: 'Stripe has not marked this payment as paid.' };
      if (String(data.currency || '').toLowerCase() !== 'cad') return { ok: false, error: 'That payment is not in Canadian dollars.' };
      const paid = Number(data.amount_received != null ? data.amount_received : data.amount) || 0;
      if (paid < Math.max(0, Number(minCents) || 0)) return { ok: false, error: 'That payment is less than the amount due on this bill.' };
      return { ok: true, amount: paid, id: ref };
    } catch (err) {
      return { ok: false, error: String(err?.message || err) };
    }
  };

  /* Pay a partner for an accepted Material Buy Back drop-off. Stripe Connect
     sends the money from Tiger Striped to the partner's connected account, with
     an idempotency key so a retry after a network fault cannot pay twice. */
  const buybackPayout = async ({ amount, requestId, partnerId = '', stripeAccountId = '', email = '', description = '' }) => {
    if (!stripeKey) return { ok: false, error: 'Stripe is not set up yet.' };
    const cents = Math.round(Number(amount) * 100);
    if (!Number.isFinite(cents) || cents <= 0) return { ok: false, error: 'The payout amount is not valid.' };
    const destination = String(stripeAccountId || '').trim();
    if (!destination) return { ok: false, error: 'The partner has no Stripe payout account on file.' };
    const ref = String(requestId || '').trim();
    if (!ref) return { ok: false, error: 'The buy-back request number is missing.' };
    const form = new URLSearchParams();
    form.set('amount', String(cents));
    form.set('currency', 'cad');
    form.set('destination', destination);
    form.set('transfer_group', `buyback_${ref}`);
    if (description) form.set('metadata[description]', String(description).slice(0, 200));
    form.set('metadata[kind]', 'material_buyback');
    form.set('metadata[requestId]', ref);
    if (partnerId) form.set('metadata[partnerId]', String(partnerId).slice(0, 80));
    if (email) form.set('metadata[partnerEmail]', String(email).toLowerCase().slice(0, 160));
    try {
      const res = await fetch(`${stripeBase}/v1/transfers`, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${stripeKey}`,
          'content-type': 'application/x-www-form-urlencoded',
          'idempotency-key': `buyback-${ref}`,
        },
        body: form.toString(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.id) return { ok: false, error: data?.error?.message || `Stripe replied ${res.status}.` };
      return { ok: true, id: String(data.id || ''), amount: cents / 100, destination };
    } catch (err) {
      return { ok: false, error: String(err?.message || err) };
    }
  };

  /* Tiger Market money bid fee: a fixed server price of $5.25 CAD ($5.00 +
     5% GST). Stripe receives the listing and the bidder's login in metadata,
     so the return check can prove the payment belongs to the signed-in bidder. */
  const startMarketBid = async ({ listingId, listingTitle, email, origin }) => {
    if (!stripeKey) return { ok: false, error: 'Stripe is not set up yet.' };
    const id = String(listingId || '').trim();
    if (!/^[A-Za-z0-9_-]{2,80}$/.test(id)) return { ok: false, error: 'The market listing is missing.' };
    const base = String(origin || '').replace(/\/+$/, '');
    if (!/^https?:\/\//i.test(base)) return { ok: false, error: 'The return address is not valid.' };
    const title = (String(listingTitle || '').trim() || 'Tiger Market item').slice(0, 80);
    const form = new URLSearchParams();
    form.set('mode', 'payment');
    form.set('success_url', `${base}/#/market?marketpaid=stripe&session_id={CHECKOUT_SESSION_ID}`);
    form.set('cancel_url', `${base}/#/market?marketcancel=stripe`);
    form.set('client_reference_id', id);
    if (email) form.set('customer_email', String(email).slice(0, 160));
    form.set('line_items[0][price_data][product_data][name]', `Tiger Market money bid fee — ${title}`.slice(0, 200));
    form.set('line_items[0][price_data][currency]', 'cad');
    form.set('line_items[0][price_data][unit_amount]', String(MARKET_BID_CENTS));
    form.set('line_items[0][quantity]', '1');
    form.set('metadata[kind]', 'market_bid');
    form.set('metadata[listingId]', id.slice(0, 80));
    form.set('metadata[bidderEmail]', String(email || '').toLowerCase().slice(0, 160));
    try {
      const res = await fetch(`${stripeBase}/v1/checkout/sessions`, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${stripeKey}`,
          'content-type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) return { ok: false, error: data?.error?.message || `Stripe replied ${res.status}.` };
      return { ok: true, url: data.url, id: data.id || '' };
    } catch (err) {
      return { ok: false, error: String(err?.message || err) };
    }
  };

  const marketBidSession = (data) => {
    const raw = data && typeof data === 'object' ? data : {};
    if (String(raw.payment_status || '') !== 'paid') return { ok: false, error: 'Stripe has not marked this payment as paid.' };
    if (String(raw.status || '') !== 'complete') return { ok: false, error: 'Stripe has not completed this checkout.' };
    const meta = raw.metadata && typeof raw.metadata === 'object' ? raw.metadata : {};
    if (String(meta.kind || '') !== 'market_bid') return { ok: false, error: 'That Stripe payment is not for a Tiger Market bid fee.' };
    if (Number(raw.amount_total) !== MARKET_BID_CENTS || String(raw.currency || '').toLowerCase() !== 'cad') {
      return { ok: false, error: 'The Stripe payment amount does not match the money bid fee.' };
    }
    const id = String(raw.id || '').trim();
    if (!/^cs_[A-Za-z0-9_]{6,200}$/.test(id)) return { ok: false, error: 'The Stripe payment reference is not valid.' };
    const listingId = String(meta.listingId || '').trim();
    const bidderEmail = String(meta.bidderEmail || '').toLowerCase();
    if (!/^[A-Za-z0-9_-]{2,80}$/.test(listingId) || !bidderEmail) return { ok: false, error: 'The Stripe payment is missing the listing or bidder.' };
    return {
      ok: true,
      session: {
        id,
        paymentIntent: String(raw.payment_intent || ''),
        paidAt: raw.created ? new Date(Number(raw.created) * 1000).toISOString() : new Date().toISOString(),
        amountTotal: Number(raw.amount_total) || MARKET_BID_CENTS,
        currency: 'cad',
        listingId,
        bidderEmail,
      },
    };
  };

  const verifyMarketBid = async ({ sessionId }) => {
    if (!stripeKey) return { ok: false, error: 'Stripe is not set up yet.' };
    const id = String(sessionId || '').trim();
    if (!/^cs_[A-Za-z0-9_]{6,200}$/.test(id)) return { ok: false, error: 'The Stripe payment reference is not valid.' };
    try {
      const res = await fetch(`${stripeBase}/v1/checkout/sessions/${encodeURIComponent(id)}`, {
        headers: { authorization: `Bearer ${stripeKey}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, error: data?.error?.message || `Stripe replied ${res.status}.` };
      return marketBidSession({ ...data, id: data.id || id });
    } catch (err) {
      return { ok: false, error: String(err?.message || err) };
    }
  };

  /* Material Buy Back delivery fee: the partner pays Tiger Striped the flat
     $100 + $5 GST = $105 only after Tiger Striped accepts the material. */
  const startBuybackFee = async ({ requestId, email, origin }) => {
    if (!stripeKey) return { ok: false, error: 'Stripe is not set up yet.' };
    const id = String(requestId || '').trim();
    if (!/^MBB-[0-9]{4,}$/.test(id)) return { ok: false, error: 'The buy-back request number is missing.' };
    const base = String(origin || '').replace(/\/+$/, '');
    if (!/^https?:\/\//i.test(base)) return { ok: false, error: 'The return address is not valid.' };
    const form = new URLSearchParams();
    form.set('mode', 'payment');
    form.set('success_url', `${base}/#/material-buyback?mbbfee=paid&request=${encodeURIComponent(id)}&session_id={CHECKOUT_SESSION_ID}`);
    form.set('cancel_url', `${base}/#/material-buyback?mbbfee=cancel&request=${encodeURIComponent(id)}`);
    form.set('client_reference_id', id);
    if (email) form.set('customer_email', String(email).slice(0, 160));
    form.set('line_items[0][price_data][product_data][name]', `Material Buy Back delivery fee · ${id} · $100 + $5 GST`.slice(0, 200));
    form.set('line_items[0][price_data][currency]', 'cad');
    form.set('line_items[0][price_data][unit_amount]', String(BUYBACK_FEE_CENTS));
    form.set('line_items[0][quantity]', '1');
    form.set('metadata[kind]', 'material_buyback_fee');
    form.set('metadata[requestId]', id);
    form.set('metadata[partnerEmail]', String(email || '').toLowerCase().slice(0, 160));
    try {
      const res = await fetch(`${stripeBase}/v1/checkout/sessions`, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${stripeKey}`,
          'content-type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) return { ok: false, error: data?.error?.message || `Stripe replied ${res.status}.` };
      return { ok: true, url: data.url, id: String(data.id || '') };
    } catch (err) {
      return { ok: false, error: String(err?.message || err) };
    }
  };

  const buybackFeeSession = (data) => {
    const raw = data && typeof data === 'object' ? data : {};
    if (String(raw.payment_status || '') !== 'paid') return { ok: false, error: 'Stripe has not marked this payment as paid.' };
    if (String(raw.status || '') !== 'complete') return { ok: false, error: 'Stripe has not completed this checkout.' };
    const meta = raw.metadata && typeof raw.metadata === 'object' ? raw.metadata : {};
    if (String(meta.kind || '') !== 'material_buyback_fee') return { ok: false, error: 'That payment is not a Material Buy Back delivery fee.' };
    const requestId = String(meta.requestId || '').trim();
    if (!requestId) return { ok: false, error: 'That payment is missing the buy-back request number.' };
    const amountTotal = Number(raw.amount_total) || 0;
    if (String(raw.currency || '').toLowerCase() !== 'cad' || amountTotal < BUYBACK_FEE_CENTS) return { ok: false, error: 'That payment is less than the $105 delivery fee.' };
    return {
      ok: true,
      session: {
        id: String(raw.id || ''),
        paymentIntent: String(raw.payment_intent || ''),
        paidAt: raw.created ? new Date(Number(raw.created) * 1000).toISOString() : new Date().toISOString(),
        amountTotal,
        currency: 'cad',
        requestId,
      },
    };
  };

  const verifyBuybackFee = async ({ sessionId }) => {
    if (!stripeKey) return { ok: false, error: 'Stripe is not set up yet.' };
    const id = String(sessionId || '').trim();
    if (!/^cs_[A-Za-z0-9_]{6,200}$/.test(id)) return { ok: false, error: 'The Stripe payment reference is not valid.' };
    try {
      const res = await fetch(`${stripeBase}/v1/checkout/sessions/${encodeURIComponent(id)}`, {
        headers: { authorization: `Bearer ${stripeKey}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return { ok: false, error: data?.error?.message || `Stripe replied ${res.status}.` };
      return buybackFeeSession({ ...data, id: data.id || id });
    } catch (err) {
      return { ok: false, error: String(err?.message || err) };
    }
  };

  return { status, start, adTierStatus, startAdTier, verifyAdTier, adTierSession, verifyWebhookSignature, verifyPaymentIntent, buybackPayout, startBuybackFee, buybackFeeSession, verifyBuybackFee, startMarketBid, marketBidSession, verifyMarketBid };
}
