  // files/js/approvals.js
  /* Invoice approvals (D5): when the office holds back an invoice over the
     owner's limit, this phone drops its copy and the invoice sheets filed for
     it, keeps any invoice the office already had, and says why. */
  var applyApprovalHeld = (held) => {
    const drops = Array.isArray(held) ? held : [];
    if (!drops.length) return 0;
    const s2 = get();
    s2.invoices = Array.isArray(s2.invoices) ? s2.invoices : [];
    const notes = [];
    drops.forEach((one) => {
      const id = String(one && one.id || "");
      if (!id) return;
      const at = s2.invoices.findIndex((i) => i && String(i.id) === id);
      if (at >= 0) s2.invoices.splice(at, 1);
      const keep = one && one.invoice;
      if (keep && keep.id) {
        const keepId = String(keep.id);
        const at2 = s2.invoices.findIndex((i) => i && String(i.id) === keepId);
        if (at2 >= 0) s2.invoices[at2] = { ...keep };
        else s2.invoices.unshift({ ...keep });
      }
      const docs = s2.roofing && Array.isArray(s2.roofing.documents) ? s2.roofing.documents : null;
      if (docs) {
        const front = `INVOICE-${id}`;
        for (let i2 = docs.length - 1; i2 >= 0; i2 -= 1) {
          const did = String(docs[i2] && docs[i2].id || "");
          if (did === front || did.startsWith(`${front}-`)) {
            docs.splice(i2, 1);
            if (typeof rowRemoved === "function") rowRemoved("documents", did);
          }
        }
      }
      notes.push(`${id} (${money(Number(one && one.total) || 0)})`);
    });
    if (!notes.length) return 0;
    reconcile();
    save();
    if (typeof refreshOfficeSums === "function") {
      refreshOfficeSums().then(() => {
        reconcile();
        save();
        if (typeof render === "function") render();
      }).catch(() => null);
    }
    if (typeof toast === "function") {
      toast(
        "Owner approval needed",
        `${notes.length === 1 ? "Invoice" : "Invoices"} ${notes.join(", ")} ${notes.length === 1 ? "is" : "are"} over the approval limit and ${notes.length === 1 ? "is" : "are"} waiting for the owner's yes. The request is on the Approvals screen.`,
        "warn"
      );
    }
    return drops.length;
  };
