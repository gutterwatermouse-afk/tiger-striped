  // files/js/doc-versions.js
  /* Document versions and in-app signatures (D6). Every document keeps its
     earlier copies when the same document is filed again: the current copy
     plus up to nine earlier ones (ten in all). Every signed copy carries the
     typed-name signature record made in this app. No outside e-sign provider
     is used. */
  var DOC_VERSION_LIMIT = 10;
  var DOC_VERSION_FIELDS = ["name", "fileName", "mime", "dataUrl", "bytes", "size", "typeLabel", "status", "note", "by", "at", "signature"];
  var docTextFingerprint = (text) => {
    const s = String(text == null ? "" : text);
    let h1 = 2166136261;
    let h2 = 2246822519;
    for (let i = 0; i < s.length; i += 1) {
      const c = s.charCodeAt(i);
      h1 ^= c;
      h1 = Math.imul(h1, 16777619) >>> 0;
      h2 ^= c + i;
      h2 = Math.imul(h2, 3266489917) >>> 0;
      h2 = (h2 ^ h2 >>> 15) >>> 0;
    }
    h1 = (h1 ^ s.length) >>> 0;
    h2 = (h2 ^ s.length * 2654435761) >>> 0;
    return `${("00000000" + h1.toString(16)).slice(-8)}${("00000000" + h2.toString(16)).slice(-8)}`;
  };
  var docVersionChanged = (prev, next) => {
    if (!prev || !next) return true;
    const fields = ["name", "fileName", "mime", "dataUrl", "size", "status", "note"];
    return fields.some((k) => String(prev[k] == null ? "" : prev[k]) !== String(next[k] == null ? "" : next[k]));
  };
  var docVersionSnapshot = (doc) => {
    const snap = {};
    DOC_VERSION_FIELDS.forEach((k) => {
      if (doc && doc[k] !== undefined && doc[k] !== null && doc[k] !== "") snap[k] = doc[k];
    });
    snap.version = Number(doc && doc.version) || 1;
    return snap;
  };
  var withDocumentVersion = (prev, next, opts = {}) => {
    if (!next) return { doc: next, kept: false, keptVersion: 0, version: 0, trimmed: 0 };
    const prevVersion = Number(prev && prev.version) || 1;
    const prevHistory = prev && Array.isArray(prev.versions) ? prev.versions.filter(Boolean) : [];
    if (!prev || !docVersionChanged(prev, next)) {
      const same = {
        ...next,
        version: prevVersion,
        ...(prevHistory.length ? { versions: prevHistory } : {}),
        ...(prev && prev.signature && !next.signature ? { signature: prev.signature } : {})
      };
      return { doc: same, kept: false, keptVersion: prev ? prevVersion : 0, version: prevVersion, trimmed: 0 };
    }
    const snap = docVersionSnapshot(prev);
    snap.keptAt = opts.at || (/* @__PURE__ */ new Date()).toISOString();
    snap.keptBy = opts.by || next.by || prev.by || "";
    const merged = [...prevHistory, snap];
    const trimmed = Math.max(0, merged.length - (DOC_VERSION_LIMIT - 1));
    const kept = merged.slice(trimmed);
    const version = prevVersion + 1;
    return { doc: { ...next, version, versions: kept }, kept: true, keptVersion: prevVersion, version, trimmed };
  };
  var signatureRecordFor = ({ name, at, role, email, method, agreed, onBehalf, text } = {}) => {
    const typedName = String(name || "").trim();
    const stamp = String(at || (/* @__PURE__ */ new Date()).toISOString());
    const record = {
      typedName,
      signedAt: stamp,
      method: String(method || "In-app typed name"),
      signerRole: String(role || ""),
      signerEmail: String(email || ""),
      agreed: String(agreed || "Read and agreed in the app"),
      fingerprint: docTextFingerprint(text == null ? `${typedName}|${stamp}` : text),
      fingerprintNote: "Checks that the signed words match this saved copy. It is not an outside certificate or identity check.",
      note: "Typed in this app under the Electronic Transactions Act (Alberta)."
    };
    if (onBehalf && typeof onBehalf === "object") record.onBehalf = onBehalf;
    return record;
  };
