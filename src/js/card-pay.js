  // files/js/card-pay.js
  var stripeLoader = null;
  var session = null;
  var onPaidCallback = null;
  var PENDING_KEY = "tsf-card-pending";
  var loadStripeJs = () => {
    if (window.Stripe) return Promise.resolve(window.Stripe);
    if (!stripeLoader) {
      stripeLoader = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "https://js.stripe.com/v3/";
        script.async = true;
        script.onload = () => window.Stripe ? resolve(window.Stripe) : reject(new Error("Stripe.js did not load."));
        script.onerror = () => reject(new Error("Stripe.js could not be loaded."));
        document.head.appendChild(script);
      });
    }
    return stripeLoader;
  };
  var api = async (path, options2 = {}) => {
    const res = await fetch(`/api${path}`, {
      credentials: "same-origin",
      headers: options2.body ? { "content-type": "application/json" } : void 0,
      method: options2.method || "GET",
      body: options2.body ? JSON.stringify(options2.body) : void 0
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  };
  async function cardPaymentsConfig() {
    try {
      const { status: status2, data } = await api("/payments/config");
      if (status2 !== 200 || !data?.ok) return { enabled: false };
      return { enabled: Boolean(data.enabled && data.publishableKey), publishableKey: data.publishableKey, mode: data.mode || "test" };
    } catch {
      return { enabled: false };
    }
  }
  var remember = (pending) => {
    try {
      localStorage.setItem(PENDING_KEY, JSON.stringify(pending));
    } catch {
    }
  };
  var recall = () => {
    try {
      return JSON.parse(localStorage.getItem(PENDING_KEY) || "null");
    } catch {
      return null;
    }
  };
  var forget = () => {
    try {
      localStorage.removeItem(PENDING_KEY);
    } catch {
    }
  };
  async function openCardPayment({ invoiceId, amount, description, email, kind = "invoice", onPaid }) {
    const amountCents = Math.round(Number(amount) * 100);
    if (!Number.isFinite(amountCents) || amountCents <= 0) {
      toast("Payment amount missing", "This payment has no valid amount. Refresh the page and try again.", "warn");
      return { ok: false, reason: "bad-amount" };
    }
    const config = await cardPaymentsConfig();
    if (!config.enabled) return { ok: false, reason: "not-configured" };
    const intent = await api("/payments/intent", {
      method: "POST",
      body: { amount: amountCents, invoiceId, description, email, kind }
    });
    if (!intent.data?.ok) {
      toast("Stripe is not ready", intent.data?.error || "The payment could not be started.", "warn");
      return { ok: false, reason: intent.data?.error || "intent-failed" };
    }
    let Stripe;
    try {
      Stripe = await loadStripeJs();
    } catch (err) {
      toast("Card form unavailable", String(err.message || err), "warn");
      return { ok: false, reason: "stripe-js" };
    }
    const stripe = Stripe(config.publishableKey);
    const elements = stripe.elements({
      clientSecret: intent.data.clientSecret,
      appearance: { theme: "night", variables: { colorPrimary: "#e2953f", colorBackground: "#141414", colorText: "#f5f1ea" } }
    });
    onPaidCallback = onPaid || null;
    session = {
      stripe,
      elements,
      invoiceId,
      amount,
      kind,
      paymentIntentId: intent.data.paymentIntentId,
      mode: config.mode
    };
    openModal({
      title: "Pay by card",
      subtitle: `${money(amount)} \xB7 ${invoiceId} \xB7 Stripe`,
      submitLabel: `Pay ${money(amount)}`,
      action: "card-pay-confirm",
      wide: true,
      body: `
      <div class="between mb12">
        <div class="tiny dim">Card or debit card \xB7 secured by Stripe</div>
        <div>${badge(config.mode === "live" ? "Live" : "Test mode", config.mode === "live" ? "ok" : "warn")}</div>
      </div>
      <div id="stripe-payment-element" style="min-height:140px"></div>
      <div class="note mt14">${icon("shield")} Your card details go straight to Stripe and never touch the Tiger Striped servers. ${config.mode === "live" ? "This is a live charge in Canadian dollars." : "Test mode: use Stripe test card 4242 4242 4242 4242, any future date and any CVC."}</div>
      <div class="tiny dim mt10">${esc(description || "")}</div>
    `
    });
    setTimeout(() => {
      try {
        const element = elements.create("payment", { layout: "tabs" });
        element.mount("#stripe-payment-element");
      } catch (err) {
        toast("Card form could not start", String(err.message || err), "warn");
      }
    }, 60);
    return { ok: true };
  }
  async function confirmCardPayment() {
    if (!session) return toast("No payment in progress", "Open the invoice and try again.", "warn");
    const active = session;
    remember({ invoiceId: active.invoiceId, amount: active.amount, kind: active.kind, at: Date.now() });
    const { error, paymentIntent } = await active.stripe.confirmPayment({
      elements: active.elements,
      redirect: "if_required",
      confirmParams: { return_url: `${location.origin}${location.pathname}?stripe=card` }
    });
    if (error) {
      forget();
      return toast("Payment not completed", error.message || "Check the card details and try again.", "warn");
    }
    if (!paymentIntent || paymentIntent.status !== "succeeded") {
      forget();
      return toast("Payment not completed", `Stripe reports the payment as ${paymentIntent?.status || "incomplete"}.`, "warn");
    }
    let rec2 = await api("/payments/record", { method: "POST", body: { paymentIntentId: paymentIntent.id } });
    if (!rec2.data?.ok) {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      rec2 = await api("/payments/record", { method: "POST", body: { paymentIntentId: paymentIntent.id } });
    }
    if (!rec2.data?.ok) {
      /* The card has already been charged. Keep the PaymentIntent on file so a
         reload or the office can reconcile it, and never invite a second charge. */
      remember({ invoiceId: active.invoiceId, amount: active.amount, kind: active.kind, paymentIntentId: paymentIntent.id, at: Date.now() });
      closeModal();
      session = null;
      onPaidCallback = null;
      return toast("Payment received \u2014 awaiting confirmation", rec2.data?.error || "Stripe charged the card, but the records have not caught up yet. Do not pay again; the office will confirm it.", "warn");
    }
    forget();
    closeModal();
    const cb = onPaidCallback;
    session = null;
    onPaidCallback = null;
    if (cb) cb(paymentIntent);
    haptic("success");
    toast("Payment received", `${money(active.amount)} \xB7 card payment confirmed by Stripe \xB7 receipt by email`, "ok");
    return true;
  }
  async function settleCardRedirect() {
    const url = new URL(location.href);
    const status2 = url.searchParams.get("redirect_status");
    const intentId = url.searchParams.get("payment_intent");
    if (!intentId || !status2) return null;
    const pending = recall();
    url.searchParams.delete("payment_intent");
    url.searchParams.delete("payment_intent_client_secret");
    url.searchParams.delete("redirect_status");
    history.replaceState(null, "", url.pathname + (url.searchParams.toString() ? `?${url.searchParams}` : "") + url.hash);
    if (status2 !== "succeeded") {
      forget();
      toast("Card payment cancelled", "Nothing was charged.", "warn");
      return null;
    }
    const rec2 = await api("/payments/record", { method: "POST", body: { paymentIntentId: intentId } });
    if (!rec2.data?.ok) {
      toast("Payment pending", "Stripe has not confirmed the card yet. It will appear once it does.", "warn");
      return null;
    }
    forget();
    toast("Payment received", `${money((rec2.data.payment?.amount || 0) / 100)} \xB7 card payment confirmed by Stripe`, "ok");
    window.dispatchEvent(new CustomEvent("tsf:card-paid", { detail: { payment: rec2.data.payment, pending } }));
    return rec2.data.payment;
  }

