  // files/js/views/booking.js
  /* Public online booking: a visitor picks a service, gives a name, phone and
     address, and picks a day and a time window. The request goes straight to
     the office server, which files it in the quote inbox as a new lead with an
     alert and an audit line. No account is needed, and a request is not a
     confirmed time until the office calls back. */
  var BOOKING_TRADES = [
    "Roofing", "Siding", "Masonry stone", "Solar PV", "Heating & cooling", "Electrical",
    "Plumbing", "Steamfitting", "Carpentry", "Drywall", "Welding", "Windows & doors",
    "Eavestrough", "Painting", "Insulation & air sealing", "Concrete flatwork"
  ];
  var BOOKING_SLOTS = [
    "8:00 AM \u2013 10:00 AM",
    "10:00 AM \u2013 12:00 PM",
    "12:00 PM \u2013 2:00 PM",
    "2:00 PM \u2013 4:00 PM",
    "4:00 PM \u2013 6:00 PM"
  ];
  var BOOKING_LAST_KEY = "tsf-booking-last";
  var bookingSavedLast = () => {
    try {
      const raw = sessionStorage.getItem(BOOKING_LAST_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };
  var BOOKING_UI = {
    last: bookingSavedLast(),
    draft: {},
    error: "",
    busy: false
  };
  function bookingLocalISO(offsetDays = 0) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  function bookingDayLabel(dateStr) {
    const hit = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ""));
    if (!hit) return String(dateStr || "");
    const d = new Date(Number(hit[1]), Number(hit[2]) - 1, Number(hit[3]));
    if (Number.isNaN(d.getTime())) return String(dateStr || "");
    return d.toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
  }
  function bookingPage() {
    const s2 = get();
    const draft = BOOKING_UI.draft || {};
    const sessionEmail = String(s2.customerSession || "").trim().toLowerCase();
    const account = sessionEmail ? (s2.customers || []).find((c) => String(c.email || "").trim().toLowerCase() === sessionEmail) : null;
    const last = BOOKING_UI.last;
    const guestAccount = Boolean(s2.auth?.signedOut || !s2.auth?.onboarded);
    const name = draft.name || account?.name || "";
    const phone = draft.phone || account?.phone || "";
    const email = draft.email || account?.email || "";
    const address = draft.address || (account ? `${account.address || ""}${account.city ? `, ${account.city}` : ""}` : "");
    const service = BOOKING_TRADES.includes(draft.service) ? draft.service : BOOKING_TRADES[0];
    const slot = BOOKING_SLOTS.includes(draft.slot) ? draft.slot : "";
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(draft.date || "")) ? draft.date : "";
    const minDate = bookingLocalISO(0);
    const maxDate = bookingLocalISO(90);
    const confirmation = last
      ? `<div class="card tint-viking">
          <div class="card-head"><h3>${icon("check")}Booking request sent</h3>${badge(last.id || "Sent", "ok")}</div>
          <div class="receipt">
            ${kv("Reference", esc(last.id || ""))}
            ${kv("Service", esc(last.service || ""))}
            ${kv("Address", esc(last.address || ""))}
            ${kv("Day", esc(bookingDayLabel(last.date)))}
            ${kv("Time", esc(last.slot || ""))}
            ${kv("Name", esc(last.name || ""))}
            ${kv("Phone", esc(last.phone || ""))}
            ${kv("Text update", last.textOptIn ? "Yes, text when confirmed" : "No text message")}
          </div>
          <div class="note mt14">${icon("phone")} ${last.already ? "This request was already on file, so the office has it once." : "The office has your request."} A staff member will call ${esc(last.phone || "the number you gave")} to confirm the visit. This is a request, not a booked time yet.</div>
          ${last.textOptIn ? `<div class="note mt10">${icon("send")} You chose a text message. The office will text ${esc(last.phone || "the number you gave")} when it confirms the visit.</div>` : ""}
          ${guestAccount ? `<div class="note mt10">${icon("user")} Save this reference. Create an account to keep your booking, quotes and job in one place.<a class="btn viking block mt10" href="#/customer">Create an account</a></div>` : ""}
          <div class="btn-row mt12">
            <button class="btn ghost sm" type="button" data-action="booking-reset">${icon("plus")}Book another visit</button>
            <a class="btn ghost sm" href="#/quote">${icon("send")}Request a quote</a>
            <a class="btn ghost sm" href="#/support">${icon("chat")}Support</a>
          </div>
        </div>`
      : `<div class="card">
          <div class="card-head"><h3>${icon("calendar")}Your booking</h3><div class="right">${badge("No account needed", "tiger")}</div></div>
          <form data-action="booking-submit">
            <div class="form-grid">
              ${field({ label: "Full name", id: "bk-name", value: name, placeholder: "First and last name", attrs: 'autocomplete="name"' })}
              ${field({ label: "Phone number", id: "bk-phone", type: "tel", value: phone, placeholder: "(403) 555-0123", attrs: 'autocomplete="tel" inputmode="tel"' })}
            </div>
            ${field({ label: "Service", id: "bk-service", type: "select", value: service, options: BOOKING_TRADES.map((t) => ({ value: t, label: t })) })}
            ${field({ label: "Property address", id: "bk-address", value: address, placeholder: "Street, town or city, postal code", hint: "So the crew knows where to go." })}
            <div class="form-grid">
              ${field({ label: "Preferred day", id: "bk-date", type: "date", value: date, min: minDate, max: maxDate, hint: "Today up to 90 days ahead." })}
              ${field({ label: "Preferred time", id: "bk-slot", type: "select", value: slot, options: [{ value: "", label: "Pick a time window" }, ...BOOKING_SLOTS.map((t) => ({ value: t, label: t }))] })}
            </div>
            ${field({ label: "Email address", id: "bk-email", type: "email", value: email, placeholder: "you@example.com", required: false, hint: "Optional. The office calls first.", attrs: 'autocomplete="email"' })}
            <label class="checkline mt10" for="bk-text"><input type="checkbox" id="bk-text"${draft.textOptIn ? " checked" : ""}> Text me when the office confirms my visit</label>
            <div class="tiny dim mb10">Optional. The office sends one text to the phone number above when it confirms the visit.</div>
            ${field({ label: "Tell us about the work", id: "bk-notes", type: "textarea", value: draft.notes || "", rows: 4, required: false, placeholder: "Roof age, leaks, colour, access, or anything else we should know." })}
            ${BOOKING_UI.error ? `<div class="note bad mb10">${icon("alert")} ${esc(BOOKING_UI.error)}</div>` : ""}
            <button class="btn primary mt10" type="submit">${icon("calendar")}Send booking request</button>
          </form>
          <div class="note mt14">A booking request is not a confirmed time. The office reads it, then calls you to confirm the day and time. There is no charge to ask.</div>
        </div>`;
    return {
      title: "Book online",
      eyebrow: "Tiger Striped \xB7 Alberta",
      html: `
      <div class="page-head">
        <div>
          <div class="flex gap8 mb6">${badge("Online booking", "tiger")}${badge("Free request", "viking")}</div>
          <h1>Book a visit</h1>
          <div class="lede">Pick the service, tell us where the work is and choose a day and time. Your request goes straight to the Tiger Striped office, and a staff member calls you to confirm the visit.</div>
        </div>
        <div class="actions">
          <a class="btn ghost" href="#/quote">${icon("send")}Request a quote</a>
          <a class="btn ghost" href="tel:+15879146423">${icon("phone")}Call the office</a>
        </div>
      </div>
      <div class="grid g-2-1">
        <div>${confirmation}</div>
        <div class="col gap16">
          <div class="card">
            <div class="card-head"><h3>${icon("clock")}What happens next</h3></div>
            <div class="col gap8 small muted">
              <div>1. The office gets your request right away and reads the service, address, day and time.</div>
              <div>2. A staff member calls your phone to confirm the visit time.</div>
              <div>3. A crew arrives at the address, checks the work and gives you a written price before any job starts.</div>
            </div>
          </div>
          <div class="card">
            <div class="card-head"><h3>${icon("phone")}Need to talk first?</h3></div>
            <div class="small muted">Call the office at <a href="tel:+15879146423">1-587-914-6423</a> or email <a href="mailto:office@tigerstriped.ca?subject=Tiger%20Striped%20booking">office@tigerstriped.ca</a>.</div>
            <div class="btn-row mt12">
              <a class="btn ghost sm" href="#/ballpark">${icon("camera")}Snap a photo, get a ballpark</a>
            </div>
            <div class="tiny dim mt10">Want a price range before you book? The ballpark page reads a photo and gives a range from the Alberta price book. It is not a quote.</div>
          </div>
          <div class="card">
            <div class="card-head"><h3>${icon("shield")}Your details</h3></div>
            <div class="small muted">Tiger Striped uses your name, phone, address and time only to answer this booking request. Nothing is sent to other companies.</div>
          </div>
        </div>
      </div>`
    };
  }
  var handlersBooking = {
    "booking-submit": async () => {
      const draft = {
        name: val("bk-name"),
        phone: val("bk-phone"),
        email: val("bk-email"),
        service: val("bk-service"),
        address: val("bk-address"),
        date: val("bk-date"),
        slot: val("bk-slot"),
        notes: val("bk-notes"),
        textOptIn: checked("bk-text")
      };
      BOOKING_UI.draft = draft;
      BOOKING_UI.error = "";
      if (BOOKING_UI.busy) return;
      if (draft.name.length < 2) return toast("Name required", "Enter the name the office should ask for.", "warn");
      if (draft.phone.replace(/\D/g, "").length < 10) return toast("Check the phone number", "Enter a number with at least 10 digits.", "warn");
      if (draft.email && !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(draft.email)) return toast("Check the email", "Enter a valid email address, or leave it empty.", "warn");
      if (!BOOKING_TRADES.includes(draft.service)) return toast("Pick a service", "Choose the service you need.", "warn");
      if (draft.address.length < 6) return toast("Address required", "Enter the property address, including the town or city.", "warn");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.date) || draft.date < bookingLocalISO(0)) return toast("Pick a day", "Choose today or a later day for the visit.", "warn");
      if (!BOOKING_SLOTS.includes(draft.slot)) return toast("Pick a time", "Choose the time window that suits you.", "warn");
      BOOKING_UI.busy = true;
      try {
        const res = await request("/booking", { method: "POST", body: draft });
        if (res.status !== 200 || !res.data || !res.data.ok) {
          BOOKING_UI.error = res.data && res.data.error
            ? res.data.error
            : res.status === 0
              ? "The office server could not be reached. Check your connection and try again."
              : `The booking request answered ${res.status}. Try again or call the office.`;
          toast("Booking not sent", BOOKING_UI.error, "bad");
          return;
        }
        BOOKING_UI.last = {
          id: res.data.id || "",
          date: res.data.date || draft.date,
          slot: res.data.slot || draft.slot,
          service: draft.service,
          address: draft.address,
          name: draft.name,
          phone: draft.phone,
          textOptIn: res.data.textOptIn === true,
          already: Boolean(res.data.already)
        };
        try { sessionStorage.setItem(BOOKING_LAST_KEY, JSON.stringify(BOOKING_UI.last)); } catch {}
        BOOKING_UI.draft = {};
        render();
        toast(
          res.data.already ? "Booking already on file" : "Booking request sent",
          `${res.data.id || ""} \xB7 ${bookingDayLabel(res.data.date || draft.date)} \xB7 ${res.data.slot || draft.slot}. The office will call ${draft.phone}.${res.data.textOptIn === true ? " You chose a text message when the office confirms." : ""}`,
          "ok"
        );
      } catch (err) {
        BOOKING_UI.error = "The booking request could not be sent. Check your connection and try again.";
        toast("Booking not sent", BOOKING_UI.error, "bad");
      } finally {
        BOOKING_UI.busy = false;
      }
    },
    "booking-reset": () => {
      BOOKING_UI.last = null;
      BOOKING_UI.error = "";
      BOOKING_UI.draft = {};
      try { sessionStorage.removeItem(BOOKING_LAST_KEY); } catch {}
      render();
    }
  };
