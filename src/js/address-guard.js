  // files/js/address-guard.js
  var SUFFIX2 = {
    street: "st",
    avenue: "ave",
    drive: "dr",
    road: "rd",
    boulevard: "blvd",
    place: "pl",
    crescent: "cres",
    close: "cl",
    court: "ct",
    lane: "ln",
    trail: "tr",
    terrace: "terr",
    parkway: "pkwy",
    highway: "hwy",
    square: "sq",
    north: "n",
    south: "s",
    east: "e",
    west: "w"
  };
  var addressKey = (value) => String(value || "").toLowerCase().replace(/\b(alberta|ab)\b/g, " ").replace(/[.,#]/g, " ").split(/\s+/).filter(Boolean).map((word) => SUFFIX2[word] || word).join(" ").trim();
  var customerRecord = (s2, name, email) => {
    const list2 = s2?.customers || [];
    const mail = String(email || "").toLowerCase().trim();
    const who = String(name || "").toLowerCase().trim();
    return list2.find((c) => mail && String(c.email || "").toLowerCase() === mail) || list2.find((c) => who && String(c.name || "").toLowerCase() === who) || null;
  };
  var savedAddress = (s2, name, email) => String(customerRecord(s2, name, email)?.address || "").trim();
  var addressGuardHtml = ({ saved, typed, who = "this customer", button = "" }) => {
    const onFile = String(saved || "").trim();
    const entered = String(typed || "").trim();
    if (!onFile || !entered) return "";
    if (addressKey(onFile) === addressKey(entered)) {
      return `<div class="tiny dim" style="grid-column:1/-1">Address matches the one on file for ${esc(who)}.</div>`;
    }
    return `<div class="note warn" style="grid-column:1/-1"><b>Address check.</b> ${esc(who)} is on file at <b>${esc(onFile)}</b>, but this form says <b>${esc(entered)}</b>. ${button}</div>`;
  };

