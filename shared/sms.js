// Text messages for sign-in codes. The site can use its own Twilio account, or
// Textbelt's shared free key, which needs no signup and no key of its own. That
// free key sends one text a day; `..._test` checks a send without sending. A
// message goes out only when the text service accepts it, and every failure is
// told to the office plainly, so nobody waits for a message that will not arrive.
export function createSms({ accountSid = '', authToken = '', from = '', textbeltKey = 'textbelt' } = {}) {
  const twilio = Boolean(accountSid && authToken && from);
  const key = String(textbeltKey || 'textbelt').trim() || 'textbelt';
  const provider = twilio ? 'twilio' : 'textbelt';
  const configured = true;

  const toE164 = (value) => {
    const digits = String(value || '').replace(/[^\d+]/g, '');
    if (!digits) return '';
    if (digits.startsWith('+')) return digits;
    if (digits.length === 10) return `+1${digits}`;
    if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`;
    return digits;
  };
  const keyLabel = () => (twilio ? 'site account' : key === 'textbelt' ? 'free shared key' : 'site key');

  const send = async ({ to, text }) => {
    const phone = toE164(to);
    if (!phone) return { ok: false, channel: 'text', configured: true, mode: provider, error: 'Add the mobile number the text should go to.' };
    try {
      if (twilio) {
        const body = new URLSearchParams({ To: phone, From: toE164(from) || from, Body: String(text || '') });
        const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`, {
          method: 'POST',
          headers: {
            authorization: `Basic ${btoa(`${accountSid}:${authToken}`)}`,
            'content-type': 'application/x-www-form-urlencoded',
          },
          body,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) return { ok: false, channel: 'text', configured: true, mode: 'twilio', error: data?.message || `The text service replied ${res.status}.` };
        return { ok: true, channel: 'text', configured: true, mode: 'twilio', providerId: data?.sid || null };
      }
      const res = await fetch('https://textbelt.com/text', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ phone: phone.replace(/^\+/, ''), message: String(text || ''), key }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        return { ok: false, channel: 'text', configured: true, mode: 'textbelt', error: data?.error || `The text service replied ${res.status}.` };
      }
      return { ok: true, channel: 'text', configured: true, mode: 'textbelt', providerId: data.textId || null, quotaRemaining: Number(data.quotaRemaining) };
    } catch (err) {
      return { ok: false, channel: 'text', configured: true, mode: provider, error: String(err?.message || err) || 'The text could not be sent.' };
    }
  };

  // A read-only check: it asks the service how many texts are left and never
  // sends one, so the office can see the connection working without spending it.
  const status = async () => {
    if (twilio) return { ok: true, provider: 'twilio', configured: true, key: 'site account' };
    try {
      const res = await fetch(`https://textbelt.com/quota/${encodeURIComponent(key)}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success === false) {
        return { ok: false, provider: 'textbelt', configured: true, key: keyLabel(), error: data?.error || `The text service replied ${res.status}.` };
      }
      return { ok: true, provider: 'textbelt', configured: true, key: keyLabel(), quotaRemaining: Number(data.quotaRemaining) || 0 };
    } catch (err) {
      return { ok: false, provider: 'textbelt', configured: true, key: keyLabel(), error: String(err?.message || err) };
    }
  };

  return { configured, provider, key: keyLabel(), send, status };
}
