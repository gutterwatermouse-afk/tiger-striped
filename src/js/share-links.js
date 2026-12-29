  // files/js/share-links.js
  async function publishShare(kind, ref, data) {
    try {
      const res = await fetch("/api/share", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind, ref, data })
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body || !body.ok) {
        return { ok: false, error: body && body.error || `http-${res.status}` };
      }
      return { ok: true, token: body.token, url: `${location.origin}${body.path}` };
    } catch {
      return { ok: false, error: "network" };
    }
  }
  async function fetchShare(token) {
    if (!token) return { ok: false, error: "no-token" };
    try {
      const res = await fetch(`/api/share/${encodeURIComponent(token)}`, { cache: "no-store" });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body || !body.ok) return { ok: false, error: body && body.error || `http-${res.status}` };
      return body;
    } catch {
      return { ok: false, error: "network" };
    }
  }

