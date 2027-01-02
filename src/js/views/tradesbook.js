  // files/js/views/tradesbook.js
  /* TradeSbook — the crew board. Sales, partners and the office post the work, the
     pictures and the saves; everyone votes, everyone can see who voted, and every post
     and every photo takes comments. Work only, and nothing that drags the trade down. */
  var TS_TRADES = [
    { id: "roofing", label: "Roofing", tone: "tiger" },
    { id: "siding", label: "Siding", tone: "viking" },
    { id: "stone", label: "Stone", tone: "warn" },
    { id: "solar", label: "Solar", tone: "info" },
    { id: "safety", label: "Safety", tone: "ok" },
    { id: "tools", label: "Tools & tricks", tone: "muted" },
    { id: "wins", label: "Wins", tone: "tiger" }
  ];
  /* What kind of post it is: a site photo, a question to the crew, a tip, a win, a safety
     call. The kind drives the filter row and the chip on the card. */
  var TS_KINDS = [
    { id: "site", label: "Site photo", icon: "camera", hint: "The work, up there. Before, after or straight off the ladder." },
    { id: "question", label: "Question", icon: "chat", hint: "Ask the crews. Somebody on this board has already solved it." },
    { id: "tip", label: "Tip", icon: "bolt", hint: "The thing you would tell a first-year on his first roof." },
    { id: "win", label: "Win", icon: "star", hint: "Closed, approved, saved, signed \u2014 the one worth bragging on." },
    { id: "safety", label: "Safety call", icon: "shield", hint: "A stop-work, a near miss, a fix. The post that keeps a man off the ground." }
  ];
  var TS_RULES = [
    "Work only. A roof, a wall, a tool, a save, a crew, a safety call \u2014 if it would not help the next guy on a ladder, it belongs in a text, not here.",
    "No tearing anyone down. No customer names, no addresses, no photos of someone's house number, and no naming a competitor to bury them. Talk about the work, not the people.",
    "Keep it up. No swearing at people, no pile-ons, no doom. A hard day is fine to post \u2014 post what you did about it.",
    "Credit the crew. If you post someone else's work, tag them \u2014 @ their name and the board links it to their page.",
    "Selfies are welcome when you are on the job \u2014 hard hat, harness or a roof behind you. Not from the truck on the way to the bar."
  ];
  var TS_TIPS = [
    { t: "Nail the eave line first", d: "Snap a line a half inch above the fascia and keep every starter course to it. It is the one line a homeowner can see from the street." },
    { t: "Six nails, not four, in the wind zone", d: "Four nails is the mild-climate minimum. In Alberta's wind zone, follow the shingle manufacturer's six-nail pattern on the nail line \u2014 never high-nail." },
    { t: "Ice and water is a bend, not a strip", d: "Run it up the eave to at least 36 inches (900 mm) inside the interior face of the exterior wall. On a valley, the whole valley, both sides." },
    { t: "Chalk the wall before the first panel", d: "One level line at the top of the starter strip saves an afternoon of chasing a run out of the siding at the soffit." },
    { t: "Photograph the deck before you cover it", d: "Twenty seconds with the phone on every soft spot and every repair. That picture is the whole warranty argument two winters from now." },
    { t: "Keep the garage sweep in the truck", d: "Magnets out of the lawn before you roll. It is the cheapest five-star review in the trade." },
    { t: "Stage bundles on the ridge side", d: "Load the far side of the ridge and work back to the ladder. Nobody carries a bundle uphill all day." }
  ];
  var TS_PROMPTS = [
    "Post the save that got you out of trouble this week.",
    "Show the detail nobody else would have caught.",
    "What did the last homeowner ask that you had no answer for?",
    "Put up the worst deck you found before you covered it.",
    "Tag the hand who carried the job this week.",
    "What tool paid for itself in one day?"
  ];
  var TS_NEGATIVE = [
    "hate this", "garbage", "scam", "idiot", "stupid", "moron", "useless", "rip off", "ripoff",
    "screw them", "screwed us", "trash customer", "worst company", "boycott", "sue them", "they are thieves",
    "joke of a company", "what a joke", "this company sucks", "sucks", "bullshit", "shit", "sh*t", "fuck",
    "f*ck", "fck", "asshole", "a**hole", "bastard", "dumbass", "prick", "liars", "lying", "cheaters",
    "clowns", "incompetent", "pathetic", "lmfao", "lmao", "smh"
  ];
  var TS_WORK_WORDS = [
    "roof", "shingle", "eave", "fascia", "soffit", "siding", "stone", "solar", "panel", "nail",
    "deck", "flashing", "job", "site", "crew", "hail", "gutter", "insulation", "permit", "safety",
    "tool", "ladder", "scaffold", "estimate", "quote", "customer", "client", "valley", "ridge",
    "hip", "underlay", "membrane", "ice and water", "warranty", "inspection", "torch", "weld",
    "concrete", "drywall", "tarp", "bundle", "square", "install", "repair", "trim", "vent"
  ];
  var tsId = () => "TS-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  var tsAgo = (iso) => {
    const t = Date.parse(iso || "");
    if (!Number.isFinite(t)) return "just now";
    const mins = Math.max(0, Math.floor((Date.now() - t) / 6e4));
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins} min ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs} hr${hrs === 1 ? "" : "s"} ago`;
    const days = Math.floor(hrs / 24);
    if (days < 7) return `${days} day${days === 1 ? "" : "s"} ago`;
    return typeof fmtDate === "function" ? fmtDate(iso) : new Date(t).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "America/Edmonton" });
  };
  var tsRoleBadge = (role) => role === "admin"
    ? `<span class="badge tiger">Office</span>`
    : role === "sales"
      ? `<span class="badge viking">Sales</span>`
      : role === "worker"
        ? `<span class="badge muted">Crew</span>`
        : `<span class="badge ok">Partner</span>`;
  var tsInitials = (name) => String(name || "?").split(/\s+/).map((w) => w[0] || "").join("").slice(0, 2).toUpperCase();
  var tsAvatar = (name, role, big = false) => {
    const src = photoFor(name);
    if (src) return `<span class="ts-avatar photo ${esc(role || "sales")}${big ? " big" : ""}"><img src="${esc(src)}" alt="${esc(name)}" loading="lazy" decoding="async"></span>`;
    return `<span class="ts-avatar ${esc(role || "sales")}${big ? " big" : ""}" aria-hidden="true">${esc(tsInitials(name))}</span>`;
  };
  /* Everyone who can be followed: the sales associates out of the den, and the partner
     contractors off the roster. A name in a post is matched back to the roster so the
     click lands on that person's own page. */
  var tsRoster = () => {
    const s2 = get();
    const out = [];
    /* A partner cannot open the sales den, so sales staff are not offered as a
       follow link on a partner's TradeSbook; their posts still read normally. */
    if (!["contractor", "worker"].includes(s2.role)) (s2.roofing?.salesStaff || []).forEach((a) => {
      if (a?.name) out.push({ name: a.name, role: "sales", id: a.id, company: "Tiger Striped", kind: "sales", href: `#/sales-den/${a.id}` });
    });
    (s2.roofing?.contractors || []).forEach((c) => {
      if (c?.name) out.push({ name: c.name, role: "contractor", id: c.id, company: c.company || "Partner", kind: "contractor", href: `#/contractor/${c.id}` });
    });
    return out;
  };
  var tsPerson = (name) => {
    const key = String(name || "").trim().toLowerCase();
    if (!key) return null;
    return tsRoster().find((r) => String(r.name).trim().toLowerCase() === key) || null;
  };
  var tsPersonHtml = (name, role) => {
    const person = tsPerson(name);
    if (person) {
      return `<a class="ts-author-link" href="${esc(person.href)}" title="${person.kind === "contractor" ? "Open the partner's star card" : "Open their page in the sales den"}">${esc(name)}</a>`;
    }
    /* Not on the roster by name: still send the click to the right portal, so a partner's
       name opens the partner cards and a sales name opens the den. */
    if (role === "contractor") return `<a class="ts-author-link" href="#/contractors" title="Open the partner cards">${esc(name)}</a>`;
    if (role === "sales") return ["contractor", "worker"].includes(get().role) ? `<span class="ts-author-name">${esc(name)}</span>` : `<a class="ts-author-link" href="#/sales-den" title="Open the sales den">${esc(name)}</a>`;
    return `<span class="ts-author-name">${esc(name)}</span>`;
  };
  /* @Name in a post or a comment becomes a link to that person's page. */
  var tsMentionHtml = (text) => {
    let out = esc(text);
    tsRoster().map((r) => r.name).sort((a, b) => b.length - a.length).forEach((name) => {
      const person = tsPerson(name);
      if (!person) return;
      const token = `@${esc(name)}`;
      if (!out.includes(token)) return;
      out = out.split(token).join(`<a class="ts-mention" href="${esc(person.href)}">@${esc(name)}</a>`);
    });
    out = out.replace(/(^|[\s(])#([a-z0-9][a-z0-9_-]{1,24})/gi, (m, pre, tag) => `${pre}<button type="button" class="ts-hashtag" data-ts-hashtag="${String(tag).toLowerCase()}">#${tag}</button>`);
    return out.replace(/\n/g, "<br>");
  };
  var tsTradeOf = (id) => TS_TRADES.find((t) => t.id === id) || TS_TRADES[0];
  var tsKindOf = (id) => TS_KINDS.find((k) => k.id === id) || TS_KINDS[0];
  /* Posts written before the kinds existed still read right: the tag and a poll tell us
     what kind it was. */
  var tsKindFor = (p) => (p?.poll && (!p.kind || p.kind === "site")
    ? tsKindOf("question")
    : tsKindOf(p?.kind || (p?.tag === "safety" ? "safety" : p?.tag === "wins" ? "win" : p?.tag === "tools" ? "tip" : "site")));
  /* Photos saved by an earlier build point at the old .jpg files under ./photos/.
     Those are webp now, so the reader's stored post keeps working without a reset. */
  var OLD_PHOTO_EXT = "\\.jpe?g$";
  var tsPhotoSrc = (p) => {
    const src = p?.src || p?.data || "";
    return /^\.\/photos\//.test(src) ? src.replace(new RegExp(OLD_PHOTO_EXT, "i"), ".webp") : src;
  };
  var tsName = (v) => (typeof v === "string" ? v : v?.name || "");
  var tsMe = () => {
    const p = currentPersona();
    return { name: p.name || "Crew", role: p.key || get().role, company: p.company || "Tiger Striped" };
  };
  var tsSeedPosts = () => {
    const now = Date.now();
    const h = (n) => new Date(now - n * 36e5).toISOString();
    const m = (n) => new Date(now - n * 6e4).toISOString();
    return [
      {
        id: "TS-seed1",
        at: h(2.5),
        author: { name: "Dale Whitford", role: "contractor", company: "Whitford Roofing" },
        body: "Twenty-three square tear-off in McKenzie Towne, done in a day and a half. Two soft sheets by the chimney that were not on the quote \u2014 we decked them and sent the office the picture before covering.\n\nThe trick that saved us: staged every bundle on the ridge side, so the only carries were downhill.",
        tag: "roofing",
        kind: "site",
        onJob: true,
        photos: [{ src: "./photos/roof-crew.webp", caption: "Ridge line closed at 4:40 pm \u00b7 two nail guns, one crew" }],
        votes: { up: [{ name: "Marcus Bell", at: m(120) }, { name: "Tyler Okafor", at: m(110) }, { name: "Cody Beaudry", at: m(95) }, { name: "Sam Rousseau", at: m(60) }], down: [] },
        comments: [
          { id: "c1", at: m(80), author: { name: "Tyler Okafor", role: "contractor" }, body: "That ridge looks dead straight from the street. What did you run under the caps?", photo: null },
          { id: "c2", at: m(70), author: { name: "Dale Whitford", role: "contractor" }, body: "Ice and water the full ridge, then a 12 inch cap course. Nothing is moving up there.", photo: null }
        ]
      },
      {
        id: "TS-seed2",
        at: h(7),
        author: { name: "Rick Sandhu", role: "contractor", company: "Sandhu Siding" },
        body: "Charcoal vinyl on a 1970s bungalow in Airdrie. The wall was 3/4 inch out over twelve feet, so we furred it out before the first panel instead of chasing it at the soffit.\n\nLevel line chalked at the top of the starter strip. Whole wall went up square.",
        tag: "siding",
        kind: "site",
        onJob: true,
        photos: [{ src: "./photos/siding-wall.webp", caption: "Furred, chalked, and hung in one pass" }],
        votes: { up: [{ name: "Sam Rousseau", at: m(300) }, { name: "Marcus Bell", at: m(280) }], down: [{ name: "Cody Beaudry", at: m(240) }] },
        comments: [{ id: "c3", at: m(200), author: { name: "Marcus Bell", role: "sales" }, body: "Photos like this are why the next quote closes. Sending the homeowner the same shot at handover.", photo: null }]
      },
      {
        id: "TS-seed3",
        at: h(19),
        author: { name: "Tyler Okafor", role: "contractor", company: "Okafor Exteriors" },
        body: "Safety call worth posting: we stopped the roof at 10 am on Thursday. Wind came up over the ridge and the guys were walking a 9/12 with nothing under them.\n\nLost half a day. Nobody lost anything else. If the wind is pushing your hat around, it is pushing your feet too.",
        tag: "safety",
        kind: "safety",
        onJob: false,
        photos: [],
        votes: { up: [{ name: "Dale Whitford", at: m(900) }, { name: "Sam Rousseau", at: m(880) }, { name: "Rick Sandhu", at: m(860) }, { name: "Cody Beaudry", at: m(840) }, { name: "Marcus Bell", at: m(820) }], down: [] },
        comments: [{ id: "c4", at: m(800), author: { name: "Sam Rousseau", role: "admin" }, body: "That is the right call and it is on the record. Pinning this for the week.", photo: null }]
      },
      {
        id: "TS-seed4",
        at: h(30),
        author: { name: "Cody Beaudry", role: "sales", company: "Tiger Striped" },
        body: "My tailgate every morning. If the chalk box is not in the truck, the day is already wrong.",
        tag: "tools",
        kind: "site",
        onJob: true,
        photos: [{ src: "./photos/tailgate-tools.webp", caption: "Chalk, hose, gloves, coffee \u2014 in that order", selfie: false }],
        votes: { up: [{ name: "Dale Whitford", at: m(1400) }, { name: "Tyler Okafor", at: m(1380) }], down: [] },
        comments: []
      },
      {
        id: "TS-seed5",
        at: h(46),
        author: { name: "Sam Rousseau", role: "admin", company: "Tiger Striped" },
        body: "Win for the week: hail claim in Coventry Hills, adjuster approved the full deck replacement instead of the patch. The photo set from the inspection is what did it \u2014 eight shots, one soft spot, dated and filed.\n\nTake the pictures. Every single time.",
        tag: "wins",
        kind: "win",
        onJob: false,
        photos: [],
        votes: { up: [{ name: "Marcus Bell", at: m(2500) }, { name: "Rick Sandhu", at: m(2480) }, { name: "Cody Beaudry", at: m(2460) }], down: [] },
        comments: [
          { id: "c5", at: m(2400), author: { name: "Marcus Bell", role: "sales" }, body: "Same claim type came through this morning. Using that photo list.", photo: null }
        ]
      },
      {
        id: "TS-seed7",
        at: h(24 * 8 + 3),
        author: { name: "Tyler Okafor", role: "contractor", company: "Okafor Exteriors" },
        body: "Last week's save: homeowner had ice damning at the eave every February. Added two inches of venting at the soffit and sealed the warm-air leaks in the attic before we touched the roof. No call back yet.",
        tag: "roofing",
        kind: "tip",
        onJob: false,
        photos: [],
        votes: { up: [{ name: "Dale Whitford", at: h(24 * 8 + 1) }, { name: "Marcus Bell", at: h(24 * 8) }], down: [] },
        comments: [{ id: "c7", at: h(24 * 7 + 20), author: { name: "Rick Sandhu", role: "contractor" }, body: "Venting first every time. Sealing the attic is the part nobody quotes for.", photo: null }]
      },
      {
        id: "TS-seed8",
        at: h(24 * 10 + 6),
        author: { name: "Cody Beaudry", role: "contractor", company: "Beaudry Roofing" },
        body: "Twelve squares of siding stripped and re-hung on a 1970s bungalow in Airdrie. Found rot at the bottom course on the north wall \u2014 replaced the sheathing and flashed it properly instead of covering it.",
        tag: "siding",
        kind: "win",
        onJob: false,
        photos: [],
        votes: { up: [{ name: "Tyler Okafor", at: h(24 * 10 + 2) }], down: [] },
        comments: []
      },
      {
        id: "TS-seed9",
        at: h(24 * 13 + 4),
        author: { name: "Sam Rousseau", role: "contractor", company: "Rousseau Roofing" },
        body: "Safety call from a job in Okotoks: the homeowner's ladder was set on a deck that had frost on it at 7 am. We set our own on the ground, tied off, and told him why. Two minutes of explaining beats a fall.",
        tag: "safety",
        kind: "safety",
        onJob: false,
        photos: [],
        votes: { up: [{ name: "Dale Whitford", at: h(24 * 13) }, { name: "Cody Beaudry", at: h(24 * 12 + 22) }, { name: "Marcus Bell", at: h(24 * 12 + 18) }], down: [] },
        comments: []
      },
      {
        id: "TS-seed6",
        at: h(12),
        author: { name: "Marcus Bell", role: "sales", company: "Tiger Striped" },
        body: "Settling an argument on the tailgate. Alberta wind, a 6/12 gable, forty year shingles \u2014 what are you running on the ridge and why?",
        tag: "roofing",
        kind: "question",
        onJob: false,
        photos: [],
        votes: { up: [{ name: "Dale Whitford", at: m(500) }], down: [] },
        comments: [{ id: "c6", at: m(460), author: { name: "Dale Whitford", role: "contractor" }, body: "Hip and ridge with the sealed nail line, and I hand-seal the exposed ends in October. Cheap cap is where the callbacks live.", photo: null }],
        poll: {
          options: [
            { id: "p1", text: "Sealed hip & ridge, hand-sealed ends" },
            { id: "p2", text: "High profile cap, nails only" },
            { id: "p3", text: "Metal ridge vent every third course" }
          ],
          votes: { p1: [{ name: "Dale Whitford", at: m(480) }, { name: "Tyler Okafor", at: m(470) }, { name: "Rick Sandhu", at: m(450) }], p2: [{ name: "Cody Beaudry", at: m(430) }], p3: [] }
        }
      }
    ];
  };
  /* ---- stories: the shot on the shelf for twenty-four hours, then gone ---- */
  var TS_STORY_MS = 24 * 36e5;
  var TS_STORY_SECONDS = 6;
  var tsStorySrc = (s) => s?.src || s?.data || "";
  var tsStoryLeft = (s) => Math.max(0, Date.parse(s.expiresAt || "") - Date.now());
  var tsStoryLeftLabel = (s) => {
    const ms = tsStoryLeft(s);
    if (!ms) return "gone";
    const hrs = ms / 36e5;
    if (hrs >= 1) return `${Math.ceil(hrs)} h left`;
    return `${Math.max(1, Math.round(ms / 6e4))} min left`;
  };
  /* Two snaps on the shelf out of the box, so the row is not a blank space on the
     first visit. They run out on their own like every other story. */
  var tsSeedStories = () => {
    const now = Date.now();
    const at = (h) => new Date(now - h * 36e5).toISOString();
    const exp = (h) => new Date(now + h * 36e5).toISOString();
    return [
      {
        id: "TS-story1", at: at(3), expiresAt: exp(21),
        author: { name: "Dale Whitford", role: "contractor", company: "Whitford Roofing" },
        src: "./photos/roof-crew.webp",
        caption: "Ridge closed at 4:40. Two sheets decked under it before cover \u2014 picture sent to the office.",
        views: [{ name: "Marcus Bell", at: at(2.4) }, { name: "Tyler Okafor", at: at(2) }]
      },
      {
        id: "TS-story2", at: at(5), expiresAt: exp(19),
        author: { name: "Rick Sandhu", role: "contractor", company: "Sandhu Siding" },
        src: "./photos/siding-wall.webp",
        caption: "Wall furred and chalked. Starter course dead level, first panel on at 8.",
        views: []
      },
      {
        id: "TS-story3", at: at(1), expiresAt: exp(23),
        author: { name: "Cody Beaudry", role: "sales", company: "Tiger Striped" },
        src: "./photos/tailgate-tools.webp",
        caption: "Tailgate check before the first call. Chalk box, hose, gloves, coffee.",
        views: [{ name: "Dale Whitford", at: at(0.6) }]
      }
    ];
  };
  /* Only what is still inside its twenty-four hours. Anything past its time is
     dropped here, so it is gone from the row, the viewer and the saved board. */
  var tsStories = () => {
    const book = tsBook();
    const now = Date.now();
    const all = Array.isArray(book.stories) ? book.stories : [];
    const live = all.filter((s) => tsStorySrc(s) && Date.parse(s.expiresAt || "") > now);
    if (live.length !== all.length) {
      book.stories = live;
      save();
    }
    return live;
  };
  var tsStorySeenBy = (s) => (s.views || []).some((v) => tsName(v) === tsMe().name);
  /* One tile per person, newest snap first in the row: a name to tap, not a feed. */
  var tsStoryGroups = () => {
    const groups = /* @__PURE__ */ new Map();
    tsStories().forEach((s) => {
      const key = tsName(s.author) || "Crew";
      if (!groups.has(key)) groups.set(key, { name: key, role: s.author?.role, company: s.author?.company, items: [] });
      groups.get(key).items.push(s);
    });
    const out = [...groups.values()].map((g) => {
      g.items.sort((a, b) => Date.parse(a.at || "") - Date.parse(b.at || ""));
      g.newest = Date.parse(g.items[g.items.length - 1]?.at || "") || 0;
      g.unseen = g.items.filter((s) => !tsStorySeenBy(s)).length;
      return g;
    });
    out.sort((a, b) => (a.unseen ? 0 : 1) - (b.unseen ? 0 : 1) || b.newest - a.newest);
    return out;
  };
  var tsStoryBarHtml = (me) => {
    const groups = tsStoryGroups();
    const mine = groups.find((g) => g.name === me.name) || null;
    const others = groups.filter((g) => g.name !== me.name);
    const tile = (g) => {
      const item = g.items[g.items.length - 1];
      const pct = Math.max(3, Math.round((tsStoryLeft(item) / TS_STORY_MS) * 100));
      return `<button type="button" class="ts-story${g.unseen ? " fresh" : ""}" data-ts-story="${esc(g.name)}" title="Open ${esc(g.name)}\u2019s story \u2014 ${g.items.length} snap${g.items.length === 1 ? "" : "s"}, ${esc(tsStoryLeftLabel(item))}">
        <span class="ts-story-ring" style="--p:${pct}">${tsAvatar(g.name, g.role, true)}</span>
        <span class="ts-story-name">${esc(String(g.name).split(" ")[0])}</span>
        <span class="ts-story-time">${esc(tsStoryLeftLabel(item))}</span>
      </button>`;
    };
    return `<section class="card ts-stories" aria-label="Stories, gone in twenty-four hours">
      <div class="ts-stories-head">
        <div>
          <div class="ts-kicker">${icon("camera")}Stories \u00b7 gone in 24 hours</div>
          <p class="ts-stories-sub">One shot off the ladder or the tailgate. It sits at the front of the board for a day and then clears itself \u2014 no post to delete, no vote to tidy up.</p>
        </div>
        <button type="button" class="btn sm primary" data-ts-story-new>${icon("plus")}Add to your story</button>
      </div>
      <div class="ts-stories-row">
        ${mine
          ? tile(mine)
          : `<button type="button" class="ts-story ts-story-add" data-ts-story-new>
              <span class="ts-story-ring empty"><span class="ts-story-plus">${icon("plus")}</span></span>
              <span class="ts-story-name">Your story</span>
              <span class="ts-story-time">24 h</span>
            </button>`}
        ${others.length ? others.map(tile).join("") : `<div class="ts-stories-quiet">Nobody else has put a snap up today. Yours would be first on the row.</div>`}
      </div>
      ${tsStoryDraft.open ? tsStoryComposeHtml(me) : ""}
    </section>`;
  };
  var tsStoryComposeHtml = (me) => `<form class="ts-story-compose" data-ts-story-form>
    <div class="ts-story-compose-head">
      ${tsAvatar(me.name, me.role)}
      <div class="ts-story-compose-who"><b>Your story</b><span>${esc(me.name)} \u00b7 vanishes in 24 hours</span></div>
      <button type="button" class="ts-story-x" data-ts-story-cancel aria-label="Cancel">${icon("x")}</button>
    </div>
    ${tsStoryDraft.src ? `<div class="ts-story-preview"><img src="${esc(tsStoryDraft.src)}" alt="Your story picture" loading="lazy" decoding="async"></div>` : ""}
    <div class="ts-story-pick">
      <button type="button" class="btn sm ghost" data-ts-camera="story">${icon("camera")}Open camera</button>
      <label class="btn sm ghost photo-pick">${icon("camera")}${tsStoryDraft.src ? "Swap the picture" : "Pick a picture"}<input type="file" accept="image/*" hidden data-ts-story-photo></label>
    </div>
    <div class="ts-story-to">
      <label class="ts-story-to-opt${tsStoryDraft.to ? "" : " on"}"><input type="radio" name="to" value="" data-ts-story-to${tsStoryDraft.to ? "" : " checked"}> My story \u00b7 everyone</label>
      <label class="ts-story-to-opt${tsStoryDraft.to ? " on" : ""}"><input type="radio" name="to" value="one" data-ts-story-to${tsStoryDraft.to ? " checked" : ""}> One person \u00b7 opens once</label>
      ${tsStoryDraft.to ? `<select data-ts-story-person aria-label="Who gets the snap">${[tsMe().name, ...tsRoster().map((r) => r.name)].filter((n, i, a) => a.indexOf(n) === i && n !== tsMe().name).map((n) => `<option value="${esc(n)}"${n === tsStoryDraft.to ? " selected" : ""}>${esc(n)}</option>`).join("")}</select>` : ""}
    </div>
    <input type="text" maxlength="120" data-ts-story-caption value="${esc(tsStoryDraft.caption || "")}" placeholder="One line \u2014 ridge closed at 4:40, wall goes square" autocomplete="off">
    ${tsStoryDraft.warning ? `<div class="ts-story-warn">${icon("alert")}${esc(tsStoryDraft.warning)}</div>` : ""}
    <button class="btn primary" type="submit">${icon("send")}Put it on your story</button>
  </form>`;
  var tsStoryView = () => {
    if (!tsStoryOpen) return null;
    const g = tsStoryGroups().find((x) => x.name === tsStoryOpen.name);
    if (!g || !g.items.length) return null;
    const index = Math.min(Math.max(0, tsStoryOpen.index), g.items.length - 1);
    return { group: g, index, item: g.items[index] };
  };
  var tsStoryIsMine = (item) => tsName(item.author) === tsMe().name;
  var tsStoryReplies = (item) => (Array.isArray(item.replies) ? item.replies : []);
  var tsStoryRepliesHtml = (view) => {
    const replies = tsStoryReplies(view.item);
    if (!tsStoryIsMine(view.item)) return "";
    return `<div class="ts-story-panel ts-story-replies">
      <div class="ts-story-replies-head">${icon("chat")}Replies${replies.length ? ` \u00b7 ${replies.length}` : ""}</div>
      ${replies.length
        ? replies.map((r) => `<div class="ts-story-reply-row"><b>${esc(tsName(r.author))}</b><span>${esc(r.body)}</span><i>${esc(tsAgo(r.at))}</i></div>`).join("")
        : `<div class="ts-story-replies-quiet">No replies yet. A reply lands here, under the snip it answers.</div>`}
    </div>`;
  };
  var tsStoryWhoHtml = (view) => {
    if (!tsStoryWho) return "";
    const seen = (view.item.views || []).map((v) => ({ name: tsName(v), at: v.at }));
    return `<div class="ts-story-panel ts-story-who">
      <div class="ts-story-replies-head">${icon("eye")}Watched by ${seen.length}</div>
      ${seen.length
        ? seen.map((v) => `<div class="ts-story-who-row">${tsAvatar(v.name, tsPerson(v.name)?.role || "sales")}<b>${tsPersonHtml(v.name, tsPerson(v.name)?.role)}</b><i>${esc(tsAgo(v.at))}</i></div>`).join("")
        : `<div class="ts-story-replies-quiet">Nobody yet.</div>`}
    </div>`;
  };
  var TS_REACTS = ["\uD83D\uDD25", "\u2764\uFE0F", "\uD83D\uDE02", "\uD83D\uDC4F", "\uD83D\uDE2E"];
  var tsReactsHtml = (kind, id, name) => `<div class="ts-reacts" role="group" aria-label="Quick reaction">
    <span class="ts-reacts-label">${icon("spark")}Quick reaction \u00b7 only ${esc(String(name || "they").split(" ")[0])} sees it</span>
    <div class="ts-reacts-row">${TS_REACTS.map((e) => `<button type="button" class="ts-react" data-ts-react="${e}" data-ts-react-kind="${kind}" data-ts-react-id="${esc(id)}" aria-label="React with ${e}">${e}</button>`).join("")}</div>
  </div>`;
  var tsStoryReactsHtml = (view) => {
    const rs = Array.isArray(view.item.reactions) ? view.item.reactions : [];
    if (!tsStoryIsMine(view.item) || !rs.length) return "";
    return `<div class="ts-story-panel ts-story-who ts-story-react-list">
      <div class="ts-story-replies-head">${icon("spark")}Reactions \u00b7 ${rs.length}</div>
      ${rs.slice(-6).reverse().map((r) => `<div class="ts-story-who-row">${tsAvatar(tsName(r.author), r.author?.role || "sales")}<b>${tsPersonHtml(tsName(r.author), r.author?.role)}</b><span class="ts-react-emoji">${esc(r.emoji)}</span><i>${esc(tsAgo(r.at))}</i></div>`).join("")}
    </div>`;
  };
  var tsStoryViewerHtml = () => {
    const view = tsStoryView();
    if (!view) return "";
    const { group, index, item } = view;
    const seen = (item.views || []).map((v) => tsName(v)).filter(Boolean);
    return `<div class="ts-story-view" role="dialog" aria-modal="true" aria-label="${esc(group.name)}\u2019s story">
      <div class="ts-story-bars" aria-hidden="true">
        ${group.items.map((s, i) => `<span class="ts-story-bar${i < index ? " done" : i === index ? " now" : ""}"><i class="ts-story-fill"></i></span>`).join("")}
      </div>
      <div class="ts-story-top">
        ${tsAvatar(group.name, group.role)}
        <div class="ts-story-top-main"><b>${tsPersonHtml(group.name, group.role)}</b><span>${esc(tsStoryLeftLabel(item))}${item.author?.company ? ` \u00b7 ${esc(item.author.company)}` : ""}</span></div>
        <button type="button" class="ts-story-x" data-ts-story-close aria-label="Close">${icon("x")}</button>
      </div>
      <button type="button" class="ts-story-hit prev" data-ts-story-prev aria-label="Previous snap"></button>
      <button type="button" class="ts-story-hit next" data-ts-story-next aria-label="Next snap"></button>
      <img class="ts-story-img" src="${esc(tsStorySrc(item))}" alt="${esc(item.caption || "Story picture")}" loading="lazy" decoding="async">
      ${item.caption ? `<div class="ts-story-cap">${esc(item.caption)}</div>` : ""}
      ${tsStoryIsMine(item) ? `${tsStoryWhoHtml(view)}${tsStoryReactsHtml(view)}${tsStoryRepliesHtml(view)}` : ""}
      <div class="ts-story-foot">
        ${tsStoryIsMine(item)
          ? `<button type="button" class="ts-story-seen${tsStoryWho ? " on" : ""}" data-ts-story-who aria-pressed="${tsStoryWho}">${icon("eye")}${seen.length ? `Seen by ${seen.length}` : "Nobody has seen it yet"}</button>`
          : `<span class="ts-story-seen-static">${icon("eye")}${seen.length ? `Seen by ${seen.length}` : "Nobody has seen it yet"}</span>`}
        <span class="ts-story-foot-sep"></span>${icon("clock")}Gone in 24 hours
        ${tsStoryIsMine(item) ? `<button type="button" class="ts-story-remove" data-ts-story-remove="${esc(item.id)}">${icon("x")}Take it down</button>` : ""}
      </div>
      ${tsStoryIsMine(item) ? "" : `${tsReactsHtml("story", item.id, group.name)}<form class="ts-story-reply" data-ts-story-reply="${esc(item.id)}">
        <input name="body" type="text" maxlength="140" placeholder="Reply to ${esc(String(group.name).split(" ")[0])}" autocomplete="off">
        <button class="btn sm primary" type="submit">${icon("send")}Send</button>
      </form>`}
    </div>`;
  };
  /* ---- direct snaps: sent to one person, opened once, then gone ---- */
  var TS_SNAP_MS = 24 * 36e5;
  var tsSnapSrc = (s) => s?.src || "";
  var tsSnaps = () => {
    const book = tsBook();
    if (!book.snapsSeeded) {
      /* One snap waiting the first time, so the red ring means something instead of
         an empty shelf. It is a demo snap from the seed crew, and it opens once
         like every other. */
      book.snaps = [...(Array.isArray(book.snaps) ? book.snaps : []), {
        id: "TS-snap1",
        at: new Date(Date.now() - 40 * 6e4).toISOString(),
        from: { name: "Dale Whitford", role: "contractor", company: "Whitford Roofing" },
        to: tsMe().name,
        src: "./photos/roof-crew.webp",
        caption: "Before you cover it \u2014 this is the deck I was telling you about.",
        openedAt: null
      }];
      book.snapsSeeded = true;
      save();
    }
    const all = Array.isArray(book.snaps) ? book.snaps : [];
    const now = Date.now();
    /* Both sides of a snap age out after a day, so the tray never fills up. */
    const live = all.filter((x) => tsSnapSrc(x) && Date.parse(x.at || "") > now - TS_SNAP_MS);
    if (live.length !== all.length) {
      book.snaps = live;
      save();
    }
    return live;
  };
  var tsSnapsInbox = (me) => tsSnaps().filter((x) => String(x.to || "").toLowerCase() === me.name.toLowerCase() && !x.openedAt);
  var tsSnapsSent = (me) => tsSnaps().filter((x) => tsName(x.from) === me.name);
  /* Answer a snip from the tray without spending the one look. */
  var tsSnapQuickFormHtml = (waiting) => {
    const snap = waiting.find((x) => x.id === tsSnapQuick);
    if (!snap) return "";
    return `<form class="ts-snap-quick-form" data-ts-snap-quick="${esc(snap.id)}">
      <input name="text" type="text" maxlength="140" autocomplete="off" value="${esc(tsSnapQuickText)}" placeholder="Reply to ${esc(String(tsName(snap.from)).split(" ")[0])} without opening it" aria-label="Quick reply">
      <button class="btn sm primary" type="submit">${icon("send")}Send</button>
      <button type="button" class="btn sm ghost" data-ts-snap-quick-cancel>Close</button>
      <span class="ts-snap-quick-note">${icon("eye")}The snip stays shut \u2014 you keep your one look.</span>
    </form>`;
  };
  var tsSnapTrayHtml = (me) => {
    const got = tsSnapsInbox(me);
    const sent = tsSnapsSent(me);
    if (!got.length && !sent.length) return "";
    return `<section class="card ts-snaps" aria-label="Direct snips">
      <div class="ts-stories-head">
        <div>
          <div class="ts-kicker">${icon("send")}Snips \u00b7 one person, opened once</div>
          <p class="ts-stories-sub">Sent straight to you. Open it and it is gone \u2014 no post, no copy sitting on the board.</p>
        </div>
        <span class="ts-snap-count">${got.length ? `${got.length} waiting` : "Nothing waiting"}</span>
      </div>
      <div class="ts-stories-row">
        ${got.length ? got.map((x) => `<div class="ts-snap-wait">
          <button type="button" class="ts-story ts-snap-fresh" data-ts-snap="${esc(x.id)}" title="Open the snip from ${esc(tsName(x.from))}">
            <span class="ts-story-ring snap">${tsAvatar(tsName(x.from), x.from?.role, true)}</span>
            <span class="ts-story-name">${esc(String(tsName(x.from) || "Crew").split(" ")[0])}</span>
            <span class="ts-story-time">${esc(tsAgo(x.at))}</span>
          </button>
          <button type="button" class="ts-snap-quick${tsSnapQuick === x.id ? " on" : ""}" data-ts-snap-quick-open="${esc(x.id)}" title="Reply without opening it">${icon("chat")}Reply</button>
        </div>`).join("") : `<div class="ts-stories-quiet">Nothing waiting for you. A snip lands here as a red ring and opens once.</div>`}
      </div>
      ${tsSnapQuickFormHtml(got)}
      ${sent.length ? `<div class="ts-snaps-sent">
        <div class="ts-snaps-sent-head">${icon("send")}Sent by you</div>
        ${sent.map((x) => {
          const said = Array.isArray(x.replies) ? x.replies : [];
          const last = said[said.length - 1];
          const reacts = Array.isArray(x.reactions) ? x.reactions : [];
          const lastReact = reacts[reacts.length - 1];
          return `<div class="ts-snaps-sent-row">
          <span class="ts-snaps-who">${tsAvatar(String(x.to), "sales")}<b>${esc(x.to)}</b></span>
          <span>${x.openedAt ? `${icon("eye")}Watched ${esc(tsAgo(x.openedAt))}` : `${icon("clock")}Not watched yet`}</span>
        </div>
        ${last ? `<div class="ts-snaps-sent-reply">${icon("inbox")}<span><b>${esc(tsName(last.author))}</b> ${esc(last.body)}</span><i>${esc(tsAgo(last.at))}</i></div>` : ""}
        ${lastReact ? `<div class="ts-snaps-sent-reply ts-snaps-sent-react"><span class="ts-react-emoji">${esc(lastReact.emoji)}</span><span><b>${esc(tsName(lastReact.author))}</b> reacted${reacts.length > 1 ? ` \u00b7 ${reacts.length} reactions` : ""}</span><i>${esc(tsAgo(lastReact.at))}</i></div>` : ""}`;
        }).join("")}
      </div>` : ""}
    </section>`;
  };
  var tsSnapViewerHtml = (me) => {
    const snap = tsSnaps().find((x) => x.id === tsSnapOpen);
    if (!snap || String(snap.to || "").toLowerCase() !== me.name.toLowerCase()) return "";
    return `<div class="ts-story-view ts-snap-view" role="dialog" aria-modal="true" aria-label="Snip from ${esc(tsName(snap.from))}">
      <div class="ts-story-top">
        ${tsAvatar(tsName(snap.from), snap.from?.role)}
        <div class="ts-story-top-main"><b>${tsPersonHtml(tsName(snap.from), snap.from?.role)}</b><span>${esc(tsAgo(snap.at))} \u00b7 opens once</span></div>
        <button type="button" class="ts-story-x" data-ts-snap-close aria-label="Close">${icon("x")}</button>
      </div>
      <img class="ts-story-img" src="${esc(tsSnapSrc(snap))}" alt="${esc(snap.caption || "Snip")}" loading="lazy" decoding="async">
      ${snap.caption ? `<div class="ts-story-cap">${esc(snap.caption)}</div>` : ""}
      ${tsReactsHtml("snip", snap.id, tsName(snap.from))}
      <form class="ts-snap-reply" data-ts-snap-reply="${esc(snap.id)}">
        <input name="text" type="text" maxlength="140" autocomplete="off" aria-label="Reply to this snip" placeholder="Reply to ${esc(String(tsName(snap.from)).split(" ")[0])}">
        <button class="btn sm primary" type="submit">${icon("send")}Reply</button>
      </form>
      <div class="ts-story-foot">${icon("eye")}This is the only look \u2014 close it and it is gone<button type="button" class="ts-story-remove" data-ts-snap-close>${icon("x")}Close</button></div>
    </div>`;
  };
  var tsSnapOpenSnap = (id) => {
    tsSnapOpen = id;
    tsStoryUnmount();
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    requestAnimationFrame(() => {
      const viewer = document.querySelector(".ts-page .ts-snap-view");
      if (viewer && viewer.parentElement !== document.body) document.body.appendChild(viewer);
    });
  };
  var tsSnapClose = () => {
    const snap = tsSnaps().find((x) => x.id === tsSnapOpen);
    if (snap) {
      snap.openedAt = (/* @__PURE__ */ new Date()).toISOString();
      save();
    }
    tsSnapOpen = null;
    tsPaint();
    toast("Snip closed", "It is gone now. A snip opens once \u2014 that is the point of it.", "ok");
  };
  var tsStoryStop = () => {
    if (tsStoryTimer) {
      clearTimeout(tsStoryTimer);
      tsStoryTimer = null;
    }
  };
  var tsStoryMark = () => {
    const view = tsStoryView();
    if (!view) return;
    const me = tsMe();
    const item = view.item;
    item.views = Array.isArray(item.views) ? item.views : [];
    if (!item.views.some((v) => tsName(v) === me.name)) {
      item.views.push({ name: me.name, at: (/* @__PURE__ */ new Date()).toISOString() });
      save();
    }
  };
  var tsStoryRun = () => {
    tsStoryStop();
    if (!tsStoryOpen) return;
    tsStoryDeadline = Date.now() + TS_STORY_SECONDS * 1000;
    tsStoryLeftMs = TS_STORY_SECONDS * 1000;
    tsStoryTimer = setTimeout(() => tsStoryStep(1), tsStoryLeftMs);
  };
  /* Hold the picture and the snap waits for you, like a thumb on the screen. */
  var tsStoryPause = () => {
    if (!tsStoryOpen || !tsStoryTimer) return;
    tsStoryStop();
    tsStoryLeftMs = Math.max(400, tsStoryDeadline - Date.now());
    document.querySelector(".ts-story-view")?.classList.add("paused");
  };
  var tsStoryResume = () => {
    if (!tsStoryOpen) return;
    document.querySelector(".ts-story-view")?.classList.remove("paused");
    if (tsStoryTimer) return;
    tsStoryDeadline = Date.now() + tsStoryLeftMs;
    tsStoryTimer = setTimeout(() => tsStoryStep(1), tsStoryLeftMs);
  };
  var tsStoryBegin = (name, index, order) => {
    /* The row re-sorts once a story is watched, so the run order is frozen here:
       watching snap one must take you to snap two, not to the back of the row. */
    tsStoryOpen = {
      name,
      index: Math.max(0, index || 0),
      order: Array.isArray(order) && order.length ? order : tsStoryGroups().map((g) => g.name)
    };
    tsStoryMark();
    tsPaint();
    tsStoryRun();
  };
  var tsStoryStep = (dir) => {
    if (!tsOnPage()) {
      tsStoryOpen = null;
      tsStoryStop();
      return;
    }
    if (!tsStoryOpen) return;
    const groups = tsStoryGroups();
    const order = Array.isArray(tsStoryOpen.order) && tsStoryOpen.order.length ? tsStoryOpen.order : groups.map((x) => x.name);
    const gi = order.indexOf(tsStoryOpen.name);
    const g = groups.find((x) => x.name === tsStoryOpen.name);
    if (!g) {
      tsStoryOpen = null;
      tsStoryStop();
      tsPaint();
      return;
    }
    const next = tsStoryOpen.index + dir;
    if (next >= g.items.length) {
      const afterName = order[gi + 1];
      const after = groups.find((x) => x.name === afterName);
      if (after) return tsStoryBegin(after.name, 0, order);
      tsStoryOpen = null;
      tsStoryStop();
      tsPaint();
      return;
    }
    tsStoryBegin(tsStoryOpen.name, Math.max(0, next));
  };
  /* Your own snap comes down when you say so, before the twenty-four hours are up. */
  var tsStoryRemove = (id) => {
    const book = tsBook();
    const name = tsStoryOpen?.name;
    const index = tsStoryOpen?.index || 0;
    const order = tsStoryOpen?.order;
    book.stories = (book.stories || []).filter((x) => x.id !== id);
    save();
    const left = tsStoryGroups().find((g) => g.name === name);
    if (left && left.items.length) {
      tsStoryOpen = { name, index: Math.min(index, left.items.length - 1), order };
      tsPaint();
      tsStoryRun();
    } else {
      tsStoryOpen = null;
      tsStoryStop();
      tsPaint();
    }
    toast("Story taken down", "That snap is off the shelf \u2014 the rest of the twenty-four hours does not matter now.", "ok");
  };
  var tsStoryClose = () => {
    tsStoryOpen = null;
    tsStoryStop();
    tsPaint();
  };
  var tsBook = () => {
    const s2 = get();
    if (!s2.tradesbook || !Array.isArray(s2.tradesbook.posts)) {
      s2.tradesbook = { posts: tsSeedPosts(), rulesAck: {}, filter: "hot", q: "" };
      save();
    }
    const book = s2.tradesbook;
    if (!Array.isArray(book.posts)) book.posts = [];
    book.rulesAck = book.rulesAck || {};
    book.follows = book.follows || {};
    book.followedAt = book.followedAt || {};
    book.saved = book.saved || {};
    book.seen = book.seen || {};
    book.q = book.q || "";
    if (!Array.isArray(book.stories)) book.stories = tsSeedStories();
    if (!Array.isArray(book.snaps)) book.snaps = [];
    /* The seed posts go up with a tag on them, so the tag row on the board has
       something real in it the first time it is opened. */
    if (!book.tagsSeeded) {
      const tagFor = { roofing: "roofing", siding: "siding", stone: "stone", solar: "solar", safety: "safety", tools: "tools", wins: "wins" };
      (book.posts || []).forEach((p) => {
        if (!/^TS-seed/.test(String(p.id || ""))) return;
        if (/#[a-z0-9]/i.test(String(p.body || ""))) return;
        p.body = `${p.body}\n\n#${tagFor[p.tag] || "trades"}`;
      });
      book.tagsSeeded = true;
      save();
    }
    return book;
  };
  var tsFollows = () => {
    const book = tsBook();
    const key = tsMe().name;
    if (!Array.isArray(book.follows[key])) book.follows[key] = [];
    return book.follows[key];
  };
  var tsFollowing = (name) => tsFollows().some((n) => String(n).trim().toLowerCase() === String(name || "").trim().toLowerCase());
  var tsFollowerCount = (name) => Object.values(tsBook().follows || {}).filter((list) => (list || []).some((n) => String(n).trim().toLowerCase() === String(name || "").trim().toLowerCase())).length;
  var tsFollowBtn = (name) => {
    if (String(name).trim().toLowerCase() === tsMe().name.trim().toLowerCase()) return "";
    const on = tsFollowing(name);
    return `<button type="button" class="ts-follow${on ? " on" : ""}" data-ts-follow="${esc(name)}" aria-pressed="${on}">${on ? `${icon("check")}Following` : `${icon("plus")}Follow`}</button>`;
  };
  var tsSavedList = () => {
    const book = tsBook();
    const key = tsMe().name;
    if (!Array.isArray(book.saved[key])) book.saved[key] = [];
    return book.saved[key];
  };
  var tsIsSaved = (id) => tsSavedList().includes(id);
  /* ---- the policy: work only, and nothing that drags the trade down ---- */
  var tsPolicy = (body, draft) => {
    const text = String(body || "").trim();
    const low = text.toLowerCase();
    if (text.length < 12) return { ok: false, title: "Say a bit more", msg: "A line or two so the next guy knows what he is looking at. What did you build, what went right, what would you do again?" };
    const foul = TS_NEGATIVE.find((w) => low.includes(w));
    if (foul) return { ok: false, title: "Keep it about the work", msg: "This board is for the trade, not for burying people. Rewrite it so it names the problem and the fix, not the person. That is the version worth keeping." };
    if (/\b\d{1,5}\s+[a-z][a-z'.-]*\s+(st|street|ave|avenue|rd|road|cres|crescent|dr|drive|way|blvd|boulevard|ln|lane|pl|place|close|heights|mews)\b/i.test(low)) {
      return { ok: false, title: "Leave the address off", msg: "Block the house number and the street. Post the work, not someone's front door \u2014 a picture of a home is enough for the crew to know the job." };
    }
    const hasWorkWord = TS_WORK_WORDS.some((w) => low.includes(w)) || (draft.poll || []).filter(Boolean).length >= 2;
    if (!draft.onJob && !(draft.photos || []).length && !hasWorkWord) {
      return { ok: false, title: "Work only", msg: "TradeSbook is a work feed. Write about the job, the wall, the tool or the save \u2014 or add the picture and tick On the job. Nothing else belongs on this board." };
    }
    return { ok: true };
  };
  /* ---- cred, badges and the boards down the side ---- */
  /* What one post is worth on the ladder, and what a person earned inside a window. */
  var tsPostPoints = (p) => 10 + (p.photos || []).length * 5 + (p.poll ? 4 : 0) + (p.votes?.up || []).filter((v) => tsName(v) !== tsName(p.author)).length;
  var tsScoreIn = (posts, name, from, to) => {
    let score = 0;
    (posts || []).forEach((p) => {
      const age = tsDaysAgo(p.at);
      if (age < from || age >= to) return;
      if (tsName(p.author) === name) score += tsPostPoints(p);
      (p.comments || []).forEach((c) => {
        if (tsName(c.author) === name) score += 2;
      });
      if (p.answered?.by === name) score += 6;
    });
    return score;
  };
  var tsBadges = (posts, name) => {
    const mine = posts.filter((p) => tsName(p.author) === name);
    const photos = mine.reduce((n4, p) => n4 + (p.photos || []).length, 0);
    const comments = posts.reduce((n4, p) => n4 + (p.comments || []).filter((c) => tsName(c.author) === name).length, 0);
    const up = mine.reduce((n4, p) => n4 + (p.votes?.up || []).filter((v) => tsName(v) !== name).length, 0);
    const days = new Set(mine.map((p) => isoDate(p.at)).filter(Boolean)).size;
    const list = [];
    if (mine.length) list.push({ label: "First post", icon: "star" });
    if (photos >= 3) list.push({ label: "Sharpshooter", icon: "camera" });
    if (comments >= 3) list.push({ label: "Crew builder", icon: "chat" });
    if (mine.some((p) => tsKindFor(p).id === "safety")) list.push({ label: "Safety first", icon: "shield" });
    if (mine.some((p) => p.poll)) list.push({ label: "Asked the board", icon: "chat" });
    if (posts.some((p) => p.answered?.by === name)) list.push({ label: "Answered a question", icon: "check" });
    if (up >= 5) list.push({ label: "Well liked", icon: "check" });
    if (days >= 3) list.push({ label: "Three days running", icon: "bolt" });
    return list;
  };
  var tsScore = (p) => (p.votes?.up || []).length - (p.votes?.down || []).length;
  var tsHot = (p) => {
    const hours = Math.max(0.5, (Date.now() - Date.parse(p.at || "")) / 36e5);
    return tsScore(p) * 2 + (p.comments || []).length * 1.5 + (p.photos || []).length * 2 + (p.poll ? 3 : 0) - hours * 0.5;
  };
  var tsBoostActive = (p) => Boolean(p && p.boost && Date.parse(p.boost.until || "") > Date.now());
  var tsBoostCostFor = (s2 = get()) => {
    const base = XP_TRADESBOOK_BOOST.cost;
    const off = typeof PREM_TRADESBOOK_BOOST_OFF === "number" ? PREM_TRADESBOOK_BOOST_OFF : 0.5;
    return typeof premiumIsActive === "function" && premiumIsActive(s2) ? Math.round(base * (1 - off)) : base;
  };
  var tsDaysAgo = (iso) => Math.max(0, (Date.now() - Date.parse(iso || "")) / 864e5);
  /* ---- polls ---- */
  var tsPollVotes = (p) => p.poll?.options?.reduce((n4, o) => n4 + (p.poll.votes?.[o.id] || []).length, 0) || 0;
  var tsMyPollVote = (p) => {
    const me = tsMe().name;
    return (p.poll?.options || []).find((o) => (p.poll.votes?.[o.id] || []).some((v) => tsName(v) === me))?.id || "";
  };
  var tsPollHtml = (p) => {
    if (!p.poll?.options?.length) return "";
    const total = tsPollVotes(p);
    const mine = tsMyPollVote(p);
    return `<div class="ts-poll">
      ${p.poll.options.map((o) => {
        const voters = p.poll.votes?.[o.id] || [];
        const pct = total ? Math.round(voters.length / total * 100) : 0;
        return `<button type="button" class="ts-poll-opt${mine === o.id ? " mine" : ""}" data-ts-poll-vote="${esc(o.id)}" data-ts-post-id="${esc(p.id)}" aria-pressed="${mine === o.id}">
          <span class="ts-poll-bar" style="width:${pct}%"></span>
          <span class="ts-poll-text">${esc(o.text)}</span>
          <span class="ts-poll-num">${voters.length}${total ? ` \u00b7 ${pct}%` : ""}</span>
        </button>`;
      }).join("")}
      <div class="ts-poll-foot">${total} vote${total === 1 ? "" : "s"}${mine ? " \u00b7 tap your pick again to take it back" : " \u00b7 tap one"}${total ? ` \u00b7 ${p.poll.options.map((o) => {
        const voters = (p.poll.votes?.[o.id] || []).map((v) => tsName(v));
        return voters.length ? `${voters.join(", ")}` : "";
      }).filter(Boolean).join(" \u00b7 ")}` : ""}</div>
    </div>`;
  };
  /* ---- the pieces of a post ---- */
  var tsPhotoComments = (p, index) => (p.comments || []).filter((c) => c.photo != null && Number(c.photo) === index);
  var tsPhotosHtml = (p) => {
    const photos = p.photos || [];
    if (!photos.length) return "";
    return `<div class="ts-photos${photos.length > 1 ? " many" : ""}">${photos.map((ph, i) => {
      const src = tsPhotoSrc(ph);
      const said = tsPhotoComments(p, i);
      return `<figure class="ts-photo">
        <button type="button" class="ts-photo-open" data-ts-lightbox="${i}" data-ts-post-id="${esc(p.id)}" aria-label="Open the picture full size">
          <img src="${esc(src)}" alt="${esc(ph.caption || "Job photo")}" loading="lazy" decoding="async">
          <span class="ts-photo-zoom">${icon("search")}Full size</span>
        </button>
        ${ph.selfie ? `<span class="ts-selfie-tag">On-the-job selfie</span>` : ""}
        <figcaption>
          <span class="ts-cap">${esc(ph.caption || "On the job")}</span>
          <span class="ts-photo-tools">
            <button type="button" class="ts-link" data-ts-comment-photo="${i}" data-ts-post-id="${esc(p.id)}">${said.length ? `${said.length} comment${said.length === 1 ? "" : "s"}` : "Comment"}</button>
          </span>
        </figcaption>
        ${said.length ? `<div class="ts-photo-comments">${said.map((c) => `<div class="ts-mini-comment"><b>${tsPersonHtml(tsName(c.author), c.author?.role)}</b> ${esc(c.body)}</div>`).join("")}</div>` : ""}
      </figure>`;
    }).join("")}</div>`;
  };
  var tsVotersHtml = (p, open) => {
    if (!open) return "";
    const up = (p.votes?.up || []).map((v) => tsName(v));
    const down = (p.votes?.down || []).map((v) => tsName(v));
    return `<div class="ts-voters">
      <div><span class="ts-vote-head up">Up</span>${up.length ? up.map((n) => {
        const person = tsPerson(n);
        return person ? `<a class="ts-voter link" href="${esc(person.href)}">${esc(n)}</a>` : `<span class="ts-voter">${esc(n)}</span>`;
      }).join("") : `<span class="ts-voter muted">Nobody yet</span>`}</div>
      <div><span class="ts-vote-head down">Down</span>${down.length ? down.map((n) => {
        const person = tsPerson(n);
        return person ? `<a class="ts-voter link" href="${esc(person.href)}">${esc(n)}</a>` : `<span class="ts-voter">${esc(n)}</span>`;
      }).join("") : `<span class="ts-voter muted">Nobody yet</span>`}</div>
    </div>`;
  };
  var tsCommentListHtml = (p) => {
    const rows = (p.comments || []).map((c, i) => ({ c, i })).filter((x) => x.c.photo == null);
    if (!rows.length) return `<div class="ts-no-comments">No comments yet \u2014 be the first to say something useful.</div>`;
    const canMark = tsKindFor(p).id === "question" && tsName(p.author) === tsMe().name;
    return `<div class="ts-comments">${rows.map(({ c, i }) => {
      const cid = c.id || `i${i}`;
      const accepted = Boolean(p.answered) && p.answered.commentId === cid;
      return `<div class="ts-comment${accepted ? " answered" : ""}">
      ${tsAvatar(tsName(c.author), c.author?.role)}
      <div class="ts-comment-body">
        <div class="ts-comment-head"><b>${tsPersonHtml(tsName(c.author), c.author?.role)}</b>${tsRoleBadge(c.author?.role)}${tsFollowBtn(tsName(c.author))}<span class="ts-time">${esc(tsAgo(c.at))}</span>${accepted
          ? `<button type="button" class="ts-answer-chip" data-ts-accept="${esc(p.id)}" data-ts-comment-id="${esc(cid)}" title="Take the answer back">${icon("check")}Answer${canMark ? ` ${icon("x")}` : ""}</button>`
          : canMark ? `<button type="button" class="ts-answer-btn" data-ts-accept="${esc(p.id)}" data-ts-comment-id="${esc(cid)}">${icon("check")}This answered it</button>` : ""}</div>
        <div class="ts-comment-text">${tsMentionHtml(c.body)}</div>
      </div>
    </div>`;
    }).join("")}</div>`;
  };
  var tsPostHtml = (p, me, ui) => {
    const trade = tsTradeOf(p.tag);
    const kind = tsKindFor(p);
    const mine = tsName(p.author) === me.name;
    const up = (p.votes?.up || []).length;
    const down = (p.votes?.down || []).length;
    const myUp = (p.votes?.up || []).some((v) => tsName(v) === me.name);
    const myDown = (p.votes?.down || []).some((v) => tsName(v) === me.name);
    const photoCount = (p.photos || []).length;
    const comments = (p.comments || []).length;
    const open = ui.openComments.has(p.id);
    const job = p.jobId ? workOrderById(p.jobId) : null;
    const boosted = tsBoostActive(p);
    return `<article class="ts-post${boosted ? " ts-boosted" : ""}" id="post-${esc(p.id)}" data-boosted="${boosted ? "1" : "0"}">
      <div class="ts-vote-rail">
        <button type="button" class="ts-vote up${myUp ? " on" : ""}" data-ts-vote="up" data-ts-post-id="${esc(p.id)}" aria-label="Upvote" aria-pressed="${myUp}">${icon("plus")}<span>${up}</span></button>
        <button type="button" class="ts-vote down${myDown ? " on" : ""}" data-ts-vote="down" data-ts-post-id="${esc(p.id)}" aria-label="Downvote" aria-pressed="${myDown}">${icon("minus")}<span>${down}</span></button>
        <button type="button" class="ts-who" data-ts-who="${esc(p.id)}" aria-expanded="${ui.openWho.has(p.id)}">${icon("eye")}<span>${up + down}</span></button>
      </div>
      <div class="ts-post-main">
        <header class="ts-post-head">
          ${tsAvatar(tsName(p.author), p.author?.role)}
          <div class="ts-who-line">
            <div class="ts-name">${tsPersonHtml(tsName(p.author), p.author?.role)}${tsRoleBadge(p.author?.role)}${tsFollowBtn(tsName(p.author))}</div>
            <div class="ts-sub">${esc(p.author?.company || "Tiger Striped")} \u00b7 <span class="ts-time">${esc(tsAgo(p.at))}</span>${p.editedAt ? ` \u00b7 <span class="ts-edited">edited</span>` : ""}${p.onJob ? ` \u00b7 <span class="ts-onjob">${icon("pin")}on the job</span>` : ""}</div>
          </div>
          <div class="ts-post-tags">
            <span class="ts-kind">${icon(kind.icon)}${esc(kind.label)}</span>
            <span class="badge ${trade.tone}">${esc(trade.label)}</span>
            ${boosted ? `<span class="badge tiger ts-boost-badge">${icon("spark")}${p.boost?.superUpgrade ? "Super Boosted" : "Boosted"}</span>` : ""}
            ${p.answered ? `<span class="badge ok">Answered</span>` : ""}
            ${ui.topId === p.id ? `<span class="ts-crown">${icon("spark")}Top of the day</span>` : ""}
            ${p.selfie ? `<span class="badge ok">Selfie</span>` : ""}
          </div>
        </header>
        ${p.answered ? `<div class="ts-answered">${icon("check")}
          <div><b>Answered${p.answered.by && p.answered.by !== tsName(p.author) ? ` by ${esc(p.answered.by)}` : ""}</b><span>${esc(p.answered.body || "")}</span></div>
          ${mine ? `<button type="button" class="ts-answer-x" data-ts-accept="${esc(p.id)}" data-ts-comment-id="${esc(p.answered.commentId)}" aria-label="Take the answer back">${icon("x")}</button>` : ""}
        </div>` : ""}
        ${tsEditing === p.id ? `<form class="ts-edit" data-ts-edit-form="${esc(p.id)}">
          <textarea name="body" rows="3" maxlength="1200">${esc(p.body)}</textarea>
          <div class="ts-edit-row">
            <button class="btn xs primary" type="submit">${icon("check")}Save change</button>
            <button type="button" class="btn xs ghost" data-ts-edit-cancel>Cancel</button>
            <span class="ts-edit-note">${icon("shield")}Same rules: work only, no names, no addresses</span>
          </div>
        </form>` : `<div class="ts-body">${tsMentionHtml(p.body)}</div>`}
        ${tsPollHtml(p)}
        ${tsPhotosHtml(p)}
        ${job ? `<a class="ts-job-chip" href="#/job/${esc(job.id)}">${icon("hammer")}On ${esc(job.address)}, ${esc(job.city)} \u00b7 ${esc(job.id)}</a>` : ""}
        ${tsVotersHtml(p, ui.openWho.has(p.id))}
        <footer class="ts-post-foot">
          <button type="button" class="ts-foot-btn${open ? " on" : ""}" data-ts-open-comments="${esc(p.id)}">${icon("chat")}${comments ? `${comments} comment${comments === 1 ? "" : "s"}` : "Comment"}</button>
          <span class="ts-foot-btn quiet">${icon("star")}<b>${tsScore(p)}</b> cred${mine ? " \u00b7 your post" : ""}</span>
          <button type="button" class="ts-foot-btn${tsIsSaved(p.id) ? " on" : ""}" data-ts-save="${esc(p.id)}">${icon("file")}${tsIsSaved(p.id) ? "Saved" : "Save"}</button>
          <button type="button" class="ts-foot-btn ts-fire${tsFired(p) ? " on" : ""}" data-ts-fire="${esc(p.id)}" title="${esc(tsFireList(p).join(", ") || "Be the first to send it")}">${icon("flame")}${tsFireList(p).length ? `${tsFireList(p).length} sent it` : "Send it"}</button>
          <button type="button" class="ts-foot-btn quiet" data-ts-share="${esc(p.id)}">${icon("send")}Share</button>
          ${mine && boosted ? `<span class="ts-foot-btn on" data-ts-boosted="1">${icon("spark")}${p.boost?.superUpgrade ? "Super Boosted" : "Boosted"} \xB7 pinned</span>` : ""}
          ${mine && !boosted ? `<button type="button" class="ts-foot-btn ts-boost-btn" data-ts-boost="${esc(p.id)}">${icon("spark")}Boost \xB7 ${numFmt(tsBoostCostFor())} XP${tsBoostCostFor() < XP_TRADESBOOK_BOOST.cost ? " · Premium" : ""}</button>` : ""}
          ${mine ? `<button type="button" class="ts-foot-btn quiet" data-ts-edit="${esc(p.id)}">${icon("file")}Edit</button>` : ""}
          ${mine ? `<button type="button" class="ts-foot-btn quiet ts-del${tsDeleteArm === p.id ? " armed" : ""}" data-ts-delete="${esc(p.id)}">${icon("x")}${tsDeleteArm === p.id ? "Delete for good?" : "Delete"}</button>` : ""}
          ${photoCount > 1 ? `<span class="ts-foot-btn quiet">${icon("camera")}${photoCount} photos</span>` : ""}
        </footer>
        ${open ? `<div class="ts-comment-box">
          ${tsCommentListHtml(p)}
          <form class="ts-comment-form" data-ts-comment="${esc(p.id)}">
            <input type="hidden" name="photo" value="">
            ${tsAvatar(me.name, me.role)}
            <input name="body" type="text" maxlength="400" placeholder="${ui.commentPhoto.get(p.id) != null ? `Comment on photo ${Number(ui.commentPhoto.get(p.id)) + 1}` : "Say something useful \u2014 a question, a tip, a nod. @ someone to bring them in"}" autocomplete="off">
            <button class="btn sm primary" type="submit">${icon("send")}Send</button>
          </form>
        </div>` : ""}
      </div>
    </article>`;
  };
  /* ---- composer ---- */
  var tsPhotoThumbs = (draft) => draft.photos.length
    ? `<div class="ts-thumbs">${draft.photos.map((ph, i) => `<figure class="ts-thumb">
        <img src="${esc(ph.data)}" alt="Photo ${i + 1} to post" loading="lazy" decoding="async">
        <button type="button" class="ts-thumb-x" data-ts-drop-photo="${i}" aria-label="Remove photo">${icon("x")}</button>
        <input class="ts-thumb-cap" data-ts-photo-caption="${i}" value="${esc(ph.caption || "")}" placeholder="Caption for the crew">
      </figure>`).join("")}</div>`
    : "";
  var tsPollBuilder = (draft) => !draft.pollOpen && !draft.poll.length ? "" : `<div class="ts-poll-builder">
    <div class="ts-poll-builder-head">${icon("chart")}Ask the board
      <span>Two options minimum. Tap a row to vote on the finished post.</span>
    </div>
    ${(draft.poll.length ? draft.poll : ["", ""]).map((opt, i) => `<div class="ts-poll-row">
      <span class="ts-poll-idx">${i + 1}</span>
      <input data-ts-poll-opt="${i}" value="${esc(opt || "")}" maxlength="70" placeholder="${i === 0 ? "Sealed hip and ridge, hand-sealed ends" : i === 1 ? "High profile cap, nails only" : "Another option"}">
      <button type="button" class="ts-poll-del" data-ts-poll-del="${i}" aria-label="Remove option">${icon("x")}</button>
    </div>`).join("")}
    <div class="ts-btn-row">
      ${draft.poll.length < 4 ? `<button type="button" class="btn xs ghost" data-ts-poll-add>${icon("plus")}Add option</button>` : ""}
      <button type="button" class="btn xs subtle" data-ts-poll-off>${icon("x")}No poll</button>
    </div>
  </div>`;
  var tsComposerHtml = (me, draft) => {
    const kind = tsKindOf(draft.kind);
    const prompt = TS_PROMPTS[new Date().getDate() % TS_PROMPTS.length];
    const left = 1200 - String(draft.body || "").length;
    return `<form class="ts-composer card" data-ts-post>
    <div class="ts-composer-head">
      ${tsAvatar(me.name, me.role, true)}
      <div>
        <div class="ts-composer-title">What did you build today, ${esc(String(me.name).split(" ")[0])}?</div>
        <div class="ts-composer-sub">${esc(prompt)}</div>
      </div>
    </div>
    <div class="ts-kinds" role="group" aria-label="Post type">
      ${TS_KINDS.map((k) => `<button type="button" class="ts-kind-btn${draft.kind === k.id ? " on" : ""}" data-ts-kind="${k.id}">${icon(k.icon)}${esc(k.label)}</button>`).join("")}
    </div>
    <div class="ts-kind-hint">${icon("alert")}${esc(kind.hint)}</div>
    <textarea name="body" rows="3" maxlength="1200" placeholder="Roof at 4:40 pm, ridge dead straight, two soft sheets by the chimney decked before cover.&#10;&#10;Write it like you would say it on the tailgate.">${esc(draft.body || "")}</textarea>
    <div class="ts-counter">${left > 100 ? `${left} characters left` : left > 0 ? `Getting long \u2014 ${left} left` : "At the limit"}</div>
    ${tsPollBuilder(draft)}
    ${tsPhotoThumbs(draft)}
    <div class="ts-composer-row">
      <div class="ts-tags" role="group" aria-label="Trade">
        ${TS_TRADES.map((t) => `<button type="button" class="ts-tag${draft.tag === t.id ? " on" : ""}" data-ts-tag="${t.id}">${esc(t.label)}</button>`).join("")}
      </div>
    </div>
    <div class="ts-composer-row wrap">
      <label class="ts-check"><input type="checkbox" data-ts-onjob${draft.onJob ? " checked" : ""}> On the job right now</label>
      <label class="ts-check${draft.onJob ? "" : " dim"}"><input type="checkbox" data-ts-selfie${draft.selfie ? " checked" : ""}${draft.onJob ? "" : " disabled"}> This shot is a selfie</label>
      <button type="button" class="btn sm ghost" data-ts-camera="post">${icon("camera")}Camera</button>
      <label class="btn sm ghost photo-pick">${icon("camera")}Add pictures<input type="file" accept="image/*" multiple hidden data-ts-photos></label>
      <button type="button" class="btn sm ghost" data-ts-poll-on>${icon("chart")}${draft.poll.length ? "Poll started" : "Ask the board"}</button>
      <span class="ts-policy-line">${icon("shield")}Work only \u00b7 no names, no addresses \u00b7 @ to tag the crew</span>
      <button class="btn primary ts-send" type="submit">${icon("send")}Post to TradeSbook</button>
    </div>
    ${draft.warning ? `<div class="ts-warn">${icon("alert")}<div><b>${esc(draft.warning.title)}</b><span>${esc(draft.warning.msg)}</span></div></div>` : ""}
  </form>`;
  };
  /* ---- activity: who touched your posts ---- */
  var tsActivity = (posts, me) => {
    const events = [];
    posts.forEach((p) => {
      const minePost = tsName(p.author) === me.name;
      if (minePost) {
        (p.votes?.up || []).forEach((v) => {
          if (tsName(v) === me.name) return;
          events.push({ at: v.at || p.at, kind: "upvote", who: tsName(v), post: p, text: "upvoted your post" });
        });
      }
      (p.comments || []).forEach((c) => {
        if (tsName(c.author) === me.name) return;
        const onMine = minePost || (p.comments || []).some((x) => tsName(x.author) === me.name);
        if (!onMine) return;
        events.push({ at: c.at, kind: "comment", who: tsName(c.author), role: c.author?.role, post: p, text: minePost ? "commented on your post" : "joined a thread you are in" });
      });
      if (p.poll) {
        Object.entries(p.poll.votes || {}).forEach(([, list]) => (list || []).forEach((v) => {
          if (tsName(v) === me.name) return;
          if (!minePost) return;
          events.push({ at: v.at || p.at, kind: "poll", who: tsName(v), role: v.role, post: p, text: "voted on your poll" });
        }));
      }
    });
    const book = tsBook();
    const mineFollowers = Object.entries(book.follows || {}).filter(([, list]) => (list || []).some((n) => n === me.name));
    mineFollowers.forEach(([who]) => {
      const at = book.followedAt?.[who]?.[me.name];
      if (at) events.push({ at, kind: "follow", who, post: null, text: "started following you" });
    });
    return events.filter((e) => e.at).sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 14);
  };
  var tsActivityIcon = (kind) => kind === "comment" ? "chat" : kind === "follow" ? "users" : kind === "poll" ? "chart" : "star";
  /* ---- full-size picture ---- */
  var tsLightboxHtml = (posts) => {
    if (!tsLightbox) return "";
    const post = posts.find((p) => p.id === tsLightbox.postId);
    const photo = post?.photos?.[tsLightbox.index];
    if (!post || !photo) return "";
    const said = tsPhotoComments(post, tsLightbox.index);
    return `<div class="ts-lightbox" data-ts-lightbox-close>
      <div class="ts-lightbox-inner" role="dialog" aria-modal="true" aria-label="Job picture">
        <button type="button" class="ts-lightbox-x" data-ts-lightbox-close aria-label="Close">${icon("x")}</button>
        <img src="${esc(tsPhotoSrc(photo))}" alt="${esc(photo.caption || "Job photo")}" loading="lazy" decoding="async">
        <div class="ts-lightbox-body">
          ${(post.photos || []).length > 1 ? `<div class="ts-lightbox-count">Photo ${tsLightbox.index + 1} of ${post.photos.length} \xB7 swipe the picture for the next one</div>` : ""}
          <div class="ts-lightbox-cap">${esc(photo.caption || "On the job")}${photo.selfie ? ` <span class="ts-selfie-tag inline">On-the-job selfie</span>` : ""}</div>
          <div class="ts-lightbox-who">${tsPersonHtml(tsName(post.author), post.author?.role)} \u00b7 ${esc(post.author?.company || "")} \u00b7 ${esc(tsAgo(post.at))} \u00b7 ${esc(tsTradeOf(post.tag).label)}</div>
          ${said.length ? `<div class="ts-lightbox-comments">${said.map((c) => `<div class="ts-mini-comment"><b>${tsPersonHtml(tsName(c.author), c.author?.role)}</b> ${esc(c.body)}</div>`).join("")}</div>` : `<div class="ts-no-comments">No comments on this picture yet.</div>`}
          <form class="ts-comment-form" data-ts-comment="${esc(post.id)}">
            <input type="hidden" name="photo" value="${tsLightbox.index}">
            <input name="body" type="text" maxlength="400" placeholder="Say something about this picture" autocomplete="off">
            <button class="btn sm primary" type="submit">${icon("send")}Send</button>
          </form>
        </div>
      </div>
    </div>`;
  };
  /* ---- the side boards ---- */
  var tsGridHtml = (posts, me) => {
    const shots = [];
    posts.forEach((p) => {
      if (tsName(p.author) !== me.name) return;
      (p.photos || []).forEach((ph, i) => shots.push({ p, i, src: tsPhotoSrc(ph) }));
    });
    const myPosts = posts.filter((p) => tsName(p.author) === me.name);
    const cred = myPosts.reduce((n4, p) => n4 + Math.max(0, tsScore(p)), 0);
    return `<section class="card ts-board ts-grid-card">
      <div class="card-head"><h3>${icon("camera")}Your grid</h3><div class="right">${badge(`${shots.length} picture${shots.length === 1 ? "" : "s"}`, shots.length ? "ok" : "muted")}</div></div>
      <div class="ts-grid-stats">
        <div><b>${myPosts.length}</b><span>posts</span></div>
        <div><b>${cred}</b><span>cred</span></div>
        <div><b>${tsFollowerCount(me.name)}</b><span>followers</span></div>
      </div>
      ${shots.length
        ? `<div class="ts-grid">${shots.slice(0, 9).map((sh) => `<button type="button" class="ts-grid-tile" data-ts-lightbox="${sh.i}" data-ts-post-id="${esc(sh.p.id)}" aria-label="Open the picture from ${esc(tsAgo(sh.p.at))}"><img src="${esc(sh.src)}" alt="" loading="lazy" decoding="async"></button>`).join("")}</div>`
        : `<div class="ts-quiet">No pictures up yet. The shot off the ladder is the one that gets you the next call.<br><button type="button" class="btn xs mt10" data-ts-compose-focus>${icon("camera")}Post your first picture</button></div>`}
      ${shots.length > 9 ? `<button type="button" class="btn xs ghost mt10" data-ts-filter="mine">${icon("camera")}See all your pictures</button>` : ""}
    </section>`;
  };
  /* Tags a man follows: #roofing, #flat-roof, whatever he wants on his board. */
  var tsTagFollows = () => {
    const book = tsBook();
    book.tagFollows = Array.isArray(book.tagFollows) ? book.tagFollows.map((t) => String(t).toLowerCase()) : [];
    return book.tagFollows;
  };
  var tsTagFollowed = (tag) => tsTagFollows().includes(String(tag || "").toLowerCase());
  var tsTagToggle = (tag) => {
    const key = String(tag || "").trim().toLowerCase();
    if (!key.startsWith("#")) return false;
    const list = tsTagFollows();
    const at = list.indexOf(key);
    if (at >= 0) list.splice(at, 1); else list.push(key);
    save();
    return at < 0;
  };
  var tsTagFollowBtn = (tag, small) => {
    const on = tsTagFollowed(tag);
    return `<button type="button" class="ts-tag-follow${on ? " on" : ""}${small ? " sm" : ""}" data-ts-follow-tag="${esc(tag)}" aria-pressed="${on}" title="${on ? `Stop following ${esc(tag)}` : `Follow ${esc(tag)}`}">${icon(on ? "check" : "star")}${on ? "Following" : "Follow"}</button>`;
  };
  var tsTagsHtml = (posts) => {
    const counts = /* @__PURE__ */ new Map();
    posts.forEach((p) => (String(p.body || "").match(/#[a-z0-9][a-z0-9_-]{1,24}/gi) || []).forEach((t) => {
      const k = t.toLowerCase();
      counts.set(k, (counts.get(k) || 0) + 1);
    }));
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
    if (!top.length) return "";
    return `<section class="card ts-board ts-tags-card">
      <div class="card-head"><h3>${icon("search")}Tags on the board</h3><div class="right">${badge(`${top.length}`, "muted")}</div></div>
      <div class="ts-tags-cloud">
        ${top.map(([tag, n4]) => `<div class="ts-tag-line">
          <button type="button" class="ts-tag-pill" data-ts-hashtag="${esc(tag.slice(1))}">${esc(tag)}<i>${n4}</i></button>
          ${tsTagFollowBtn(tag, true)}
        </div>`).join("")}
      </div>
      <div class="ts-tags-note">Tap a tag and the board shows only those posts. Follow one and its posts land under <b>Tags I follow</b>.</div>
    </section>`;
  };
  var tsAsideHtml = (posts, me, book) => {
    const onJob = [];
    posts.forEach((p) => {
      if (p.onJob && tsDaysAgo(p.at) < 0.75 && !onJob.some((x) => x.name === tsName(p.author))) {
        onJob.push({ name: tsName(p.author), role: p.author?.role, trade: p.tag, at: p.at });
      }
    });
    const ladderNames = [...new Set(posts.filter((p) => tsDaysAgo(p.at) < 14).map((p) => tsName(p.author)))];
    const lastRanked = ladderNames
      .map((name) => ({ name, score: tsScoreIn(posts, name, 7, 14) }))
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score);
    const lastRank = /* @__PURE__ */ new Map(lastRanked.map((r, i) => [r.name, i + 1]));
    const board = ladderNames
      .map((name) => ({ name, role: posts.find((p) => tsName(p.author) === name)?.author?.role, score: tsScoreIn(posts, name, 0, 7) }))
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((r, i) => {
        const before = lastRank.get(r.name) || null;
        return { ...r, rank: i + 1, before, move: before ? before - (i + 1) : null };
      });
    const topCred = Math.max(1, board[0]?.score || 1);
    const photoPosts = posts.filter((p) => (p.photos || []).length).sort((a, b) => tsScore(b) - tsScore(a));
    const best = photoPosts[0] || null;
    const tip = TS_TIPS[new Date().getDate() % TS_TIPS.length];
    const myBadges = tsBadges(posts, me.name);
    const acked = book.rulesAck?.[me.name] || "";
    const week = posts.filter((p) => tsDaysAgo(p.at) < 7);
    const tradeCount = {};
    week.forEach((p) => { tradeCount[p.tag] = (tradeCount[p.tag] || 0) + 1; });
    const topTrade = Object.entries(tradeCount).sort((a, b) => b[1] - a[1])[0];
    const topWeek = [...week].sort((a, b) => tsScore(b) - tsScore(a))[0];
    const waiting = posts.filter((p) => tsKindFor(p).id === "question" && !p.answered).sort((a, b) => Date.parse(a.at || "") - Date.parse(b.at || ""));
    const answeredCount = posts.filter((p) => p.answered).length;
    return `<aside class="ts-aside">
      ${tsGridHtml(posts, me)}
      ${tsTagsHtml(posts)}
      <section class="card ts-board ts-recap">
        <div class="card-head"><h3>${icon("calendar")}This week on the board</h3><div class="right">${badge("7 days", "muted")}</div></div>
        <div class="ts-recap-grid">
          <div><b>${week.length}</b><span>posts</span></div>
          <div><b>${week.reduce((n4, p) => n4 + (p.votes?.up || []).length, 0)}</b><span>upvotes</span></div>
          <div><b>${topTrade ? esc(tsTradeOf(topTrade[0]).label) : "\u2014"}</b><span>busiest trade</span></div>
        </div>
        ${topWeek ? `<div class="ts-recap-top"><span>Top post</span><b>${esc(tsName(topWeek.author))}</b> \u00b7 ${esc(tsAgo(topWeek.at))} \u00b7 ${tsScore(topWeek)} up<br><i>${esc(String(topWeek.body || "").slice(0, 96))}${String(topWeek.body || "").length > 96 ? "\u2026" : ""}</i></div>` : ""}
      </section>

      <section class="card ts-board ts-yphoto">
        <div class="card-head"><h3>${icon("camera")}Your photo</h3><div class="right">${badge(photoFor(me.name) ? "On" : "Off", photoFor(me.name) ? "ok" : "muted")}</div></div>
        <div class="ts-yphoto-note">Put a face to the name. Contractors and sales both \u2014 your photo shows on every post, comment and on the crews to follow list, and on your card.</div>
        ${photoPickerHtml(me.name, me.role, { big: true })}
      </section>

      <section class="card ts-board ts-qwait">
        <div class="card-head"><h3>${icon("chat")}Questions waiting</h3><div class="right">${badge(waiting.length ? `${waiting.length} open` : "Cleared", waiting.length ? "warn" : "ok")}</div></div>
        <div class="ts-qwait-note">${answeredCount ? `${answeredCount} answered so far. ` : ""}A question with no answer leaves a rookie guessing. Run the detail before? Say how you did it.</div>
        ${waiting.length ? waiting.slice(0, 4).map((p) => `<button type="button" class="ts-qrow" data-ts-jump="${esc(p.id)}">
          ${tsAvatar(tsName(p.author), p.author?.role)}
          <span class="ts-qrow-main"><b>${esc(tsName(p.author))}</b><i>${esc(String(p.body || "").slice(0, 74))}${String(p.body || "").length > 74 ? "\u2026" : ""}</i></span>
          <span class="ts-qrow-when">${esc(tsAgo(p.at))}</span>
        </button>`).join("") : `<div class="ts-quiet">Nothing open. The board is ahead of the questions today.</div>`}
      </section>

      <section class="card ts-board">
        <div class="card-head"><h3>${icon("users")}On the job</h3><div class="right">${badge(`${onJob.length} posting`, onJob.length ? "ok" : "muted")}</div></div>
        ${onJob.length ? onJob.slice(0, 6).map((x) => `<div class="ts-onrow">${tsAvatar(x.name, x.role)}<div><b>${tsPersonHtml(x.name, x.role)}</b><span>${esc(tsTradeOf(x.trade).label)} \u00b7 ${esc(tsAgo(x.at))}</span></div>${tsFollowBtn(x.name)}</div>`).join("") : `<div class="ts-quiet">Quiet on site. First one out of the truck gets the board.</div>`}
      </section>

      <section class="card ts-board ts-tip">
        <div class="ts-tip-kicker">${icon("bolt")}Build tip of the day</div>
        <div class="ts-tip-title">${esc(tip.t)}</div>
        <div class="ts-tip-body">${esc(tip.d)}</div>
      </section>

      <section class="card ts-board">
        <div class="card-head"><h3>${icon("chart")}This week's ladder</h3><div class="right">${badge("vs last week", "tiger")}</div></div>
        ${board.length ? board.map((b) => `<div class="ts-cred-row ts-ladder-row${b.name === me.name ? " me" : ""}">
          <span class="ts-rank">${b.rank}</span>
          ${tsAvatar(b.name, b.role)}
          <div class="ts-cred-main">
            <div class="ts-cred-name">${tsPersonHtml(b.name, b.role)}${b.name === me.name ? ` <span class="ts-you">you</span>` : ""}</div>
            <div class="ts-cred-bar"><i style="width:${Math.max(6, Math.round(b.score / topCred * 100))}%"></i></div>
          </div>
          <span class="ts-move ${b.move === null ? "new" : b.move > 0 ? "up" : b.move < 0 ? "down" : "flat"}" title="${b.before ? `Was #${b.before} last week` : "Was not on the ladder last week"}">${b.move === null ? "NEW" : b.move > 0 ? `\u25B2${b.move}` : b.move < 0 ? `\u25BC${Math.abs(b.move)}` : "\u2014"}</span>
          <b class="ts-cred-num">${b.score}</b>
        </div>`).join("") : `<div class="ts-quiet">No posts this week yet. The ladder starts with the first job on the board.</div>`}
        <div class="ts-ladder-note">Cred from posts, pictures, votes, comments and answered questions in the last seven days \u2014 the arrow is where that person stood last week.</div>
      </section>

      ${best ? `<section class="card ts-board ts-photo-week">
        <div class="card-head"><h3>${icon("camera")}Photo of the week</h3><div class="right">${badge(`${tsScore(best)} up`, "ok")}</div></div>
        <button type="button" class="ts-photo-week-open" data-ts-lightbox="0" data-ts-post-id="${esc(best.id)}">
          <img src="${esc(tsPhotoSrc(best.photos[0]))}" alt="${esc(best.photos[0].caption || "Job photo")}" loading="lazy" decoding="async">
        </button>
        <div class="ts-photo-week-cap">${esc(best.photos[0].caption || "")}<span>${esc(tsName(best.author))} \u00b7 ${esc(tsAgo(best.at))}</span></div>
      </section>` : ""}

      <section class="card ts-board ts-crews">
        <div class="card-head"><h3>${icon("users")}Crews to follow</h3><div class="right">${badge(`${tsRoster().length}`, "viking")}</div></div>
        <div class="ts-follow-note">Follow the sales associates and the partner contractors. Their posts come up under Following, and the name opens their page \u2014 the den for sales, the star card for a partner.</div>
        ${tsRoster().slice(0, 8).map((r) => `<div class="ts-crew-row">
          <a class="ts-crew-who" href="${esc(r.href)}">
            ${tsAvatar(r.name, r.role)}
            <div><b>${esc(r.name)}</b><span>${r.kind === "contractor" ? esc(r.company) : "Sales associate"}${tsFollowerCount(r.name) ? ` \u00b7 ${tsFollowerCount(r.name)} follower${tsFollowerCount(r.name) === 1 ? "" : "s"}` : ""}</span></div>
          </a>
          ${tsFollowBtn(r.name) || `<span class="ts-you">You</span>`}
        </div>`).join("")}
        ${tsRoster().length ? "" : `<div class="ts-quiet">No sales or partner roster on this workspace yet.</div>`}
        ${["contractor", "worker"].includes(get().role) ? "" : `<a class="btn sm ghost block mt8" href="#/sales-den">${icon("star")}Sales den</a>`}
        <a class="btn sm ghost block mt6" href="#/contractors">${icon("chart")}Partner cards</a>
      </section>

      <section class="card ts-board">
        <div class="card-head"><h3>${icon("star")}Your badges</h3><div class="right">${badge(`${myBadges.length}`, "viking")}</div></div>
        ${myBadges.length ? `<div class="ts-badges">${myBadges.map((b) => `<span class="ts-badge">${icon(b.icon)}${esc(b.label)}</span>`).join("")}</div>` : `<div class="ts-quiet">Post one job and you are on the board.</div>`}
      </section>

      <section class="card ts-board ts-rules">
        <div class="card-head"><h3>${icon("shield")}Site rules</h3><div class="right">${acked ? badge("Signed", "ok") : badge("Read it", "warn")}</div></div>
        <ol class="ts-rule-list">${TS_RULES.map((r) => `<li>${esc(r)}</li>`).join("")}</ol>
        ${acked
          ? `<div class="ts-signed">${icon("check")}Signed off ${esc(tsAgo(acked))}</div>`
          : `<button type="button" class="btn sm ghost block" data-ts-rules>${icon("check")}I am on the rules</button>`}
      </section>
    </aside>`;
  };
  /* ---- the pulse: what is happening on the board right now ---- */
  var tsStreak = (posts, name) => {
    const days = new Set((posts || []).filter((p) => tsName(p.author) === name).map((p) => isoDate(p.at)).filter(Boolean));
    if (!days.size) return 0;
    let run = 0;
    const day = (n) => isoDate(new Date(Date.now() - n * 864e5));
    let back = days.has(day(0)) ? 0 : days.has(day(1)) ? 1 : -1;
    if (back < 0) return 0;
    while (days.has(day(back))) {
      run += 1;
      back += 1;
    }
    return run;
  };
  var tsFireList = (p) => (p.fire || []).map((v) => tsName(v)).filter(Boolean);
  var tsFired = (p) => tsFireList(p).some((n) => n === tsMe().name);
  var tsRecentEvents = (posts) => {
    const out = [];
    (posts || []).forEach((p) => {
      out.push({ at: p.at, who: tsName(p.author), what: `${tsKindFor(p).label.toLowerCase()} on the board`, post: p });
      (p.comments || []).slice(-2).forEach((c) => out.push({ at: c.at, who: tsName(c.author), what: `commented on ${tsName(p.author).split(" ")[0]}'s post`, post: p }));
      if (p.answered) out.push({ at: p.answered.at, who: p.answered.by, what: "answered a question", post: p });
    });
    return out.filter((e) => e.at).sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 6);
  };
  var tsLiveHtml = (posts, me) => {
    const onSite = new Set((posts || []).filter((p) => p.onJob && tsDaysAgo(p.at) < 0.5).map((p) => tsName(p.author)));
    const streak = tsStreak(posts, me.name);
    const items = tsRecentEvents(posts);
    const ticker = items.concat(items);
    return `<section class="ts-live" aria-label="Live on the board">
      <div class="ts-live-left">
        <span class="ts-live-dot" aria-hidden="true"></span>
        <b>${onSite.size ? `${onSite.size} on site right now` : "The board is quiet"}</b>
        ${streak > 1 ? `<span class="ts-live-streak">${icon("flame")}${streak}-day streak</span>` : ""}
      </div>
      <div class="ts-live-track">
        <div class="ts-live-run">
        ${ticker.length ? ticker.map((e) => `<button type="button" class="ts-live-item" data-ts-jump="${esc(e.post.id)}">${icon("bolt")}<b>${esc(e.who)}</b> ${esc(e.what)}<span>${esc(tsAgo(e.at))}</span></button>`).join("") : `<span class="ts-live-item">${icon("bolt")}Nothing yet today \u2014 be the first to put a job up.</span>`}
        </div>
      </div>
    </section>`;
  };
  var tsBurst = () => {
    const wrap = document.createElement("div");
    wrap.className = "ts-burst";
    for (let i = 0; i < 28; i += 1) {
      const bit = document.createElement("i");
      bit.style.setProperty("--x", `${(Math.random() * 2 - 1) * 46}vw`);
      bit.style.setProperty("--y", `${30 + Math.random() * 45}vh`);
      bit.style.setProperty("--r", `${Math.random() * 720 - 360}deg`);
      bit.style.setProperty("--d", `${0.9 + Math.random() * 0.55}s`);
      bit.style.background = i % 3 === 0 ? "#ffd7a6" : i % 3 === 1 ? "#ff8a1f" : "#33c46a";
      wrap.appendChild(bit);
    }
    document.body.appendChild(wrap);
    setTimeout(() => wrap.remove(), 1700);
  };
  /* ---- the page ---- */
  /* The crew portal. A partner's own people sign in here and see their partner,
     their crew and the jobs that partner has won. It is deliberately narrow:
     no rates, no fees, no wallet, no invoices, no books. */
  /* A photo off a phone is several megabytes. It is shrunk before it goes on the job,
     and a job holds a set number of them, so a season of jobs still fits in the store. */
  var CREW_PHOTO_MAX = 1500;
  var CREW_PHOTOS_PER_JOB = 8;
  var compressCrewPhoto = (file) => shrinkPhotoFile(file, { maxEdge: CREW_PHOTO_MAX, maxBytes: 34e4 });
  /* One path for a photo going onto a job, whoever sends it: the crew on site or the sales
     associate on the drive. The note is stored with the picture and shown beside it, so a
     photo still says something useful a month later. */
  var sendJobPhotos = async (woId, files, note = "") => {
    const s2 = get();
    const w = (s2.roofing?.workOrders || []).find((x) => String(x.id) === String(woId || ""));
    if (!w) {
      toast("Job not found", "That job is no longer on the board.", "warn");
      return 0;
    }
    const me2 = currentPersona();
    const acct = (s2.staffAccounts || []).find((a) => String(a.email || "").toLowerCase() === String(s2.staffSession || s2.auth?.email || "").toLowerCase());
    const crew = String(acct?.crew || me2.crew || "").trim();
    const who = me2.name || acct?.name || "Crew";
    const caption = String(note || "").trim().slice(0, 160);
    w.crewPhotos = Array.isArray(w.crewPhotos) ? w.crewPhotos : [];
    const room = CREW_PHOTOS_PER_JOB - w.crewPhotos.length;
    if (room <= 0) {
      toast("This job is full of photos", `It already holds ${CREW_PHOTOS_PER_JOB}. Ask the office to clear the old ones before sending more.`, "warn");
      return 0;
    }
    let sent = 0;
    for (const file of Array.from(files || []).slice(0, room)) {
      const data = await compressCrewPhoto(file);
      if (!data) continue;
      w.crewPhotos.push({ id: uid("CP"), data, at: (/* @__PURE__ */ new Date()).toISOString(), by: who, crew: crew || crewOnJob(w) || "", note: caption, woId: w.id });
      sent += 1;
    }
    if (!sent) {
      toast("Photo not saved", "That picture could not be read. Take it again with the camera.", "warn");
      return 0;
    }
    addAudit({ actor: who, action: "Job photos sent", subject: w.id, outcome: `${sent} photo${sent === 1 ? "" : "s"} \xB7 ${crew || who}${caption ? ` \xB7 ${caption}` : ""}` });
    addAlert({ tone: "viking", title: "Photos on a job", body: `${who}${crew ? ` (${crew})` : ""} sent ${sent} photo${sent === 1 ? "" : "s"} from ${w.address}${caption ? `: ${caption}` : "."}`, icon: "camera", link: `#/job/${w.id}` });
    save();
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    toast("Photos sent", `${sent} photo${sent === 1 ? "" : "s"} on ${w.id}${caption ? " with your note" : ""} \xB7 the office sees them on the job.`, "ok");
    return sent;
  };
  /* The code stapled inside the job box opens this page. One tap and the arrival is on
     the job with the name, the crew and the time: what a safety audit asks for. */
  function siteCheckin(param) {
    const s2 = get();
    const w = workOrderById(String(param || ""));
    if (!w) {
      /* The crew's Check in shortcut carries no job. A crew login gets the jobs
         it is on today, one tap each, instead of "Job not found". */
      const mine = ["contractor", "worker"].includes(s2.role) ? crewOwnJobs(s2) : [];
      if (!mine.length) {
        return {
          title: "Job not found",
          eyebrow: "Crew",
          html: `
        <div class="page-head">
          <div><h1>Job not found</h1><div class="lede">This check-in code points at a job that is not on file. Ask the office for a fresh code.</div></div>
          <div class="actions"><a class="btn ghost" href="#/work-orders">${icon("hammer")}Estimates &amp; work orders</a><a class="btn ghost" href="#/today">${icon("home")}Today</a></div>
        </div>`
        };
      }
      const day0 = todayISO();
      const meName = String(currentPersona().name || "").trim().toLowerCase();
      return {
        title: "Site check-in",
        eyebrow: "Crew",
        html: `
      <div class="page-head">
        <div><h1>Check in on site</h1><div class="lede">Pick the job you are on. The arrival is stamped with the time and kept on the job as a site record.</div></div>
        <div class="actions">${get().role === "worker" ? `<a class="btn ghost" href="#/crew">${icon("users")}Worker portal</a>` : ""}</div>
      </div>
      ${noServiceCardHtml()}
      <div class="card"><div class="list">
        ${mine.map((job) => {
          const hereToday = (job.siteCheckins || []).filter((c) => isoDate(c.at) === day0);
          const already = meName ? hereToday.find((c) => String(c.by || "").trim().toLowerCase() === meName) : null;
          return `<a class="list-item crew-pick" href="#/checkin/${esc(job.id)}">
            <div class="ico">${icon("check")}</div>
            <div class="main"><div class="t">${esc(job.address)}</div><div class="s">${esc(job.id)} \xB7 ${esc(job.city)}, AB \xB7 ${esc(tradeLabel(job))}</div></div>
            <div class="right">${already ? badge("You are in", "ok") : hereToday.length ? badge(`${hereToday.length} on site`, "tiger") : badge("Not in yet", "muted")}</div>
          </a>`;
        }).join("")}
      </div>
      <div class="tiny dim mt10">Today's arrivals only. The office sees the same list on each job.</div></div>`
      };
    }
    const me2 = currentPersona();
    const acct = (s2.staffAccounts || []).find((a) => String(a.email || "").toLowerCase() === String(s2.staffSession || s2.auth?.email || "").toLowerCase());
    const crew = String(acct?.crew || me2.crew || crewOnJob(w) || "").trim();
    const day = todayISO();
    const here = (w.siteCheckins || []).filter((c) => isoDate(c.at) === day).sort((a, b) => String(b.at).localeCompare(String(a.at)));
    const safetyOk = typeof safetyCleared === "function" ? safetyCleared(w) : true;
    const myName = String(me2.name || acct?.name || "").trim().toLowerCase();
    const mine = myName ? here.find((c) => String(c.by || "").trim().toLowerCase() === myName) : null;
    const schedDate = typeof crewStartDateOf === "function" ? crewStartDateOf(w) : "";
    const schedTime = typeof crewStartTimeLabel === "function" ? crewStartTimeLabel(w) : "7:00 a.m. MT";
    const grace = typeof ARRIVAL_GRACE_MINUTES === "number" ? ARRIVAL_GRACE_MINUTES : 10;
    const firstArrival = w.crewArrival || null;
    const firstText = firstArrival ? (firstArrival.onTime ? "On time" : `Late by ${lateMinutesLabel(firstArrival.lateMinutes)}`) : "Not measured yet";
    return {
      title: "Site check-in",
      eyebrow: "Crew",
      html: `
      <div class="page-head">
        <div>
          <h1>${esc(w.address)}</h1>
          <div class="lede">${esc(w.city)}, AB \xB7 ${esc(w.id)} \xB7 ${esc(tradeLabel(w))}${crew ? ` \xB7 ${esc(crew)}` : ""}</div>
        </div>
        <div class="actions">${get().role === "worker" ? `<a class="btn ghost" href="#/crew">${icon("users")}Worker portal</a>` : ""}</div>
      </div>
      ${noServiceCardHtml()}
      <div class="grid g2">
        <div class="card">
          <div class="card-head"><h3>${icon("check")}Check in for today</h3><div class="right">${mine ? badge("You are checked in", "ok") : badge(fmtDate(day), "tiger")}</div></div>
          <div class="note mb14">${icon("clock")} <b>Scheduled crew start:</b> ${schedDate ? esc(fmtDate(schedDate, true)) : "First check-in day"} \xB7 ${esc(schedTime)}. <b>On-time rule:</b> the first crew check-in on site by start time + ${grace} min grace.${firstArrival ? ` <b>First arrival:</b> ${firstArrival.onTime ? badge("On time", "ok") : badge(`Late \xB7 ${esc(lateMinutesLabel(firstArrival.lateMinutes))}`, "warn")} at ${esc(fmtDateTime(firstArrival.at))}.` : ""}</div>
          ${mine ? `<div class="note mb14">${icon("check")} You checked in at <b>${esc(fmtDateTime(mine.at))}</b>${mine.crew ? ` with ${esc(mine.crew)}` : ""}${mine.note ? ` \u2014 \u201C${esc(mine.note)}\u201D` : ""}. ${mine.arrivalCounted ? (mine.onTime ? badge("On time", "ok") : badge(`Late by ${esc(lateMinutesLabel(mine.lateMinutes))}`, "warn")) : badge("Additional check-in", "muted")} The office sees it on the job now.</div>` : ""}
          ${safetyOk ? `<div class="tiny dim mb14">${icon("shield")} Today's safety sign-off is done. A new sign-off is needed every working day.</div>` : `<div class="note warn mb14">${icon("shield")} Today's safety sign-off is still open. The crew must sign today's safety papers before any work starts \u2014 a new sheet is needed every working day, not once per job.<div class="btn-row mt8"><button class="btn primary sm" data-action="safety-open" data-id="${esc(w.id)}">${icon("shield")}Sign today's safety papers</button></div></div>`}
          <form data-action="site-checkin-submit">
            <input type="hidden" id="sc-wo" value="${esc(w.id)}" />
            ${field({ label: "Your name", id: "sc-name", value: me2.name || acct?.name || "", placeholder: "First and last name" })}
            ${field({ label: "Crew", id: "sc-crew", value: crew, placeholder: "Crew A", required: false })}
            ${field({ label: "Note (optional)", id: "sc-note", placeholder: "Arrived 7:10, materials on site", required: false })}
            <button class="btn primary block mt10" type="submit">${icon("check")}${mine ? "Add another check-in" : "I'm on site"}</button>
          </form>
          <div class="tiny dim mt10">The arrival is stamped with the time and kept on the job. It is a site record, not a timesheet \u2014 no pay rates and no money.</div>
        </div>
        <div class="card">
          <div class="card-head"><h3>On site today</h3><div class="right">${badge(String(here.length), here.length ? "ok" : "muted")}</div></div>
          ${here.length ? `<div class="receipt">${here.map((c) => `<div class="kv"><span class="k">${esc(c.by || "Crew")}${c.crew ? ` \xB7 ${esc(c.crew)}` : ""}${c.arrivalCounted ? ` \xB7 ${c.onTime ? "On time" : `Late by ${esc(lateMinutesLabel(c.lateMinutes))}`}` : ""}${c.note ? `<div class="tiny dim">${esc(c.note)}</div>` : ""}</span><span class="v num">${esc(fmtDateTime(c.at))}</span></div>`).join("")}</div>` : `<div class="small muted">Nobody has checked in yet today.</div>`}
          <div class="tiny dim mt10">Latest first. The office sees the same list on the job. First arrival today: ${esc(firstText)}.</div>
        </div>
      </div>`
    };
  }
  function crewPortal(param, query) {
    const s2 = get();
    const me2 = currentPersona();
    const acct = (s2.staffAccounts || []).find((a) => String(a.email || "").toLowerCase() === String(s2.staffSession || s2.auth?.email || "").toLowerCase());
    const partner = contractorById(String(s2.staffContractorId || acct?.refId || me2.contractorId || ""));
    const crew = String(acct?.crew || me2.crew || "").trim();
    const signs = s2.roofing?.safetySignoffs || [];
    const jobs = partner ? (s2.roofing?.workOrders || []).filter((w) => String(w.auction?.winnerId || "") === String(partner.id) && !isSavedWorkOrder(w.id)).sort((a, b) => String(b.auction?.awardedAt || "").localeCompare(String(a.auction?.awardedAt || ""))) : [];
    const openJobs = jobs.filter((w) => w.status !== "completed");
    const partnerCrews = partner ? partnerCrewNames(partner) : [];
    const totals = partner ? crewStats(partner.id) : [];
    const emptyRow = (name) => ({ crew: name, units: 0, monthUnits: 0, weekUnits: 0, jobCount: 0, dayCount: 0, lastDay: "", reports: 0 });
    const board = [...partnerCrews, ...totals.map((r) => r.crew).filter((name) => !partnerCrews.includes(name))].map((name) => totals.find((r) => r.crew === name) || emptyRow(name));
    const myStats = totals.find((r) => r.crew === crew) || null;
    const myXp = partner && crew ? crewXp(partner.id, crew) : { totalXp: 0, installedBundles: 0, installXp: 0, doneJobs: 0, doneXp: 0 };
    const myRewards = partner && crew ? xpRewardState("crew", partner.id, crew, myXp.totalXp) : { spent: 0, available: 0, ownedIds: [], owned: [] };
    const myGold = myRewards.ownedIds.includes("gold");
    const myTrades = partner && crew ? crewTradesOf(partner.id, crew) : [];
    const partnerXp = partner ? contractorXp(partner.id) : { totalXp: 0, installedBundles: 0, installXp: 0, doneJobs: 0, doneXp: 0 };
    /* The crew's own rank comes from the same all-time crew board as the XP
       leaderboard, so the two figures always match. */
    const crewBoard = xpLeaderboardData();
    const myRankRow = partner && crew ? crewBoard.crews.find((r) => String(r.partnerId) === String(partner.id) && xpCrewKey(r.crew) === xpCrewKey(crew)) : null;
    const myRank = myRankRow ? myRankRow.rank : null;
    const crewCount = crewBoard.crews.length;
    /* The partner's crews board can be narrowed by trade and time range. */
    const boardParams = new URLSearchParams(String(query || ""));
    const boardTradeAsked = boardParams.get("trade") || "";
    const boardPeriodAsked = boardParams.get("period") || "";
    const boardTradeIds = partner ? TRADE_IDS.filter((t) => (s2.roofing?.workOrders || []).some((w) => w && String(w.auction?.winnerId || "") === String(partner.id) && w.status !== "draft" && String(w.trade || "roofing") === t)) : [];
    const boardTrade = boardTradeIds.includes(boardTradeAsked) ? boardTradeAsked : "";
    const boardPeriod = xpPeriodOf(boardPeriodAsked);
    const boardPeriodMeta = XP_PERIODS.find((p) => p.id === boardPeriod) || XP_PERIODS[0];
    const boardFiltered = Boolean(boardTrade || boardPeriod);
    const boardXp = boardFiltered ? xpLeaderboardData(boardTrade, boardPeriod || undefined) : crewBoard;
    const boardXpByKey = new Map(boardXp.crews.map((r) => [`${r.partnerId}|${xpCrewKey(r.crew)}`, r]));
    const boardRows = board.map((r) => {
      const cx = partner ? crewXp(partner.id, r.crew, boardTrade, boardPeriod || undefined) : { totalXp: 0, installedBundles: 0, installXp: 0, doneJobs: 0, doneXp: 0 };
      const xr = partner ? boardXpByKey.get(`${partner.id}|${xpCrewKey(r.crew)}`) : null;
      return { ...r, cx, xr, inBoard: Boolean(xr) };
    }).filter((r) => !boardFiltered || r.inBoard);
    const boardHref = (tradeId, periodId) => {
      const parts = [];
      if (tradeId) parts.push(`trade=${tradeId}`);
      if (periodId) parts.push(`period=${periodId}`);
      return `#/crew${parts.length ? `?${parts.join("&")}` : ""}`;
    };
    const xpCard = partner ? `<div class="card mb18 xp-card" id="crew-xp" data-xp="${myXp.totalXp}" data-installed="${myXp.installedBundles}" data-install-xp="${myXp.installXp}" data-done-jobs="${myXp.doneJobs}" data-done-xp="${myXp.doneXp}" data-rank="${myRank || ""}" data-crews="${crewCount}" data-tier="${esc(xpTierFor(myXp.totalXp).current.id)}">
      <div class="card-head"><h3>${icon("star")}XP</h3><div class="right flex gap8 wrap">${xpTierBadgeHtml(myXp.totalXp)}${badge(myRank ? `Rank #${myRank} of ${crewCount}` : "Not ranked", myRank && myRank <= 3 ? "tiger" : "muted")}${badge(`${numFmt(myXp.totalXp)} XP`, "tiger")}${superTokenChipHtml("crew", partner.id, "crew-super-tokens")}<button class="btn xs primary" type="button" data-action="super-xp-open" data-id="account" id="crew-super-xp-open">${icon("star")}Buy Super XP</button></div></div>
      <div class="xp-grid g2">
        <div class="xp-main" id="crew-xp-own" data-crew="${esc(crew)}" data-xp="${myXp.totalXp}" data-xp-spent="${myRewards.spent}" data-xp-available="${myRewards.available}" data-rewards="${esc(myRewards.ownedIds.join(","))}" data-rank="${myRank || ""}" data-crews="${crewCount}">
          <div class="tiny dim">Your crew${crew ? ` \xB7 <span class="${myGold ? "xp-gold-name" : ""}">${esc(crew)}</span>` : " (no crew named on your login)"}</div>
          <div class="xp-number" id="crew-xp-total">${numFmt(myXp.totalXp)} XP</div>
          <div class="tiny dim" id="crew-xp-available" data-available="${myRewards.available}" data-spent="${myRewards.spent}">${numFmt(myRewards.available)} XP available to spend \xB7 ${numFmt(myRewards.spent)} XP spent</div>
          <div class="tiny dim" id="crew-xp-rank">${myRank ? `Rank #${myRank} of ${crewCount} crew${crewCount === 1 ? "" : "s"} on the XP leaderboard` : "Not on the crew XP board yet"}</div>
          <div class="flex wrap gap8 mt8" id="crew-xp-rewards" data-rewards="${esc(myRewards.ownedIds.join(","))}">${myRewards.owned.map((rw) => badge(rw.name, rw.tone)).join("")}</div>
          <div class="tiny dim">${numFmt(myXp.installedBundles)} bundles installed \xB7 ${numFmt(myXp.installXp)} XP install \xB7 ${numFmt(myXp.doneJobs)} job${myXp.doneJobs === 1 ? "" : "s"} done \xB7 ${numFmt(myXp.doneXp)} XP job done</div>
          <div class="btn-row mt8"><button class="btn sm ghost" type="button" data-action="crew-rank-share">${icon("send")}Share my rank</button></div>
          <div class="tiny dim mt6">Super XP is separate from career XP and stays with your account. $8.50 + GST buys 2 super tokens (1,700 Super XP). 1 super token = 850 Super XP.</div>
        </div>
        <div class="xp-part" id="crew-partner-xp" data-partner-xp="${partnerXp.totalXp}">
          <div class="tiny dim">Contractor partner \xB7 ${esc(partner.company || partner.name || partner.id)}</div>
          <div class="xp-number" id="crew-partner-xp-total">${numFmt(partnerXp.totalXp)} XP</div>
          <div class="tiny dim">${numFmt(partnerXp.installedBundles)} bundles installed \xB7 ${numFmt(partnerXp.installXp)} XP install \xB7 ${numFmt(partnerXp.doneJobs)} job${partnerXp.doneJobs === 1 ? "" : "s"} done \xB7 ${numFmt(partnerXp.doneXp)} XP job done</div>
        </div>
      </div>
      <div class="tiny dim mt10 xp-rule">Kept separate: crew XP uses this crew's own day logs, and contractor partner XP covers all the partner's crews. 1 XP per whole 10 bundles installed. Job-done XP: 0\u201339 = 10 \xB7 40\u201378 = 15 \xB7 79\u201399 = 20 \xB7 100\u2013149 = 25 \xB7 150\u2013300 = 30, and over 300 stays at 30 XP.</div>
    </div>` : `<div class="card mb18" id="crew-super-only">
      <div class="card-head"><h3>${icon("star")}Super XP</h3><div class="right flex gap8 wrap">${superTokenChipHtml("crew", "", "crew-super-tokens")}<button class="btn xs primary" type="button" data-action="super-xp-open" data-id="account" id="crew-super-xp-open">${icon("star")}Buy Super XP</button></div></div>
      <div class="small muted">Super XP is separate from career XP and stays with your account. $8.50 + GST buys 2 super tokens (1,700 Super XP). 1 super token = 850 Super XP.</div>
    </div>`;
    const jobCard2 = (w) => {
      const p = bundleProgress(w);
      const signedToday = signs.filter((x) => x.woId === w.id && x.date === todayISO());
      return `<div class="card">
        <div class="card-head"><div><h3>${esc(w.address)}</h3><div class="tiny dim">${esc(w.city)}, AB \xB7 ${esc(w.id)} \xB7 ${esc(tradeLabel(w))}</div></div><div class="right">${badge(w.status === "completed" ? "Completed" : "In progress", w.status === "completed" ? "ok" : "tiger")}</div></div>
        <div class="grid g3 spec-grid">
          <div><div class="tiny dim">Crew on the job</div><div style="font-weight:600">${esc(crewOnJob(w) || crew || "Not named")}</div></div>
          <div><div class="tiny dim">Installed</div><div class="num" style="font-weight:650">${numFmt(p.done)} / ${numFmt(p.total)}</div></div>
          <div><div class="tiny dim">Progress</div><div class="num" style="font-weight:650">${Math.round(p.pct)}%</div></div>
        </div>
        <div class="mt10">${bar(p.pct, 100, "viking", true)}</div>
        <div class="mt10">${signedToday.length ? badge(`Safety signed \xB7 ${signedToday.length}`, "ok") : badge("Safety sign-off due today", "warn")}</div>
        <div class="tiny dim mt6">Daily sign-off \xB7 a new signature sheet is needed every working day before the crew starts, not once per job.</div>
        <div class="mt12 flex wrap gap8" style="align-items:center">
          <button class="btn ghost sm" data-action="photo-send" data-id="${esc(w.id)}">${icon("camera")}Send a photo</button>
          <span class="tiny dim">${(w.crewPhotos || []).length ? `${(w.crewPhotos || []).length} of ${CREW_PHOTOS_PER_JOB} sent` : "Deck, detail, finished roof \u2014 the office sees it on the job"}</span>
        </div>
        ${(w.crewPhotos || []).length ? `<div class="crew-photos mt10">${(w.crewPhotos || []).slice(-4).reverse().map((ph) => `<figure class="crew-photo"><a href="${ph.data}" target="_blank" rel="noopener"><img src="${ph.data}" alt="Crew photo from ${esc(w.address)}" loading="lazy" decoding="async"></a><figcaption>${esc(ph.crew || ph.by || "Crew")} \xB7 ${esc(fmtDate(ph.at))}${ph.note ? `<span class="crew-photo-note">${esc(ph.note)}</span>` : ""}</figcaption></figure>`).join("")}</div>` : ""}
        <div class="btn-row mt12">
          <a class="btn ghost sm" href="#/job/${esc(w.id)}">${icon("file")}Work order</a>
          ${w.status !== "completed" ? `<button class="btn primary sm" data-action="crew-log" data-id="${esc(w.id)}">${icon("hammer")}Log daily progress</button>` : ""}
          <button class="btn ${signedToday.length ? "ghost" : "primary"} sm" data-action="safety-open" data-id="${esc(w.id)}">${icon("shield")}${signedToday.length ? "Safety papers" : "Sign today's safety papers"}</button>
          ${w.status !== "completed" ? `<a class="btn primary sm" href="#/checkin/${esc(w.id)}">${icon("check")}Check in on site</a>` : ""}
          <button class="btn ghost sm" data-action="qr-checkin" data-id="${esc(w.id)}">${icon("pin")}Show the code</button>
          <a class="btn ghost sm" href="#/job-chat/${esc(w.id)}">${icon("chat")}Job chat</a>
        </div>
      </div>`;
    };
    return {
      title: "Worker portal",
      eyebrow: "Worker portal",
      html: `
      <div class="page-head">
        <div>
          <div class="flex gap8 mb6"><span id="crew-header-badge"><span class="badge viking${myGold ? " xp-gold-name" : ""}">${esc(`${crew || "Crew member"}${crew ? ` \xB7 ${numFmt(myXp.totalXp)} XP` : ""}`)}</span></span>${partner ? badge(partner.company || partner.name || partner.id, "tiger") : badge("No partner on file", "warn")}</div>
          <h1>${esc(me2.name || "Worker portal")}</h1>
          <div class="lede">${partner ? `You are signed in with ${esc(partner.company || partner.name || partner.id)}${crew ? ` on ${esc(crew)}` : ""}. ` : ""}Your worker portal: your boss's jobs, the work order, safety sign-off, site check-in, schedule and the crew board. Sold prices, bids, fees, payouts, invoices, the partner boss area and the Tiger Striped accounting and books stay closed.</div>
          <div class="flex wrap gap8 mt10" id="crew-trades" data-trades="${esc(myTrades.join(","))}"><span class="tiny dim">Your trades:</span>${myTrades.length ? myTrades.map((t) => badge(tradeName2(t), "viking")).join("") : badge("No trade work logged yet", "muted")}</div>
        </div>
        <div class="actions"><a class="btn ghost" href="#/xp-leaderboard">${icon("star")}XP leaderboard</a><a class="btn primary" href="#/tradesbook">${icon("chat")}TradeSbook</a></div>
      </div>
      ${noServiceCardHtml()}
      ${xpCard}
      ${partner && crew ? xpShopHtml({ kind: "crew", partnerId: partner.id, crew, earned: myXp.totalXp, shopId: "crew-xp-shop" }) : ""}
      <div class="grid g4 mb18">
        ${stat({ k: "Units this week", v: numFmt(myStats ? myStats.weekUnits : 0), s: "logged against your crew" })}
        ${stat({ k: "Units this month", v: numFmt(myStats ? myStats.monthUnits : 0), s: "this calendar month" })}
        ${stat({ k: "Units all time", v: numFmt(myStats ? myStats.units : 0), s: `${myStats ? myStats.dayCount : 0} days on site` })}
        ${stat({ k: "Jobs on the go", v: String(openJobs.length), s: "awarded to your partner" })}
      </div>
      ${partner ? (() => {
        const target = crewTarget(partner, crew);
        if (!target) return "";
        const week = myStats ? myStats.weekUnits : 0;
        const pct = crewTargetPct(week, target);
        return `<div class="card mb18">
          <div class="card-head"><h3>${icon("chart")}This week's target</h3><div class="right">${pct >= 100 ? badge("Target hit", "ok") : badge(`${pct}%`, "tiger")}</div></div>
          <div class="between wrap" style="gap:8px"><div><b class="num" style="font-size:22px">${numFmt(week)}</b> <span class="small muted">of ${numFmt(target)} units</span></div><div class="tiny dim">${pct >= 100 ? `${numFmt(week - target)} over the target` : `${numFmt(target - week)} to go this week`}</div></div>
          <div class="mt10">${bar(Math.min(100, pct), 100, pct >= 100 ? "viking" : "tiger", true)}</div>
          <div class="tiny dim mt8">Set by the office for ${esc(crew || "your crew")}. It counts the units you log on the jobs, nothing else.</div>
        </div>`;
      })() : ""}
      ${partner ? crewStatsGraphsHtml(partner.id, board.map((r) => r.crew), { highlightCrew: crew }) : ""}
      ${partner && (board.length > 1 || boardFiltered) ? `<div class="card mb18" id="crew-board" data-trade="${esc(boardTrade)}" data-period="${esc(boardPeriod)}">
        <div class="card-head"><h3>${icon("chart")}The partner's crews</h3><div class="right flex gap8 wrap">${badge(boardFiltered ? `${boardRows.length} of ${board.length} crews` : `${board.length} crews`, "muted")}${boardFiltered ? badge(`${boardTrade ? tradeName2(boardTrade) : "All trades"} \xB7 ${boardPeriodMeta.label}`, "tiger") : ""}</div></div>
        <div class="tabs mb10" id="crew-board-trades" data-trade="${esc(boardTrade)}" role="tablist" aria-label="Trade">
          <a href="${boardHref("", boardPeriod)}" class="${boardTrade ? "" : "active"}" data-trade="">All trades</a>
          ${boardTradeIds.map((t) => `<a href="${boardHref(t, boardPeriod)}" class="${boardTrade === t ? "active" : ""}" data-trade="${esc(t)}">${esc(tradeName2(t))}</a>`).join("")}
        </div>
        <div class="tabs mb18" id="crew-board-period" data-period="${esc(boardPeriod)}" role="tablist" aria-label="Time range">
          ${XP_PERIODS.map((p) => `<a href="${boardHref(boardTrade, p.id)}" class="${p.id === boardPeriod ? "active" : ""}" data-period="${esc(p.id)}" title="${esc(p.hint)}">${esc(p.label)}</a>`).join("")}
        </div>
        <div class="tbl-wrap"><table class="tbl compact"><thead><tr><th>Crew</th><th class="r">Rank</th><th class="r">XP</th><th class="r">This week</th><th class="r">Target</th><th class="r">Of target</th><th class="r">This month</th><th class="r">All time</th><th class="r">Jobs</th><th class="r">Days</th></tr></thead><tbody>
          ${boardRows.length ? boardRows.map((r) => {
          const target = crewTarget(partner, r.crew);
          const pct = crewTargetPct(r.weekUnits, target);
          const xpTotal = r.xr ? r.xr.totalXp : r.cx.totalXp;
          const xpRank = r.xr ? r.xr.rank : "";
          const rewards = xpOwnedRewards("crew", partner.id, r.crew);
          const gold = rewards.some((rw) => rw.id === "gold");
          return `<tr data-crew="${esc(r.crew)}" data-xp="${xpTotal}" data-xp-rank="${xpRank}" data-rewards="${esc(rewards.map((rw) => rw.id).join(","))}"><td><b class="${gold ? "xp-gold-name" : ""}">${esc(r.crew)}</b>${r.crew === crew ? " (you)" : ""}${rewards.map((rw) => ` ${badge(rw.name, rw.tone)}`).join("")}</td><td class="r num">${xpRank ? `<b>#${xpRank}</b> <span class="tiny dim">of ${boardXp.crews.length}</span>` : "\u2014"}</td><td class="r num"><b>${numFmt(xpTotal)} XP</b></td><td class="r num">${numFmt(r.weekUnits)}</td><td class="r num">${target ? numFmt(target) : "\u2014"}</td><td class="r num">${target ? `${pct}%` : "\u2014"}</td><td class="r num">${numFmt(r.monthUnits)}</td><td class="r num">${numFmt(r.units)}</td><td class="r num">${r.jobCount}</td><td class="r num">${r.dayCount}</td></tr>`;
        }).join("") : `<tr><td colspan="10" class="tiny dim">No ${boardTrade ? `${esc(tradeName2(boardTrade))} ` : ""}crew XP for ${esc(boardPeriodMeta.hint)}. Pick another trade or time range.</td></tr>`}
        </tbody></table></div>
        <div class="tiny dim mt10">Read from the day logs on each job. XP is each crew's own separate total and follows the trade and time tabs; the unit columns stay the all-time crew record. No rates, no fees, no pay \u2014 just the work.</div>
      </div>` : ""}
      <div class="card mb18" id="crew-portal">
        <div class="card-head"><h3>${icon("roof")}Your Tiger Striped worker portal</h3><div class="right">${badge("Worker account", "viking")}</div></div>
        <div class="small muted">Your boss's jobs and work orders are here: the work order with the sold price hidden, the schedule, the job map, the customer's view of progress and photos, the quote portal, the Tiger Market, check-in, Health &amp; Safety, the crew board and TradeSbook. The partner boss area and the Tiger Striped accounting and books stay closed to a worker account.</div>
        <div class="btn-row mt12">
          <a class="btn ghost sm" href="#/today">${icon("sun")}Today</a>
          <a class="btn ghost sm" href="#/xp-leaderboard">${icon("star")}XP leaderboard</a>
          <a class="btn ghost sm" href="#/tradesbook">${icon("chat")}TradeSbook</a>
          <a class="btn ghost sm" href="#/market">${icon("money")}Tiger Market</a>
          <a class="btn ghost sm" href="#/on-site">${icon("pin")}On site now</a>
          <a class="btn ghost sm" href="#/scan">${icon("camera")}Scan a code</a>
          <a class="btn ghost sm" href="#/health-safety">${icon("shield")}Health &amp; Safety</a>
          <a class="btn ghost sm" href="#/map">${icon("pin")}Job map</a>
          <a class="btn ghost sm" href="#/auctions">${icon("gavel")}Auction feed</a>
        </div>
        ${jobs.length ? `<div class="mt14" id="crew-portal-jobs">
          <div class="tiny dim" style="letter-spacing:.08em;text-transform:uppercase;margin-bottom:8px">Customer progress and documents for each job</div>
          ${jobs.map((w) => `<div class="mt8" style="border-top:1px solid var(--line);padding-top:8px;min-width:0">
            <div style="min-width:0"><span class="small" style="font-weight:620;overflow-wrap:anywhere">${esc(w.address)}</span> <span class="tiny dim" style="overflow-wrap:anywhere">${esc(w.id)}</span></div>
            <div class="btn-row mt8">
              <a class="btn ghost sm" href="#/customer-progress/${esc(w.id)}">${icon("camera")}Customer progress</a>
              <a class="btn ghost sm" href="#/customer-documents/${esc(w.id)}">${icon("file")}Customer documents</a>
              <a class="btn ghost sm" href="#/customer-contracts/${esc(w.id)}">${icon("file")}Contracts</a>
            </div>
          </div>`).join("")}
        </div>` : ""}
      </div>
      ${jobs.length ? `<div class="grid g2">${jobs.map(jobCard2).join("")}</div>` : `<div class="card">${emptyState("No jobs on the board yet", partner ? "When your partner wins an auction the job appears here with its progress, the safety papers and the job chat." : "Ask the office to link your login to the partner you work for.")}</div>`}
      <div class="note mt18">${icon("lock")} This login is for the work and for seeing the job the way the homeowner does: the progress and photos, the documents and contracts, the quote portal, the market, the job map, the auction feed and the safety papers, plus the crew board, TradeSbook. Prices, fees, payouts, invoices, escrow and the company books stay with the office.</div>`
    };
  }
  /* The crew's own job list. The two phone tabs a crew login works from, Jobs and
     Active, used to open the crew portal because both screens belonged to the
     office. They now list the work itself: every job the partner won under Jobs,
     and the ones still on the go under Active, each row opening the check-in page
     for that job. No rates, no fees, no money. */
  function crewJobList(kind) {
    const s2 = get();
    const active = kind === "active";
    const day = todayISO();
    const meName = String(currentPersona()?.name || "").trim().toLowerCase();
    const mine = crewOwnJobs(s2);
    const jobs = active ? mine.filter((w) => w.status !== "completed") : mine;
    const finished = mine.length - mine.filter((w) => w.status !== "completed").length;
    const row = (w) => {
      const p = bundleProgress(w);
      const inToday = (w.siteCheckins || []).some((c) => isoDate(c.at) === day && (!meName || String(c.by || "").trim().toLowerCase() === meName));
      const state = w.status === "completed" ? "Completed" : inToday ? "You are in" : active ? "Not in yet" : "In progress";
      const arrival = w.crewArrival ? (w.crewArrival.onTime ? badge("On time", "ok") : badge(`Late \xB7 ${esc(lateMinutesLabel(w.crewArrival.lateMinutes))}`, "warn")) : "";
      const signedToday = (s2.roofing?.safetySignoffs || []).filter((x) => x && x.woId === w.id && x.date === day);
      return `<div class="list-item crew-pick">
        <div class="ico">${icon(active ? "hammer" : "file")}</div>
        <div class="main">
          <a href="#/job/${esc(w.id)}" style="color:inherit;text-decoration:none;display:block">
            <div class="t">${esc(w.address)}</div>
            <div class="s">${esc(w.id)} \xB7 ${esc(w.city)}, AB \xB7 ${esc(tradeLabel(w))}</div>
            ${active ? `<div class="mt8">${bar(p.pct, 100, "viking", true)}</div><div class="tiny dim mt6">${numFmt(p.done)} of ${numFmt(p.total)} installed</div>` : ""}
          </a>
          <div class="flex wrap gap6 mt8"><a class="btn xs ghost" href="#/job/${esc(w.id)}">${icon("file")}Open work order</a>${w.status !== "completed" && w.contractorContract?.signedAt ? `<button class="btn xs ${signedToday.length ? "ghost" : "primary"}" data-action="safety-open" data-id="${esc(w.id)}">${icon("shield")}${signedToday.length ? "Safety papers" : "Sign today's safety papers"}</button>` : ""}${w.status !== "completed" ? `<a class="btn xs primary" href="#/checkin/${esc(w.id)}">${icon("check")}Check in</a>` : ""}</div>
        </div>
        <div class="right"><div class="flex col gap6" style="align-items:flex-end">${badge(state, w.status === "completed" || inToday ? "ok" : "tiger")}${w.status !== "completed" ? (signedToday.length ? badge(`Safety signed \xB7 ${signedToday.length}`, "ok") : badge("Safety due today", "warn")) : ""}${arrival}</div></div>
      </div>`;
    };
    return {
      title: active ? "Jobs in progress" : "My jobs",
      eyebrow: "Crew",
      html: `
      <div class="page-head">
        <div>
          <h1>${active ? "Jobs in progress" : "My jobs"}</h1>
          <div class="lede">${active ? `The jobs your boss has on the go right now${jobs.length ? `. ${jobs.length} to work \xB7 open the work order or check in` : ""}.` : `Every job your boss won, newest first${jobs.length ? ` \xB7 ${jobs.length} in all` : ""}. Open the work order to read the scope, with the sold price hidden. No fees or invoices.`}</div>
        </div>
        <div class="actions">
          <a class="btn ghost" href="#/on-site">${icon("pin")}On site now</a>
          ${get().role === "worker" ? `<a class="btn ghost" href="#/crew">${icon("users")}Worker portal</a>` : ""}
        </div>
      </div>
      ${jobs.length ? `<div class="card"><div class="list">${jobs.map(row).join("")}</div>
        <div class="tiny dim mt10">${active ? `Tap a job to check in on site.${finished ? ` ${finished} finished job${finished === 1 ? "" : "s"} from this partner ${finished === 1 ? "sits" : "sit"} under Jobs.` : ""}` : "Tap a job to check in on site; the office sees the same list on the job."}</div></div>` : `<div class="card">${emptyState(active ? "Nothing on the go" : "No jobs on the board yet", active ? `Every job your partner won is finished${finished ? ` \xB7 the ${finished} finished job${finished === 1 ? " is" : "s are"} under Jobs` : ""}.` : "When your partner wins an auction the job appears here with its progress, the safety papers and the job chat.", { icon: active ? "check" : "hammer", href: active ? "#/work-orders" : "#/crew", label: active ? "Open my jobs" : "Open my crew" })}</div>`}`
    };
  }
  function tradesbookPage() {
    const book = tsBook();
    const posts = book.posts || [];
    const me = tsMe();
    const s2 = get();
    const isPremium = typeof premiumIsActive === "function" && premiumIsActive(s2);
    const boostCost = tsBoostCostFor(s2);
    const spender = xpSpender();
    const filter = book.filter || "hot";
    const q = String(book.q || "").trim().toLowerCase();
    const hot = [...posts].filter((p) => tsDaysAgo(p.at) < 1).sort((a, b) => tsScore(b) - tsScore(a) || tsHot(b) - tsHot(a))[0];
    const ui = { openComments: tsOpenComments, openWho: tsOpenWho, commentPhoto: tsCommentPhoto, topId: hot && tsScore(hot) > 0 ? hot.id : null };
    const matches = (p) => {
      if (!q) return true;
      const hay = [p.body, p.author?.name, p.tag, tsKindFor(p).label, ...(p.comments || []).map((c) => c.body), ...((p.poll?.options || []).map((o) => o.text))]
        .join(" ").toLowerCase();
      return hay.includes(q);
    };
    const shown = posts.filter((p) => {
      if (!matches(p)) return false;
      if (filter === "photos") return (p.photos || []).length > 0;
      if (filter === "selfies") return (p.photos || []).some((ph) => ph.selfie);
      if (filter === "wins") return p.tag === "wins" || tsKindFor(p).id === "win";
      if (filter === "safety") return p.tag === "safety" || tsKindFor(p).id === "safety";
      if (filter === "questions") return tsKindFor(p).id === "question";
      if (filter === "unanswered") return tsKindFor(p).id === "question" && !p.answered;
      if (filter === "tips") return tsKindFor(p).id === "tip";
      if (filter === "polls") return Boolean(p.poll);
      if (filter === "following") return tsFollowing(tsName(p.author));
      if (filter === "tags") {
        const tags = tsTagFollows();
        const hay = String(p.body || "").toLowerCase();
        return tags.some((t) => hay.includes(t));
      }
      if (filter === "saved") return tsIsSaved(p.id);
      if (filter === "mine") return tsName(p.author) === me.name;
      return true;
    }).sort((a, b) => {
      const ba = tsBoostActive(a);
      const bb = tsBoostActive(b);
      if (ba !== bb) return ba ? -1 : 1;
      return filter === "new" ? Date.parse(b.at || "") - Date.parse(a.at || "") : tsHot(b) - tsHot(a);
    });
    const today = posts.filter((p) => tsDaysAgo(p.at) < 1).length;
    const upTotal = posts.reduce((n4, p) => n4 + (p.votes?.up || []).length, 0);
    const hands = new Set(posts.map((p) => tsName(p.author))).size;
    const activity = tsActivity(posts, me);
    const seen = book.seen?.[me.name] || "";
    const unread = activity.filter((e) => Date.parse(e.at) > Date.parse(seen || 0)).length;
    const filters = [
      ["hot", "Hot"],
      ["new", "Newest"],
      ["following", "Following"],
      ["tags", "Tags I follow"],
      ["photos", "Pictures"],
      ["selfies", "Selfies"],
      ["questions", "Questions"],
      ["unanswered", "Unanswered"],
      ["tips", "Tips"],
      ["polls", "Polls"],
      ["wins", "Wins"],
      ["safety", "Safety"],
      ["saved", "Saved"],
      ["mine", "Mine"]
    ];
    return {
      title: "TradeSbook",
      eyebrow: "Crew feed \u00b7 sales, partners and the office",
      html: `
      <div class="ts-page">
        <header class="ts-deck">
          <div class="ts-stripe" aria-hidden="true"></div>
          <div class="ts-deck-inner">
            <div>
              <div class="ts-kicker">${icon("chat")}Tiger Striped crew \u00b7 Alberta</div>
              <h1 class="ts-wordmark">TradeSbook</h1>
              <p class="ts-lede">The Chalk Line \u2014 the wall for the crews that swing the hammers. Post the work, post the save, ask the board a question and put up the picture that made the day. Vote for what helped you and tell the crew why. Every post and every photo takes comments, the votes are never anonymous, and a partner or sales name links to their page.</p>
              <div class="ts-herorow">
                <span class="ts-chip">${icon("users")}${hands} on the board</span>
                <span class="ts-chip">${icon("bolt")}${today} posted today</span>
                <span class="ts-chip">${icon("star")}${upTotal} upvotes this week</span>
                <span class="ts-chip">${icon("users")}${tsFollows().length} following</span>
                ${spender ? `<span class="ts-chip ts-xp-chip" id="ts-xp-balance" data-xp-available="${spender.available}" data-boost-cost="${boostCost}" title="Spend XP to boost your own post">${icon("star")}${numFmt(spender.available)} XP available \xB7 boost ${numFmt(boostCost)} XP${isPremium ? " · Premium 50% off" : ""}</span>${superTokenChipHtml(spender.kind, spender.partnerId, "ts-super-tokens")}` : ""}
                <span class="ts-chip ts-premium-boost-chip" id="${isPremium ? "ts-premium-boost-active" : "ts-premium-boost-upsell"}">${icon("spark")}${isPremium ? `Tiger Premium boost rate · ${numFmt(boostCost)} XP` : `Tiger Premium: boost 125 XP instead of 250 · ${isPremium ? "" : "<a href=\"#/premium\">See Tiger Premium</a>"}`}</span>
                ${tsStreak(posts, me.name) > 1 ? `<span class="ts-chip ts-chip-hot">${icon("flame")}${tsStreak(posts, me.name)}-day streak</span>` : ""}
                <button type="button" class="ts-chip ts-chip-btn${tsActivityOpen ? " on" : ""}" data-ts-activity>${icon("bell")}Activity${unread ? ` \u00b7 ${unread} new` : ""}</button>
                <span class="ts-chip">${icon("shield")}Work only</span>
              </div>
            </div>
            <div class="ts-hero-mark" aria-hidden="true"><span>TS</span></div>
          </div>
        </header>

        ${tsActivityOpen ? `<section class="card ts-activity">
          <div class="card-head"><h3>${icon("bell")}Activity</h3><div class="right">${badge(unread ? `${unread} new` : "All read", unread ? "warn" : "ok")}</div></div>
          ${activity.length ? activity.map((e) => `<div class="ts-act-row">
            ${tsAvatar(e.who, e.role || "sales")}
            <div class="ts-act-main"><b>${tsPersonHtml(e.who, e.role)}</b> ${esc(e.text)}${e.post ? ` \u00b7 <i>${esc(String(e.post.body || "").slice(0, 52))}\u2026</i>` : ""}</div>
            <span class="ts-act-when">${esc(tsAgo(e.at))}</span>
            <span class="ts-act-kind">${icon(tsActivityIcon(e.kind))}</span>
          </div>`).join("") : `<div class="ts-quiet">Nothing yet. Post a job and the board answers.</div>`}
          <button type="button" class="btn sm ghost mt10" data-ts-activity-close>${icon("check")}Mark all read</button>
        </section>` : ""}

        ${tsLiveHtml(posts, me)}

        ${tsStoryBarHtml(me)}
        ${tsSnapTrayHtml(me)}

        ${phoneDeck(shown.filter((p) => (p.photos || []).length).slice(0, 12).map((p) => {
          const ph = p.photos[0];
          const picCount = (p.photos || []).length;
          return {
            attrs: `data-ts-lightbox="0" data-ts-post-id="${esc(p.id)}"`,
            image: esc(tsPhotoSrc(ph)),
            compact: true,
            tags: `${badge(tsTradeOf(p.tag).label, "viking")}${badge(tsKindOf(p.kind).label, "muted")}`,
            title: esc(ph.caption || String(p.body || "").slice(0, 64) || "Job picture"),
            sub: `${esc(tsName(p.author))}${p.author?.company ? ` \xB7 ${esc(p.author.company)}` : ""} \xB7 ${esc(tsAgo(p.at))}`,
            value: String(tsScore(p)),
            valueKey: "cred",
            lines: [["Comments", String((p.comments || []).length)], ["Pictures", String(picCount)]],
            metaKey: "Pictures",
            meta: String(picCount),
            cta: picCount > 1 ? "View pictures" : "View picture"
          };
        }), "Swipe for the next job picture")}

        <div class="ts-filters">
          ${filters.map(([id, label]) => `<button type="button" class="ts-filter${filter === id ? " on" : ""}" data-ts-filter="${id}">${esc(label)}</button>`).join("")}
          <span class="ts-filters-gap"></span>
          <label class="ts-search">${icon("search")}<input data-ts-search value="${esc(book.q || "")}" placeholder="Search the Chalk Line" aria-label="Search TradeSbook"></label>
          <span class="ts-filter-note">${icon("clock")}${shown.length} post${shown.length === 1 ? "" : "s"}</span>
          ${/^#[a-z0-9][a-z0-9_-]{1,24}$/.test(q) ? tsTagFollowBtn(q, true) : ""}
        </div>

        <div class="ts-shell">
          <div class="ts-feed">
            <div class="ts-feed-head">
              <div>
                <div class="ts-kicker">${icon("chat")}The feed</div>
                <h2 class="ts-chalk">The Chalk Line</h2>
              </div>
              <p class="ts-chalk-sub">The wall the crews write on \u2014 the job, the save, the question and the picture that made the day.</p>
            </div>
            ${tsComposerHtml(me, tsDraft)}
            ${shown.length ? shown.map((p) => tsPostHtml(p, me, ui)).join("") : `<div class="card ts-empty">${filter === "tags"
              ? `<b>Nothing under the tags you follow yet.</b><br>Follow a tag in <i>Tags on the board</i> down the side \u2014 every post carrying it lands here.`
              : filter === "following"
              ? `<b>Nobody you follow has posted yet.</b><br>Tap Follow on a sales associate or a partner down the side \u2014 their posts land here, and their name opens their page.`
              : filter === "saved"
                ? `<b>Nothing saved yet.</b><br>Tap Save on a post you want to come back to \u2014 a trick, a spec, a detail worth copying.`
                : filter === "unanswered"
                  ? `<b>Every question has an answer.</b><br>Ask one of your own \u2014 the crews read this board on the drive home, and a good answer is worth more than an upvote.`
                : filter === "mine"
                  ? `<b>Nothing of yours on the board yet.</b><br>Post the job you are on, or the save that got you out of trouble.`
                  : q
                    ? `<b>Nothing matches \u201c${esc(q)}\u201d.</b><br>Try a trade, a name, or a word off the post.`
                    : `<b>Nothing under this filter yet.</b><br>Be the first to put it up there.`}</div>`}
          </div>
          ${tsAsideHtml(posts, me, book)}
        </div>
        ${tsStoryViewerHtml()}
        ${tsSnapViewerHtml(me)}
      </div>`
    };
  }
  /* ---- what the page keeps between renders ---- */
  var tsDraft = { body: "", tag: "", kind: "site", onJob: false, selfie: false, photos: [], poll: [], pollOpen: false, warning: null };
  var tsOpenComments = /* @__PURE__ */ new Set();
  var tsOpenWho = /* @__PURE__ */ new Set();
  var tsCommentPhoto = /* @__PURE__ */ new Map();
  var tsLightbox = null;
  var tsStoryOpen = null;
  var tsStoryTimer = null;
  var tsStoryDraft = { open: false, src: "", caption: "", warning: null, to: "" };
  var tsSnapOpen = null;
  var tsSnapQuick = null;
  var tsSnapQuickText = "";
  var tsStoryWho = false;
  var tsStoryDeadline = 0;
  var tsStoryLeftMs = 0;
  var tsActivityOpen = false;
  var tsEditing = null;
  var tsDeleteArm = null;
  var tsOnPage = () => (location.hash || "").replace(/^#\/?/, "").split("/")[0] === "tradesbook";
  /* The viewer is lifted out to the page body so it covers the app's header and tab
     bar. It lives outside the app container, so it has to be cleared by hand on the
     next paint and whenever the board is left. */
  /* Double tap a post and the heart pops where the thumb landed, like every other
     feed the crews already use. */
  var tsHeartBurst = (card, x, y) => {
    if (!card) return;
    const box = card.getBoundingClientRect();
    const heart = document.createElement("span");
    heart.className = "ts-heart";
    heart.setAttribute("aria-hidden", "true");
    heart.style.left = `${Math.round(x - box.left)}px`;
    heart.style.top = `${Math.round(y - box.top)}px`;
    heart.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>';
    card.appendChild(heart);
    heart.addEventListener("animationend", () => heart.remove());
    setTimeout(() => heart.remove(), 1200);
  };
  var tsStoryUnmount = () => {
    document.querySelectorAll("body > .ts-story-view").forEach((el) => el.remove());
  };
  /* The picture viewer is mounted straight on the page body, one copy only, so its
     close button and picture sit above the app header and tab bar. */
  var tsLightboxPaint = () => {
    let root = document.getElementById("ts-lightbox-root");
    if (!tsLightbox) {
      if (root) root.remove();
      return;
    }
    if (!root) {
      root = document.createElement("div");
      root.id = "ts-lightbox-root";
      document.body.appendChild(root);
    }
    root.innerHTML = tsLightboxHtml(tsBook().posts || []);
  };
  var tsPaint = () => {
    if (!tsOnPage()) {
      tsStoryUnmount();
      tsLightbox = null;
      tsLightboxPaint();
      return;
    }
    tsStoryUnmount();
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    tsLightboxPaint();
    requestAnimationFrame(() => {
      const viewer = document.querySelector(".ts-page .ts-story-view");
      if (viewer && viewer.parentElement !== document.body) document.body.appendChild(viewer);
    });
  };
  window.addEventListener("hashchange", () => {
    if (!tsOnPage()) {
      tsStoryOpen = null;
      tsSnapOpen = null;
      tsStoryStop();
      tsCamStop();
      tsLightbox = null;
      tsLightboxPaint();
    }
    if (!tsOnPage() || !tsStoryOpen) tsStoryUnmount();
  });
  var tsFindPost = (id) => (tsBook().posts || []).find((p) => p.id === id) || null;
  var tsPhotoData = (file) => shrinkPhotoFile(file);
  /* ---- in-app camera: shoot the picture without leaving the board ---- */
  var tsCam = null;
  var tsCamMarkup = (mode) => `<video class="ts-cam-video" autoplay playsinline muted data-ts-cam-video></video>
    <div class="ts-cam-top">
      <button type="button" class="ts-cam-btn" data-ts-cam-flip>${icon("camera")}Flip</button>
      <button type="button" class="ts-cam-btn" data-ts-cam-close>${icon("x")}Close</button>
    </div>
    <div class="ts-cam-note" data-ts-cam-note hidden></div>
    <div class="ts-cam-bar">
      <button type="button" class="ts-cam-shutter" data-ts-cam-shoot aria-label="Take the picture"><span></span></button>
      <p class="ts-cam-hint">${mode === "story" ? "The shot goes on your story, or straight to one person" : "The shot drops into the post \u2014 caption it after"}</p>
    </div>`;
  var tsCamStop = () => {
    if (!tsCam) return;
    try { (tsCam.stream?.getTracks() || []).forEach((t) => t.stop()); } catch (err) {}
    tsCam.el?.remove();
    tsCam = null;
  };
  var tsCamRun = async () => {
    const cam = tsCam;
    if (!cam) return;
    const video = cam.el.querySelector("[data-ts-cam-video]");
    const note = cam.el.querySelector("[data-ts-cam-note]");
    const shoot = cam.el.querySelector("[data-ts-cam-shoot]");
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("no-camera-api");
      cam.stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: cam.facing === "user" ? "user" : { ideal: "environment" }, width: { ideal: 1600 }, height: { ideal: 1600 } }
      });
      if (tsCam !== cam) {
        cam.stream.getTracks().forEach((t) => t.stop());
        return;
      }
      video.srcObject = cam.stream;
      video.style.transform = cam.facing === "user" ? "scaleX(-1)" : "none";
      video.play().catch(() => {});
      cam.live = true;
      note.hidden = true;
      shoot.disabled = false;
    } catch (err) {
      cam.live = false;
      cam.el.classList.add("failed");
      note.hidden = false;
      note.innerHTML = `<b>No camera feeding through</b><span>Allow the camera when the browser asks for it. If this phone or laptop has none, close this and use \u201cPick a picture\u201d instead.</span><button type="button" class="btn sm ghost" data-ts-cam-close>Close</button>`;
      shoot.disabled = true;
    }
  };
  var tsCamShoot = () => {
    const cam = tsCam;
    if (!cam || !cam.live) return;
    const video = cam.el.querySelector("[data-ts-cam-video]");
    const w = video.videoWidth || 0;
    const h = video.videoHeight || 0;
    if (!w || !h) {
      toast("One second", "The camera is still warming up \u2014 tap the shutter again.", "warn");
      return;
    }
    const scale = Math.min(1, 1600 / Math.max(w, h));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    const ctx = canvas.getContext("2d");
    if (cam.facing === "user") {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const data = shrinkCanvasPhoto(canvas);
    const mode = cam.mode;
    tsCamStop();
    if (mode === "story") {
      if (!tsStoryDraft.open) tsStoryDraft = { open: true, src: "", caption: "", warning: null, to: "" };
      tsStoryDraft.src = data;
      tsStoryDraft.warning = null;
    } else {
      if (tsDraft.photos.length >= 4) {
        toast("Four is the limit", "A post holds four pictures. Take one out first.", "warn");
        return;
      }
      tsDraft.photos.push({ data, caption: "", selfie: Boolean(tsDraft.selfie && tsDraft.onJob) });
    }
    tsPaint();
    toast("Picture taken", mode === "story" ? "It is in your story draft \u2014 write the line, pick who gets it, then send." : "It is in the post \u2014 caption it, then post it.", "ok");
  };
  var tsCamOpen = (mode) => {
    tsCamStop();
    const el = document.createElement("div");
    el.className = "ts-cam";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-label", "Camera");
    el.innerHTML = tsCamMarkup(mode);
    document.body.appendChild(el);
    tsCam = { mode, facing: "environment", stream: null, el, live: false };
    el.addEventListener("click", (ev) => {
      if (ev.target.closest("[data-ts-cam-close]")) {
        ev.preventDefault();
        tsCamStop();
        return;
      }
      if (ev.target.closest("[data-ts-cam-flip]")) {
        ev.preventDefault();
        if (!tsCam) return;
        tsCam.facing = tsCam.facing === "user" ? "environment" : "user";
        try { (tsCam.stream?.getTracks() || []).forEach((t) => t.stop()); } catch (err) {}
        tsCam.stream = null;
        const shot = tsCam.el.querySelector("[data-ts-cam-shoot]");
        if (shot) shot.disabled = true;
        tsCamRun();
        return;
      }
      if (ev.target.closest("[data-ts-cam-shoot]")) {
        ev.preventDefault();
        tsCamShoot();
      }
    });
    tsCamRun();
  };
  /* ---- posting ---- */
  document.addEventListener("submit", (e) => {
    const form = e.target.closest("form[data-ts-post]");
    if (form) {
      if (!tsOnPage()) return;
      e.preventDefault();
      const body = String(new FormData(form).get("body") || tsDraft.body || "").trim();
      const verdict = tsPolicy(body, tsDraft);
      if (!verdict.ok) {
        tsDraft.warning = { title: verdict.title, msg: verdict.msg };
        tsPaint();
        toast(verdict.title, verdict.msg, "warn");
        return;
      }
      if (!TS_TRADES.some((t) => t.id === tsDraft.tag) && !tsDraft.onJob && !tsDraft.photos.length) {
        tsDraft.warning = { title: "Pick a trade", msg: "Tap the trade this belongs to, so the next crew can find it.", danger: true };
        tsPaint();
        return;
      }
      const book = tsBook();
      const me = tsMe();
      const options = (tsDraft.poll || []).map((o) => String(o || "").trim()).filter(Boolean);
      const post = {
        id: tsId(),
        at: (/* @__PURE__ */ new Date()).toISOString(),
        author: { name: me.name, role: me.role, company: me.company },
        body,
        tag: TS_TRADES.some((t) => t.id === tsDraft.tag) ? tsDraft.tag : "roofing",
        kind: options.length >= 2 && tsDraft.kind === "site" ? "question" : tsDraft.kind || "site",
        onJob: Boolean(tsDraft.onJob),
        selfie: Boolean(tsDraft.selfie && tsDraft.onJob),
        photos: tsDraft.photos.map((p) => ({ data: p.data, caption: p.caption || "", selfie: Boolean(p.selfie && tsDraft.onJob) })),
        poll: options.length >= 2 ? { options: options.map((text, i) => ({ id: `o${i + 1}`, text })), votes: {} } : null,
        votes: { up: [], down: [] },
        comments: []
      };
      book.posts = [post, ...(book.posts || [])];
      tsDraft = { body: "", tag: "", kind: "site", onJob: false, selfie: false, photos: [], poll: [], pollOpen: false, warning: null };
      book.filter = "new";
      save();
      tsPaint();
      tsBurst();
      toast("On the board", post.poll ? "Question is up with the poll. The crews can vote on it now." : "Your post is up front. Every crew on the board can vote and comment on it now.", "ok");
      return true;
    }
    const quickReply = e.target.closest("form[data-ts-snap-quick]");
    if (quickReply) {
      if (!tsOnPage()) return;
      e.preventDefault();
      const text = String(quickReply.querySelector('input[name="text"]')?.value || "").trim();
      if (!text) return true;
      const snap = tsSnaps().find((x) => x.id === quickReply.getAttribute("data-ts-snap-quick"));
      if (!snap) return true;
      const me = tsMe();
      snap.replies = Array.isArray(snap.replies) ? snap.replies : [];
      snap.replies.push({ id: tsId(), at: (/* @__PURE__ */ new Date()).toISOString(), author: { name: me.name, role: me.role }, body: text.slice(0, 140), fromTray: true });
      tsSnapQuick = null;
      tsSnapQuickText = "";
      save();
      tsPaint();
      toast("Reply sent", `It goes back to ${String(tsName(snap.from)).split(" ")[0]}. The snip stays unopened \u2014 your one look is still there.`, "ok");
      return true;
    }
    const snipReply = e.target.closest("form[data-ts-snap-reply]");
    if (snipReply) {
      if (!tsOnPage()) return;
      e.preventDefault();
      const input = snipReply.querySelector('input[name="text"]');
      const text = String(input?.value || "").trim();
      if (!text) return;
      const snap = tsSnaps().find((x) => x.id === snipReply.getAttribute("data-ts-snap-reply"));
      if (!snap) return;
      const me = tsMe();
      snap.replies = Array.isArray(snap.replies) ? snap.replies : [];
      snap.replies.push({ id: tsId(), at: (/* @__PURE__ */ new Date()).toISOString(), author: { name: me.name, role: me.role }, body: text.slice(0, 140) });
      snap.openedAt = snap.openedAt || (/* @__PURE__ */ new Date()).toISOString();
      save();
      tsSnapOpen = null;
      tsPaint();
      toast("Reply sent", `It goes back to ${String(tsName(snap.from)).split(" ")[0]} under the snip \u2014 not on the board, and nobody else sees it.`, "ok");
      return true;
    }
    const replyForm = e.target.closest("form[data-ts-story-reply]");
    if (replyForm) {
      if (!tsOnPage()) return;
      e.preventDefault();
      const input = replyForm.querySelector('input[name="body"]');
      const text = String(input?.value || "").trim();
      if (text.length < 1) return;
      const item = (tsBook().stories || []).find((x) => x.id === replyForm.getAttribute("data-ts-story-reply"));
      if (!item) return;
      const me = tsMe();
      item.replies = Array.isArray(item.replies) ? item.replies : [];
      item.replies.push({ id: tsId(), at: (/* @__PURE__ */ new Date()).toISOString(), author: { name: me.name, role: me.role }, body: text });
      save();
      tsPaint();
      tsStoryRun();
      toast("Reply sent", `It is under ${String(tsName(item.author)).split(" ")[0]}'s snap, for them to read.`, "ok");
      return true;
    }
    const storyForm = e.target.closest("form[data-ts-story-form]");
    if (storyForm) {
      if (!tsOnPage()) return;
      e.preventDefault();
      if (!tsStoryDraft.src) {
        tsStoryDraft.warning = "Pick the picture first \u2014 a story is the shot, the line under it is the caption.";
        tsPaint();
        return;
      }
      const caption = String(tsStoryDraft.caption || "").trim();
      const foul = TS_NEGATIVE.find((w) => caption.toLowerCase().includes(w));
      if (foul) {
        tsStoryDraft.warning = "Keep it useful \u2014 shut down the idea if you have to, not the man.";
        tsPaint();
        return;
      }
      const me = tsMe();
      const book = tsBook();
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      if (tsStoryDraft.to) {
        book.snaps = [...(book.snaps || []), {
          id: tsId(),
          at: nowIso,
          from: { name: me.name, role: me.role, company: me.company },
          to: tsStoryDraft.to,
          src: tsStoryDraft.src,
          caption,
          openedAt: null
        }];
        const who = tsStoryDraft.to.split(" ")[0];
        tsStoryDraft = { open: false, src: "", caption: "", warning: null, to: "" };
        save();
        tsPaint();
        tsBurst();
        toast("Snip sent", `It lands on ${who}'s board as a red ring. One open and it is gone.`, "ok");
        return true;
      }
      book.stories = [...(book.stories || []), {
        id: tsId(),
        at: nowIso,
        expiresAt: new Date(Date.now() + TS_STORY_MS).toISOString(),
        author: { name: me.name, role: me.role, company: me.company },
        src: tsStoryDraft.src,
        caption,
        views: [],
        replies: []
      }];
      tsStoryDraft = { open: false, src: "", caption: "", warning: null, to: "" };
      save();
      tsPaint();
      tsBurst();
      toast("Story is up", "It heads the stories row for twenty-four hours, then it clears itself off the board.", "ok");
      return true;
    }
    const eform = e.target.closest("form[data-ts-edit-form]");
    if (eform) {
      if (!tsOnPage()) return;
      e.preventDefault();
      const post = tsFindPost(eform.getAttribute("data-ts-edit-form"));
      if (!post) return;
      const text = String(new FormData(eform).get("body") || "").trim();
      const verdict = tsPolicy(text, { onJob: post.onJob, photos: post.photos || [], poll: post.poll?.options || [] });
      if (!verdict.ok) {
        toast(verdict.title, verdict.msg, "warn");
        return;
      }
      post.body = text;
      post.editedAt = (/* @__PURE__ */ new Date()).toISOString();
      tsEditing = null;
      save();
      tsPaint();
      toast("Post updated", "The change is on the board.", "ok");
      return true;
    }
    const cform = e.target.closest("form[data-ts-comment]");
    if (cform) {
      if (!tsOnPage()) return;
      e.preventDefault();
      const id = cform.getAttribute("data-ts-comment");
      const post = tsFindPost(id);
      const input = cform.querySelector('input[name="body"]');
      const text = String(input?.value || "").trim();
      if (!post) return;
      if (text.length < 2) return toast("Say something", "A word or two is enough.", "warn");
      const foul = TS_NEGATIVE.find((w) => text.toLowerCase().includes(w));
      if (foul) return toast("Keep it useful", "Shut down the idea if you have to, not the man. Say what you would do instead.", "warn");
      const photoRaw = cform.querySelector('input[name="photo"]')?.value;
      const me = tsMe();
      post.comments = [...(post.comments || []), {
        id: tsId(),
        at: (/* @__PURE__ */ new Date()).toISOString(),
        author: { name: me.name, role: me.role },
        body: text,
        photo: photoRaw === "" || photoRaw == null ? null : Number(photoRaw)
      }];
      save();
      tsPaint();
      setTimeout(() => {
        const again = document.querySelector(`.ts-lightbox form[data-ts-comment="${id}"] input[name="body"]`);
        again?.focus();
      }, 40);
      return true;
    }
  }, true);
  /* ---- pictures, poll text, typing ---- */
  document.addEventListener("change", async (e) => {
    const storyTo = e.target.closest("[data-ts-story-to]");
    if (storyTo && storyTo.type === "radio") {
      const names = tsRoster().map((r) => r.name).filter((n) => n !== tsMe().name);
      tsStoryDraft.to = storyTo.value ? names[0] || "" : "";
      tsPaint();
      return;
    }
    const storyPerson = e.target.closest("[data-ts-story-person]");
    if (storyPerson) {
      tsStoryDraft.to = storyPerson.value;
      tsPaint();
      return;
    }
    const storyPicker = e.target.closest("[data-ts-story-photo]");
    if (storyPicker) {
      if (!tsOnPage()) return;
      const file = (storyPicker.files || [])[0];
      storyPicker.value = "";
      if (!file) return;
      const data = await tsPhotoData(file);
      if (!data) {
        tsStoryDraft.warning = "That file could not be read. A JPEG or a PNG off the phone always works.";
        tsPaint();
        return;
      }
      tsStoryDraft.src = data;
      tsStoryDraft.warning = null;
      tsPaint();
      return;
    }
    const picker = e.target.closest("[data-ts-photos]");
    if (picker) {
      if (!tsOnPage()) return;
      const files = Array.from(picker.files || []).slice(0, 4 - tsDraft.photos.length);
      picker.value = "";
      if (!files.length) return;
      for (const file of files) {
        const data = await tsPhotoData(file);
        if (!data) {
          toast("Picture not added", "That file could not be read. Try a JPEG or a PNG.", "warn");
          continue;
        }
        tsDraft.photos.push({ data, caption: "", selfie: Boolean(tsDraft.selfie && tsDraft.onJob) });
      }
      tsDraft.warning = null;
      tsPaint();
      return;
    }
    const caption = e.target.closest("[data-ts-photo-caption]");
    if (caption) {
      const i = Number(caption.getAttribute("data-ts-photo-caption"));
      if (tsDraft.photos[i]) tsDraft.photos[i].caption = caption.value;
      return;
    }
    const onJob = e.target.closest("[data-ts-onjob]");
    if (onJob) {
      tsDraft.onJob = onJob.checked;
      if (!tsDraft.onJob) tsDraft.selfie = false;
      tsDraft.photos = tsDraft.photos.map((p) => ({ ...p, selfie: tsDraft.onJob && p.selfie }));
      tsPaint();
      return;
    }
    const selfie = e.target.closest("[data-ts-selfie]");
    if (selfie) {
      if (!tsDraft.onJob) {
        toast("On-the-job selfies only", "Tick On the job first \u2014 the board is for work, and a selfie counts when you are on the site.", "warn");
        selfie.checked = false;
        return;
      }
      tsDraft.selfie = selfie.checked;
      tsDraft.photos = tsDraft.photos.map((p) => ({ ...p, selfie: selfie.checked }));
      tsPaint();
      return;
    }
    const search = e.target.closest("[data-ts-search]");
    if (search) {
      const book = tsBook();
      book.q = search.value;
      save();
      tsPaint();
      requestAnimationFrame(() => {
        const again = document.querySelector("[data-ts-search]");
        if (again) {
          again.focus();
          again.setSelectionRange(again.value.length, again.value.length);
        }
      });
    }
  }, true);
  /* ---- typing: body and poll options ---- */
  document.addEventListener("input", (e) => {
    if (!tsOnPage()) return;
    const quickField = e.target.closest(".ts-snap-quick-form input[name=text]");
    if (quickField) {
      tsSnapQuickText = quickField.value;
      return;
    }
    const storyCap = e.target.closest("[data-ts-story-caption]");
    if (storyCap) {
      tsStoryDraft.caption = storyCap.value;
      return;
    }
    const area = e.target.closest('form[data-ts-post] textarea[name="body"]');
    if (area) {
      tsDraft.body = area.value;
      const counter = document.querySelector(".ts-counter");
      if (counter) {
        const left = 1200 - area.value.length;
        counter.textContent = left > 100 ? `${left} characters left` : left > 0 ? `Getting long \u2014 ${left} left` : "At the limit";
      }
      return;
    }
    const opt = e.target.closest("[data-ts-poll-opt]");
    if (opt) {
      const i = Number(opt.getAttribute("data-ts-poll-opt"));
      while (tsDraft.poll.length < 2) tsDraft.poll.push("");
      tsDraft.poll[i] = opt.value;
    }
  }, true);
  /* ---- clicks ---- */
  document.addEventListener("click", (e) => {
    if (!tsOnPage()) return;
    if (e.target.closest("[data-ts-compose-focus]")) {
      const field = document.querySelector(".ts-composer textarea, .ts-composer input[type=text]");
      if (field) {
        field.scrollIntoView({ behavior: "smooth", block: "center" });
        field.focus();
      }
      return;
    }
    const boostBtn = e.target.closest("[data-ts-boost]");
    if (boostBtn) {
      const post = tsFindPost(boostBtn.getAttribute("data-ts-boost"));
      if (!post) return;
      const me = tsMe();
      if (tsName(post.author) !== me.name) return toast("Only the author can boost", "Boost your own post.", "warn");
      if (tsBoostActive(post)) return toast("Already boosted", "This post is pinned until its boost runs out.", "info");
      const s2 = get();
      const premium = typeof premiumIsActive === "function" && premiumIsActive(s2);
      const spender = xpSpender();
      const cost = tsBoostCostFor(s2);
      if (!spender) return toast("No XP to spend", "Sign in as a partner or crew to use XP.", "warn");
      if (spender.available < cost) return toast("Not enough XP", `You need ${numFmt(cost - spender.available)} more XP to boost this post.`, "warn");
      const boostTokens = superUpgradeTokens(spender.kind, spender.partnerId);
      openModal({
        title: `Boost this post for ${numFmt(cost)} XP?`,
        subtitle: `Pinned at the top of TradeSbook for ${XP_TRADESBOOK_BOOST.hours} hours`,
        submitLabel: `Spend ${numFmt(cost)} XP and boost`,
        action: "ts-boost-confirm",
        body: `<div class="note">${icon("spark")} This spends ${numFmt(cost)} XP from ${numFmt(spender.available)} available${premium ? ` with your Tiger Premium 50% discount (${numFmt(XP_TRADESBOOK_BOOST.cost)} XP normally)` : ""}. Your post sits at the top of the feed with a Boosted badge for ${XP_TRADESBOOK_BOOST.hours} hours. Career XP and rank stay the same. This cannot be undone.</div>
          ${boostTokens >= 1 ? `<label class="mk-xp-check" for="ts-boost-super" id="ts-boost-super-box"><input type="checkbox" id="ts-boost-super" value="1"> <span><b>Super XP upgrade: add 1 super token (${numFmt(SUPER_TOKEN_XP)} Super XP)</b> and your post stays pinned for ${XP_TRADESBOOK_SUPER_BOOST.hours} hours with a Super Boosted badge. You have ${superTokensWord(boostTokens)}.</span></label>` : ""}
          <p class="small muted mt10">${esc(String(post.body || "").slice(0, 140))}${String(post.body || "").length > 140 ? "\u2026" : ""}</p>
          <input type="hidden" id="ts-boost-id" value="${esc(post.id)}">`
      });
      return;
    }
    const hashTag = e.target.closest("[data-ts-hashtag]");
    if (hashTag) {
      const book = tsBook();
      book.q = `#${hashTag.getAttribute("data-ts-hashtag")}`;
      book.filter = "new";
      save();
      tsPaint();
      return;
    }
    /* ---- stories ---- */
    if (e.target.closest("[data-ts-snap-close]")) {
      tsSnapClose();
      return;
    }
    const snapTile = e.target.closest("[data-ts-snap]");
    if (snapTile) {
      tsSnapOpenSnap(snapTile.getAttribute("data-ts-snap"));
      return;
    }
    const quickOpen = e.target.closest("[data-ts-snap-quick-open]");
    if (quickOpen) {
      tsSnapQuick = quickOpen.getAttribute("data-ts-snap-quick-open");
      tsSnapQuickText = "";
      tsPaint();
      requestAnimationFrame(() => {
        const field = document.querySelector(".ts-snap-quick-form input[name=text]");
        if (field) field.focus();
      });
      return;
    }
    if (e.target.closest("[data-ts-snap-quick-cancel]")) {
      tsSnapQuick = null;
      tsSnapQuickText = "";
      tsPaint();
      return;
    }
    const followTag = e.target.closest("[data-ts-follow-tag]");
    if (followTag) {
      const tag = followTag.getAttribute("data-ts-follow-tag");
      const now = tsTagToggle(tag);
      tsPaint();
      toast(now ? `Following ${tag}` : `Unfollowed ${tag}`, now ? `Every post tagged ${tag} lands under Tags I follow.` : `You can follow it again from Tags on the board.`, now ? "ok" : "warn");
      return;
    }
    const camBtn = e.target.closest("[data-ts-camera]");
    if (camBtn) {
      tsCamOpen(camBtn.getAttribute("data-ts-camera"));
      return;
    }
    const reactBtn = e.target.closest("[data-ts-react]");
    if (reactBtn) {
      const emoji = reactBtn.getAttribute("data-ts-react");
      const kind = reactBtn.getAttribute("data-ts-react-kind");
      const id = reactBtn.getAttribute("data-ts-react-id");
      const me = tsMe();
      const reactRow = { id: tsId(), at: new Date().toISOString(), author: { name: me.name, role: me.role }, emoji };
      if (kind === "snip") {
        const reactSnap = tsSnaps().find((x) => x.id === id);
        if (!reactSnap) return;
        reactSnap.reactions = Array.isArray(reactSnap.reactions) ? reactSnap.reactions : [];
        reactSnap.reactions.push(reactRow);
        reactSnap.openedAt = reactSnap.openedAt || reactRow.at;
        save();
        tsSnapOpen = null;
        tsPaint();
        toast("Reaction sent", `${emoji} goes back to ${String(tsName(reactSnap.from)).split(" ")[0]} under the snip — nobody else sees it.`, "ok");
        return;
      }
      if (kind === "story") {
        const reactStory = (tsBook().stories || []).find((x) => x.id === id);
        if (!reactStory) return;
        reactStory.reactions = Array.isArray(reactStory.reactions) ? reactStory.reactions : [];
        reactStory.reactions.push(reactRow);
        save();
        tsPaint();
        tsStoryRun();
        toast("Reaction sent", `${emoji} sits under ${String(tsName(reactStory.author)).split(" ")[0]}'s story for them to see.`, "ok");
      }
      return;
    }
    if (e.target.closest("[data-ts-story-who]")) {
      tsStoryWho = !tsStoryWho;
      tsPaint();
      tsStoryRun();
      return;
    }
    const storyRemove = e.target.closest("[data-ts-story-remove]");
    if (storyRemove) {
      tsStoryRemove(storyRemove.getAttribute("data-ts-story-remove"));
      return;
    }
    if (e.target.closest("[data-ts-story-close]")) {
      tsStoryClose();
      return;
    }
    if (e.target.closest("[data-ts-story-next]")) {
      tsStoryStep(1);
      return;
    }
    if (e.target.closest("[data-ts-story-prev]")) {
      tsStoryStep(-1);
      return;
    }
    if (e.target.closest("[data-ts-story-new]")) {
      tsStoryDraft = { open: true, src: "", caption: "", warning: null };
      tsPaint();
      return;
    }
    if (e.target.closest("[data-ts-story-cancel]")) {
      tsStoryDraft = { open: false, src: "", caption: "", warning: null };
      tsPaint();
      return;
    }
    const storyTile = e.target.closest("[data-ts-story]");
    if (storyTile) {
      const name = storyTile.getAttribute("data-ts-story");
      const group = tsStoryGroups().find((g) => g.name === name);
      if (!group) return;
      const firstUnseen = group.items.findIndex((x) => !tsStorySeenBy(x));
      tsStoryBegin(name, firstUnseen < 0 ? 0 : firstUnseen);
      return;
    }
    if (e.target.closest("[data-ts-lightbox-close]") && !e.target.closest(".ts-lightbox-inner")) {
      tsLightbox = null;
      tsPaint();
      return;
    }
    const closeX = e.target.closest(".ts-lightbox-x");
    if (closeX) {
      tsLightbox = null;
      tsPaint();
      return;
    }
    const lightbox = e.target.closest("[data-ts-lightbox]");
    if (lightbox) {
      tsLightbox = { postId: lightbox.getAttribute("data-ts-post-id"), index: Number(lightbox.getAttribute("data-ts-lightbox")) || 0 };
      tsPaint();
      return;
    }
    const activity = e.target.closest("[data-ts-activity]");
    if (activity) {
      tsActivityOpen = !tsActivityOpen;
      if (tsActivityOpen) {
        const book = tsBook();
        book.seen = { ...(book.seen || {}), [tsMe().name]: (/* @__PURE__ */ new Date()).toISOString() };
        save();
      }
      tsPaint();
      return;
    }
    if (e.target.closest("[data-ts-activity-close]")) {
      tsActivityOpen = false;
      tsPaint();
      return;
    }
    const saveBtn = e.target.closest("[data-ts-save]");
    if (saveBtn) {
      const id = saveBtn.getAttribute("data-ts-save");
      const list = tsSavedList();
      const at = list.indexOf(id);
      if (at >= 0) list.splice(at, 1); else list.push(id);
      save();
      tsPaint();
      toast(at >= 0 ? "Unsaved" : "Saved", at >= 0 ? "Off your list." : "On your Saved list \u2014 under the Saved filter.", "ok");
      return;
    }
    const pollVote = e.target.closest("[data-ts-poll-vote]");
    if (pollVote) {
      const post = tsFindPost(pollVote.getAttribute("data-ts-post-id"));
      const optionId = pollVote.getAttribute("data-ts-poll-vote");
      if (!post?.poll) return;
      const me = tsMe().name;
      const had = (post.poll.votes?.[optionId] || []).some((v) => tsName(v) === me);
      post.poll.votes = post.poll.votes || {};
      (post.poll.options || []).forEach((o) => {
        post.poll.votes[o.id] = (post.poll.votes[o.id] || []).filter((v) => tsName(v) !== me);
      });
      if (!had) post.poll.votes[optionId] = [...(post.poll.votes[optionId] || []), { name: me, at: (/* @__PURE__ */ new Date()).toISOString() }];
      save();
      tsPaint();
      return;
    }
    const kindBtn = e.target.closest("[data-ts-kind]");
    if (kindBtn) {
      const id = kindBtn.getAttribute("data-ts-kind");
      tsDraft.kind = id;
      if (id === "safety" && !tsDraft.tag) tsDraft.tag = "safety";
      tsPaint();
      return;
    }
    if (e.target.closest("[data-ts-poll-on]")) {
      tsDraft.pollOpen = true;
      while (tsDraft.poll.length < 2) tsDraft.poll.push("");
      tsPaint();
      return;
    }
    if (e.target.closest("[data-ts-poll-off]")) {
      tsDraft.poll = [];
      tsDraft.pollOpen = false;
      tsPaint();
      return;
    }
    if (e.target.closest("[data-ts-poll-add]")) {
      while (tsDraft.poll.length < 2) tsDraft.poll.push("");
      tsDraft.poll.push("");
      tsPaint();
      return;
    }
    const pollDel = e.target.closest("[data-ts-poll-del]");
    if (pollDel) {
      tsDraft.poll.splice(Number(pollDel.getAttribute("data-ts-poll-del")), 1);
      tsPaint();
      return;
    }
    const fireBtn = e.target.closest("[data-ts-fire]");
    if (fireBtn) {
      const post = tsFindPost(fireBtn.getAttribute("data-ts-fire"));
      if (!post) return;
      const me = tsMe().name;
      const already = tsFired(post);
      post.fire = (post.fire || []).filter((v) => tsName(v) !== me);
      if (!already) post.fire.push({ name: me, at: (/* @__PURE__ */ new Date()).toISOString() });
      save();
      tsPaint();
      return;
    }
    const accept = e.target.closest("[data-ts-accept]");
    if (accept) {
      const post = tsFindPost(accept.getAttribute("data-ts-accept"));
      const cid = accept.getAttribute("data-ts-comment-id");
      if (!post || !cid) return;
      if (post.answered && post.answered.commentId === cid) {
        delete post.answered;
        save();
        tsPaint();
        toast("Answer taken back", "The question is open on the board again.", "info");
        return;
      }
      const list = post.comments || [];
      const idx = list.findIndex((c, i) => (c.id || `i${i}`) === cid);
      const c = list[idx];
      if (!c) return;
      post.answered = { commentId: cid, by: tsName(c.author), at: (/* @__PURE__ */ new Date()).toISOString(), body: c.body, markedBy: tsMe().name };
      save();
      tsPaint();
      toast("Marked as the answer", `${tsName(c.author)}'s reply is pinned under the question for the next crew that hits it.`, "ok");
      return;
    }
    const editBtn = e.target.closest("[data-ts-edit]");
    if (editBtn) {
      const id = editBtn.getAttribute("data-ts-edit");
      tsEditing = tsEditing === id ? null : id;
      tsDeleteArm = null;
      tsPaint();
      setTimeout(() => {
        const ta = document.querySelector(`form[data-ts-edit-form="${id}"] textarea`);
        if (ta) {
          ta.focus();
          ta.setSelectionRange(ta.value.length, ta.value.length);
        }
      }, 40);
      return;
    }
    if (e.target.closest("[data-ts-edit-cancel]")) {
      tsEditing = null;
      tsPaint();
      return;
    }
    const delBtn = e.target.closest("[data-ts-delete]");
    if (delBtn) {
      const id = delBtn.getAttribute("data-ts-delete");
      if (tsDeleteArm !== id) {
        tsDeleteArm = id;
        tsPaint();
        toast("Sure?", "Tap Delete for good to take it off the board. Nobody will see it after that.", "info");
        return;
      }
      const book = tsBook();
      book.posts = (book.posts || []).filter((p) => p.id !== id);
      tsDeleteArm = null;
      tsEditing = null;
      save();
      tsPaint();
      toast("Off the board", "Your post is gone.", "ok");
      return;
    }
    const jump = e.target.closest("[data-ts-jump]");
    if (jump) {
      const id = jump.getAttribute("data-ts-jump");
      tsOpenComments.add(id);
      tsDeleteArm = null;
      tsPaint();
      setTimeout(() => {
        const el = document.getElementById(`post-${id}`);
        if (el) {
          el.scrollIntoView({ block: "center", behavior: "smooth" });
          el.classList.add("ts-flash");
          setTimeout(() => el.classList.remove("ts-flash"), 1400);
        }
      }, 60);
      return;
    }
    const vote = e.target.closest("[data-ts-vote]");
    if (vote) {
      const post = tsFindPost(vote.getAttribute("data-ts-post-id"));
      if (!post) return;
      const dir = vote.getAttribute("data-ts-vote");
      const me = tsMe().name;
      post.votes = post.votes || { up: [], down: [] };
      post.votes.up = (post.votes.up || []).filter((v) => tsName(v) !== me);
      post.votes.down = (post.votes.down || []).filter((v) => tsName(v) !== me);
      const hadIt = (vote.getAttribute("aria-pressed") === "true");
      if (!hadIt) post.votes[dir].push({ name: me, at: (/* @__PURE__ */ new Date()).toISOString() });
      save();
      tsPaint();
      return;
    }
    const who = e.target.closest("[data-ts-who]");
    if (who) {
      const id = who.getAttribute("data-ts-who");
      if (tsOpenWho.has(id)) tsOpenWho.delete(id); else tsOpenWho.add(id);
      tsPaint();
      return;
    }
    const open = e.target.closest("[data-ts-open-comments]");
    if (open) {
      const id = open.getAttribute("data-ts-open-comments");
      if (tsOpenComments.has(id)) tsOpenComments.delete(id); else tsOpenComments.add(id);
      tsPaint();
      return;
    }
    const onPhoto = e.target.closest("[data-ts-comment-photo]");
    if (onPhoto) {
      const id = onPhoto.getAttribute("data-ts-post-id");
      const idx = Number(onPhoto.getAttribute("data-ts-comment-photo"));
      tsCommentPhoto.set(id, idx);
      tsOpenComments.add(id);
      tsPaint();
      setTimeout(() => {
        const form = document.querySelector(`form[data-ts-comment="${id}"]`);
        const input = form?.querySelector('input[name="photo"]');
        if (input) input.value = String(idx);
        form?.querySelector('input[name="body"]')?.focus();
      }, 30);
      return;
    }
    const tag = e.target.closest("[data-ts-tag]");
    if (tag) {
      const id = tag.getAttribute("data-ts-tag");
      tsDraft.tag = tsDraft.tag === id ? "" : id;
      tsDraft.warning = null;
      tsPaint();
      return;
    }
    const drop = e.target.closest("[data-ts-drop-photo]");
    if (drop) {
      tsDraft.photos.splice(Number(drop.getAttribute("data-ts-drop-photo")), 1);
      tsPaint();
      return;
    }
    const filter = e.target.closest("[data-ts-filter]");
    if (filter) {
      tsBook().filter = filter.getAttribute("data-ts-filter");
      save();
      tsPaint();
      return;
    }
    const followBtn = e.target.closest("[data-ts-follow]");
    if (followBtn) {
      const name = followBtn.getAttribute("data-ts-follow");
      const list = tsFollows();
      const key = String(name).trim().toLowerCase();
      const at = list.findIndex((n) => String(n).trim().toLowerCase() === key);
      const book = tsBook();
      const me = tsMe().name;
      if (at >= 0) {
        list.splice(at, 1);
        if (book.followedAt?.[me]) delete book.followedAt[me][name];
        save();
        tsPaint();
        toast("Unfollowed", `${name} is off your Following feed.`, "info");
      } else {
        list.push(name);
        book.followedAt = { ...(book.followedAt || {}), [me]: { ...(book.followedAt?.[me] || {}), [name]: (/* @__PURE__ */ new Date()).toISOString() } };
        save();
        tsPaint();
        toast("Following", `${name} is on your Following feed. Tap the name to open ${tsPerson(name)?.kind === "contractor" ? "their star card" : "their page in the sales den"}.`, "ok");
      }
      return;
    }
    const rules = e.target.closest("[data-ts-rules]");
    if (rules) {
      const book = tsBook();
      book.rulesAck = { ...(book.rulesAck || {}), [tsMe().name]: (/* @__PURE__ */ new Date()).toISOString() };
      save();
      tsPaint();
      toast("Signed off", "You are on the rules. Work only, credit the crew, no burying people.", "ok");
      return;
    }
    const share = e.target.closest("[data-ts-share]");
    if (share) {
      const post = tsFindPost(share.getAttribute("data-ts-share"));
      if (!post) return;
      const url = `${location.origin}${location.pathname}#/tradesbook`;
      const text = `${tsName(post.author)} on TradeSbook: ${String(post.body || "").split("\n")[0].slice(0, 90)} \u2014 ${url}`;
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(text).then(() => toast("Copied", "The link to TradeSbook is on your clipboard \u2014 send it to the crew.", "ok")).catch(() => toast("TradeSbook", url, "info"));
      } else {
        toast("TradeSbook", url, "info");
      }
      return;
    }
  }, true);
  document.addEventListener("dblclick", (e) => {
    if (!tsOnPage()) return;
    if (e.target.closest("button, a, input, textarea, select, form, .ts-vote-rail, .ts-story-view, .ts-lightbox")) return;
    const card = e.target.closest(".ts-post");
    if (!card) return;
    const id = card.id.replace(/^post-/, "");
    const post = tsFindPost(id);
    if (!post) return;
    const me = tsMe();
    post.votes = post.votes || { up: [], down: [] };
    post.votes.up = post.votes.up || [];
    post.votes.down = (post.votes.down || []).filter((v) => tsName(v) !== me.name);
    if (!post.votes.up.some((v) => tsName(v) === me.name)) {
      post.votes.up.push({ name: me.name, at: (/* @__PURE__ */ new Date()).toISOString() });
      save();
    }
    tsPaint();
    requestAnimationFrame(() => tsHeartBurst(document.getElementById(`post-${id}`), e.clientX, e.clientY));
  }, true);
  /* Swipe the full-size picture left or right for the next photo in the post. */
  var tsLightSwipe = null;
  document.addEventListener("pointerdown", (e) => {
    if (!tsOnPage() || !tsLightbox || !e.target.closest || e.pointerType === "mouse") return;
    if (!e.target.closest(".ts-lightbox")) return;
    tsLightSwipe = { id: e.pointerId, x: e.clientX, y: e.clientY };
  }, true);
  document.addEventListener("pointerup", (e) => {
    if (!tsLightSwipe || tsLightSwipe.id !== e.pointerId) return;
    const s = tsLightSwipe;
    tsLightSwipe = null;
    if (!tsLightbox) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
    const post = tsFindPost(tsLightbox.postId);
    const n = (post?.photos || []).length;
    if (n < 2) return;
    tsLightbox.index = ((tsLightbox.index + (dx < 0 ? 1 : -1)) % n + n) % n;
    tsPaint();
  }, true);
  document.addEventListener("pointercancel", () => { tsLightSwipe = null; }, true);
  /* Hold the picture to stop the story, let go and it carries on. */
  document.addEventListener("pointerdown", (e) => {
    if (!tsOnPage() || !tsStoryOpen) return;
    if (e.target.closest(".ts-story-img")) tsStoryPause();
  }, true);
  document.addEventListener("pointerup", () => {
    if (tsStoryOpen) tsStoryResume();
  }, true);
  document.addEventListener("pointercancel", () => {
    if (tsStoryOpen) tsStoryResume();
  }, true);
  document.addEventListener("keydown", (e) => {
    if (!tsOnPage()) return;
    if (e.key === "Escape" && tsSnapQuick) {
      tsSnapQuick = null;
      tsSnapQuickText = "";
      tsPaint();
      return;
    }
    if (e.key === "Escape" && tsCam) {
      tsCamStop();
      return;
    }
    if (e.key === "Escape" && tsSnapOpen) {
      tsSnapClose();
      return;
    }
    if (e.key === "Escape" && tsStoryOpen) {
      tsStoryClose();
      return;
    }
    if (e.key === "Escape" && tsLightbox) {
      tsLightbox = null;
      tsPaint();
    }
  }, true);
