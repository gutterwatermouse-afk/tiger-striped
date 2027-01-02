  // files/js/views/messenger.js
  var msgPhoto = "";
  var paintMsgPhoto = () => {
    const label = document.getElementById("msg-photo-label");
    const preview = document.getElementById("msg-photo-preview");
    const remove = document.getElementById("msg-photo-remove");
    if (label) label.textContent = msgPhoto ? "Use a different picture" : "Add a picture";
    if (preview) preview.innerHTML = msgPhoto ? `<img class="msg-shot-preview" src="${esc(msgPhoto)}" alt="Picture ready to send" loading="lazy" decoding="async">` : "";
    if (remove) remove.hidden = !msgPhoto;
  };
  var readMsgPhoto = (file) => typeof readFeedbackPhoto === "function" ? readFeedbackPhoto(file) : Promise.resolve("");
  document.addEventListener("change", async (event) => {
    if (event.target.id !== "msg-photo") return;
    const file = event.target.files && event.target.files[0];
    event.target.value = "";
    if (!file) return;
    const data = await readMsgPhoto(file);
    if (!data) return toast("Picture not attached", "That file could not be read. Try a JPEG or a PNG.", "warn");
    msgPhoto = data;
    paintMsgPhoto();
  });
  var typeLabel = (type) => type === "contractor" ? "Contractor" : "Sales associate";
  var typeTone = (type) => type === "contractor" ? "viking" : "tiger";
  var short = (text, n4 = 88) => {
    const t = String(text || "").replace(/\s+/g, " ").trim();
    return t.length > n4 ? `${t.slice(0, n4 - 1)}\u2026` : t;
  };
  var parseNew = (param) => {
    if (!param || !String(param).startsWith("new")) return null;
    const bits = String(param).split("-");
    if (bits[0] !== "new") return null;
    const type = bits[1] === "contractor" ? "contractor" : bits[1] === "sales" ? "sales" : "";
    const id = bits.length > 2 ? bits.slice(2).join("-") : "";
    return { type, id };
  };
  var partySelect = (selected) => {
    const groups = /* @__PURE__ */ new Map();
    partyOptions().forEach((p) => {
      if (!groups.has(p.group)) groups.set(p.group, []);
      groups.get(p.group).push(p);
    });
    return `<label class="field" for="msg-party"><span>Who is the conversation with?</span>
    <select id="msg-party" required>
      <option value="">Choose a sales associate or contractor</option>
      ${[...groups.entries()].map(([group, rows]) => `<optgroup label="${esc(group)}">${rows.map((p) => {
      const value = `${p.type}:${p.id}`;
      return `<option value="${esc(value)}" ${selected === value ? "selected" : ""}>${esc(p.name)} \u2014 ${esc(p.sub || typeLabel(p.type))}</option>`;
    }).join("")}</optgroup>`).join("")}
    </select>
    <em>The office can start a conversation with any associate or crew on the roster.</em>
  </label>`;
  };
  var newConversation = (preset) => {
    const selected = preset?.type && preset?.id ? `${preset.type}:${preset.id}` : "";
    return `<div class="card msg-panel">
    <div class="msg-head">
      <div>
        <div class="tiny dim">New conversation</div>
        <div class="msg-subject">Write the log before the first message.</div>
        <div class="small muted mt4">The subject is what this thread is about. It stays at the top of the conversation and cannot be deleted.</div>
      </div>
      ${badge("Office only", "tiger")}
    </div>
    <form class="msg-new" data-action="msg-start">
      ${partySelect(selected)}
      <div class="grid g2 gap12">
        ${field({ label: "Topic", id: "msg-topic", type: "select", options: TOPICS })}
        ${field({ label: "What is the conversation about?", id: "msg-subject", placeholder: "Crew window at 42 Grove Meadow" })}
      </div>
      ${field({ label: "First message", id: "msg-body", type: "textarea", rows: 4, placeholder: "Write the first message. Be specific about the job, the date or the decision you need." })}
      <div class="note">The subject, topic, every message and every reply are saved on the thread. There is no delete button.</div>
      <button class="btn primary mt14" type="submit">${icon("send")}Start conversation</button>
    </form>
  </div>`;
  };
  var threadList = (threads, activeId, isAdmin) => `
  <aside class="card msg-list">
    <div class="card-head">
      <h3>Conversations</h3>
      <div class="right">${badge(`${threads.length}`, "muted")}</div>
    </div>
    ${threads.length ? `<div class="msg-threads">${threads.map((t) => {
    const last = t.last || {};
    return `<a class="msg-thread ${t.id === activeId ? "active" : ""}" href="#/messenger/${esc(t.id)}">
        <span class="avatar ${typeTone(t.partyType)}">${esc(initials(t.partyName))}</span>
        <span class="msg-thread-main">
          <span class="t">${esc(t.partyName)}</span>
          <span class="s">${esc(t.subject)}</span>
          <span class="meta">${badge(typeLabel(t.partyType), typeTone(t.partyType))} \xB7 ${esc(t.topic)} \xB7 ${t.updatedAt ? timeAgo(t.updatedAt) : ""}</span>
          ${last.body ? `<span class="last">${esc(short(last.body))}</span>` : last.photo ? `<span class="last">Picture reply</span>` : ""}
        </span>
      </a>`;
  }).join("")}</div>` : emptyState("No conversations yet", isAdmin ? "Start one with a sales associate or contractor." : "The office has not started a conversation with you yet.", isAdmin ? { icon: "chat", href: "#/messenger/new", label: "Start a conversation" } : { icon: "chat" })}
    <div class="tiny dim mt10">${icon("lock")}${isAdmin ? "The office sees every thread. A sales associate or contractor sees only their own." : "Each person sees only their own thread."}</div>
  </aside>`;
  var threadPanel = (t, isAdmin) => {
    const mine = (m) => isAdmin ? m.from === "admin" : m.from === "party";
    return `<div class="card msg-panel">
    <div class="msg-head">
      <div class="flex gap10" style="min-width:0">
        <span class="avatar ${typeTone(t.partyType)}">${esc(initials(t.partyName))}</span>
        <div style="min-width:0">
          <div class="msg-person">${esc(t.partyName)}</div>
          <div class="tiny dim">${esc(typeLabel(t.partyType))}${t.partyType === "contractor" ? " \xB7 crew" : ""} \xB7 ${esc(t.partyId)}</div>
        </div>
      </div>
      <div class="flex wrap gap6">${badge(t.topic, "tiger")}${badge(`${t.messages.length} message${t.messages.length === 1 ? "" : "s"}`, "muted")}</div>
    </div>

    <div class="msg-subject">${esc(t.subject)}</div>
    <div class="msg-log-meta">${icon("file")}Conversation log \xB7 started ${fmtDate(String(t.createdAt || "").slice(0, 10))} by ${esc(t.createdBy || "Tiger Striped office")} \xB7 permanent record</div>

    <div class="chat msg-chat" aria-label="Conversation with ${esc(t.partyName)}">
      ${t.messages.map((m) => `<div class="msg ${mine(m) ? "me" : ""}">
        <div class="avatar ${m.from === "admin" ? "tiger" : "viking"}" style="width:30px;height:30px;border-radius:9px;font-size:12.4px">${esc(initials(m.author || (m.from === "admin" ? "Office" : t.partyName)))}</div>
        <div><div class="who">${esc(m.author || (m.from === "admin" ? "Tiger Striped office" : t.partyName))} \xB7 ${timeAgo(m.at)}</div><div class="bubble">${m.body ? esc(m.body) : ""}${m.photo ? `<a class="msg-shot-link" href="${esc(m.photo)}" target="_blank" rel="noopener"><img class="msg-shot" src="${esc(m.photo)}" alt="Picture reply from ${esc(m.author || t.partyName)}" loading="lazy" decoding="async"></a>` : ""}</div></div>
      </div>`).join("")}
    </div>

    <div class="msg-photo-row">
      <label class="btn ghost sm photo-pick">${icon("camera")}<span id="msg-photo-label">${msgPhoto ? "Use a different picture" : "Add a picture"}</span><input type="file" accept="image/*" id="msg-photo" hidden></label>
      <button class="btn subtle sm" type="button" id="msg-photo-remove" data-action="msg-photo-clear" ${msgPhoto ? "" : "hidden"}>Remove picture</button>
      <span class="tiny dim">A photo of the damage, the papers or the site. It is resized before it is sent.</span>
    </div>
    <div id="msg-photo-preview">${msgPhoto ? `<img class="msg-shot-preview" src="${esc(msgPhoto)}" alt="Picture ready to send" loading="lazy" decoding="async">` : ""}</div>
    <form class="chat-input" data-action="msg-send">
      <input type="hidden" id="msg-thread" value="${esc(t.id)}">
      <input id="msg-body" placeholder="${msgPhoto ? "Add a few words (optional)\u2026" : "Write a reply\u2026"}" aria-label="Reply to ${esc(t.partyName)}" autocomplete="off">
      <button class="btn primary" type="submit">${icon("send")}Send</button>
    </form>
    <div class="tiny dim mt6">${isAdmin ? "Your reply goes straight to this person\u2019s messenger." : "Your reply goes to the Tiger Striped office."} Every message is kept in this thread.</div>
  </div>`;
  };
  var restricted3 = () => ({
    title: "Messenger",
    eyebrow: "Office",
    html: `<div class="page-head"><div><h1>Messenger</h1><div class="lede">Private conversations between the office and the field.</div></div></div>
    <div class="card"><div class="card-head"><h3>Office, sales and contractor only</h3><div class="right">${badge("Restricted", "muted")}</div></div>
    <div class="small muted">The messenger opens for administrators, sales associates and contractor partners. Ask an administrator if you need access.</div></div>`
  });
  function messenger(param) {
    const s2 = get();
    if (!canUse()) return restricted3();
    ensureWelcome();
    const isAdmin = s2.role === "admin";
    const threads = threadsForCurrent();
    const preset = parseNew(param);
    const wantNew = isAdmin && (preset || !threads.length);
    const requested = param && !preset ? String(param) : "";
    const active = (requested ? threadForCurrent(requested) : null) || threads[0] || null;
    return {
      title: "Messenger",
      eyebrow: "Office",
      html: `
      <div class="page-head">
        <div>
          <div class="flex wrap gap8 mb8">${badge("Messenger", "tiger")}${badge(isAdmin ? "Office line" : "Your private line", isAdmin ? "viking" : "ok")}${badge("Written record", "muted")}</div>
          <h1>${isAdmin ? "Reach the field. Keep the words." : "A straight line to the office."}</h1>
          <div class="lede">${isAdmin ? "Start a conversation with any sales associate or contractor, write down what it is about, and keep every reply in one thread. Nothing is deleted." : "The office can message you here about a job, a schedule, pay or paperwork. Your replies stay in the same thread, and nobody else sees it."}</div>
        </div>
        <div class="actions">${rowsMoreButton("messengerThreads")}${isAdmin ? `<a class="btn primary" href="#/messenger/new">${icon("plus")}Start a conversation</a>` : badge(`${threads.length} thread${threads.length === 1 ? "" : "s"}`, "muted")}</div>
      </div>

      <div class="messenger-layout">
        ${threadList(threads, active?.id || "", isAdmin)}
        ${wantNew ? newConversation(preset) : active ? threadPanel(active, isAdmin) : `<div class="card msg-panel">${emptyState("No conversation selected", isAdmin ? "Start a conversation with a sales associate or contractor." : "The office will open a thread with you soon.", isAdmin ? { icon: "chat", href: "#/messenger/new", label: "Start a conversation" } : { icon: "chat" })}</div>`}
      </div>`
    };
  }
  var handlers19 = {
    "msg-start": () => {
      if (get().role !== "admin") return toast("Office only", "Only the office can start a conversation.", "warn");
      const party = val("msg-party");
      const [type, ...rest] = party.split(":");
      const id = rest.join(":");
      const res = startThread({
        partyType: type,
        partyId: id,
        topic: val("msg-topic"),
        subject: val("msg-subject"),
        body: val("msg-body")
      });
      if (!res.ok) return toast("Conversation not started", res.error, "warn");
      toast("Conversation started", `${res.thread.partyName} \xB7 ${res.thread.id}`, "ok");
      location.hash = `#/messenger/${res.thread.id}`;
    },
    "msg-send": () => {
      const text = val("msg-body");
      const photo = msgPhoto;
      const res = sendMessage(val("msg-thread"), text, photo);
      if (!res.ok) return toast("Message not sent", res.error, "warn");
      msgPhoto = "";
      toast(photo && !String(text || "").trim() ? "Picture sent" : "Message sent", "It is saved in the conversation.", "ok");
    },
    "msg-photo-clear": () => {
      msgPhoto = "";
      haptic("tap");
    }
  };

