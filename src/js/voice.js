  // files/js/voice.js
  /* Drive with Reno. The microphone stays open while the panel is open, the
     phone's best Canadian voice reads the answers back, and every action is
     taken on a real button or a real page that is already in the app. Pages are
     found from the same written map Ask Reno uses. A free-form question goes to
     Reno's AI, which can also choose a visible button by its exact label. */

  var voiceDriveSession = false;
  var voiceDriveAwake = false;
  var VOICE_WAKE_PHRASE = "Hey Reno";
  var voiceDriveRecognition = null;
  var voiceDriveListening = false;
  var voiceDriveSpeaking = false;
  var voiceDriveRestart = 0;
  var voiceDriveSpeechTimer = 0;
  var voiceDriveAfterSpeech = null;
  var voiceDrivePending = null;
  var voiceDrivePendingTimer = 0;
  var voiceDriveJobChoices = null;
  var voiceDriveAttentionTargets = [];
  var voiceDriveAttentionAt = 0;
  var voiceDriveGateResults = { send: "", money: "", job: "" };
  var voiceDriveHistory = [];
  var voiceDriveLastHeard = "";
  var voiceDriveCurrentVoice = null;
  var voiceDriveWakeLock = null;
  var voiceDriveBusy = false;
  var voiceDriveThinking = false;
  var voiceDriveMounted = false;
  var voiceDriveVoicesWired = false;
  var voiceDrivePanel = null;
  var voiceDriveTurn = 0;
  var voiceDriveSayToken = 0;
  var voiceDriveWakeTail = "";
  var voiceDriveWakeTailAt = 0;
  var voiceDriveWakeTimer = 0;
  var voiceDriveStepTimer = 0;
  var voiceDriveChimeContext = null;
  var voiceDriveChimeLevel = 70;
  var VOICE_CHIME_KEY = "tsf-voice-chime";
  var VOICE_ACTION_KEY = "tsf-voice-actions";
  var voiceDriveActionLog = [];

  var VOICE_CAREFUL = /(^|\b)(pay|payment|send|sent|email|mail|submit|delete|remove|release|approve|accept|sign|award|hire|decline|reset|sign out|log out|clear|archive|publish|post|save|record|charge|transfer|refund|void|cancel job|mark paid|stop job|confirm|complete|update customer|fund|collect payment|take balance|mark as sent|file it|credit|change order|create invoice|move to saved|reopen|reverse|close month|close & award)(\b|$)/i;

  function voiceDriveNormalize(value) {
    return String(value || "")
      .toLowerCase()
      .replace(/[\u2019']/g, "")
      .replace(/[^a-z0-9]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  /* One or two letters of difference is normal in a cab or beside a saw: the
     phone hears "rino" for "reno" and "stripe" for "striped". */
  function voiceDriveNear(word, target, limit) {
    const a = String(word || "");
    const b = String(target || "");
    if (a === b) return true;
    if (!a || !b || Math.abs(a.length - b.length) > limit) return false;
    let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i += 1) {
      const row = [i];
      for (let j = 1; j <= b.length; j += 1) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        row[j] = Math.min(row[j - 1] + 1, previous[j] + 1, previous[j - 1] + cost);
      }
      previous = row;
    }
    return previous[b.length] <= limit;
  }

  /* "Hey Reno" and "Tiger Striped" are the wake phrases. Filler at the start
     is ignored, so "um, hey rino, open money" still wakes and leaves "open
     money" as the command. "open the reno page" does not wake. */
  function voiceDriveWakeMatch(value) {
    const clean = voiceDriveNormalize(value);
    if (!clean) return { woke: false, text: "" };
    const words = clean.split(" ");
    const filler = new Set(["um", "uh", "er", "ah", "ok", "okay", "so", "right", "well", "hey", "hi", "hello", "yo", "please", "there"]);
    let index = 0;
    while (index < words.length && index < 5 && filler.has(words[index])) index += 1;
    if (words[index] === "excuse" && words[index + 1] === "me") index += 2;
    while (index < words.length && index < 5 && filler.has(words[index])) index += 1;
    const first = words[index] || "";
    const second = words[index + 1] || "";
    let used = 0;
    if (first === "tiger" && (second === "striped" || voiceDriveNear(second, "striped", 1))) used = 2;
    else if (first && first[0] === "r" && first.length >= 4 && voiceDriveNear(first, "reno", 1)) used = 1;
    else if (first && voiceDriveNear(first, "tigerstriped", 1)) used = 1;
    else if (first && voiceDriveNear(first, "tiger", 1)) used = 1;
    if (!used) return { woke: false, text: clean };
    const rest = words.slice(index + used).join(" ").replace(/^please\s+/, "").trim();
    return { woke: true, text: rest };
  }

  function voiceDriveWakeJoin(previous, current) {
    const prev = String(previous || "").trim();
    const next = String(current || "").trim();
    if (!prev) return next;
    if (!next) return prev;
    if (voiceDriveWakeMatch(next).woke) return next;
    const prevWake = voiceDriveWakeMatch(prev);
    if (prevWake.woke && !prevWake.text) return `${prev} ${next}`.trim();
    return next;
  }

  /* A radio saying the wake phrase alone should not leave the microphone
     waiting all afternoon. It sleeps again after nine quiet seconds. */
  function voiceDriveArmWakeWindow() {
    clearTimeout(voiceDriveWakeTimer);
    voiceDriveStatus("Listening for the command\u2026", "ok");
    voiceDriveWakeTimer = setTimeout(() => {
      if (!voiceDriveSession || !voiceDriveAwake || voiceDriveSpeaking || voiceDriveThinking) return;
      voiceDriveAwake = false;
      voiceDriveStatus(`Say "${VOICE_WAKE_PHRASE}" to start.`, "ok");
      voiceDriveSleepChime();
      voiceDriveSay("I am asleep again. Say Hey Reno when you need me.");
    }, 9000);
  }

  /* Created on the microphone tap, which is the user gesture browsers require
     before any sound. No audio file and no extra prompt. */
  function voiceDriveChimePrepare() {
    if (voiceDriveChimeContext) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try {
      voiceDriveChimeContext = new Audio();
      if (voiceDriveChimeContext.state === "suspended") voiceDriveChimeContext.resume().catch(() => {});
    } catch (err) {
      voiceDriveChimeContext = null;
    }
  }

  /* The volume is saved on this device, not in the account, so a phone in a cab
     and a tablet in the office can use different levels. */
  function voiceDriveChimeLoad() {
    try {
      const saved = Number(localStorage.getItem(VOICE_CHIME_KEY));
      if (Number.isFinite(saved) && saved >= 0 && saved <= 100) return saved;
    } catch (err) {
    }
    return 70;
  }

  function voiceDriveChimeStore(level) {
    try {
      localStorage.setItem(VOICE_CHIME_KEY, String(level));
    } catch (err) {
    }
  }

  function voiceDriveChimeNotes(notes) {
    voiceDriveChimePrepare();
    const ctx = voiceDriveChimeContext;
    if (!ctx) return;
    const level = Math.max(0, Math.min(100, Number(voiceDriveChimeLevel) || 0)) / 100;
    if (!level) return;
    try {
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      const start = ctx.currentTime + 0.01;
      const note = (frequency, at, duration, volume) => {
        const oscillator = ctx.createOscillator();
        const gain = ctx.createGain();
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(frequency, at);
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume * level), at + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
        oscillator.connect(gain);
        gain.connect(ctx.destination);
        oscillator.start(at);
        oscillator.stop(at + duration + 0.02);
      };
      notes.forEach((tone) => note(tone.frequency, start + tone.at, tone.duration, tone.volume));
    } catch (err) {
    }
  }

  /* Two soft, rising notes: audible over a cab or a saw without sounding like
     a warning. The wake word is accepted before this plays, so a phone with no
     audio still carries on with the command. */
  function voiceDriveChime() {
    voiceDriveChimeNotes([
      { frequency: 880, at: 0, duration: 0.12, volume: 0.075 },
      { frequency: 1174.66, at: 0.1, duration: 0.16, volume: 0.06 },
    ]);
  }

  /* A lower, softer pair when Reno stops listening, so it is clearly different
     from the wake chime and does not sound like a warning. */
  function voiceDriveSleepChime() {
    voiceDriveChimeNotes([
      { frequency: 783.99, at: 0, duration: 0.13, volume: 0.05 },
      { frequency: 523.25, at: 0.12, duration: 0.2, volume: 0.04 },
    ]);
  }

  function voiceDriveMicWarn(title, detail) {
    voiceDriveSession = false;
    voiceDriveListening = false;
    clearTimeout(voiceDriveRestart);
    voiceDriveWakeLockOff();
    voiceDriveStatus(title, "bad");
    const box = document.getElementById("voice-mic-warn");
    if (box) {
      box.textContent = `${title}. ${detail}`;
      box.dataset.title = title;
      box.hidden = false;
    }
    if (typeof toast === "function") toast(title, detail, "warn");
    const orb = document.getElementById("voice-orb");
    if (orb) orb.dataset.listening = "0";
    const button = document.getElementById("voice-drive-button");
    if (button) button.dataset.listening = "0";
  }

  function voiceDriveStatus(text, tone) {
    const el = document.getElementById("voice-status");
    if (el) {
      el.textContent = text;
      el.dataset.tone = tone || "";
    }
    const button = document.getElementById("voice-drive-button");
    if (button) {
      button.dataset.listening = voiceDriveListening ? "1" : "0";
      button.dataset.speaking = voiceDriveSpeaking ? "1" : "0";
    }
    if (voiceDrivePanel) voiceDrivePanel.dataset.listening = voiceDriveListening ? "1" : "0";
    const orb = document.getElementById("voice-orb");
    if (orb) orb.dataset.listening = voiceDriveListening ? "1" : "0";
  }

  function voiceDriveHeard(text) {
    voiceDriveLastHeard = String(text || "");
    const el = document.getElementById("voice-heard");
    if (el) {
      el.textContent = voiceDriveLastHeard;
      el.hidden = !voiceDriveLastHeard;
    }
  }

  function voiceDrivePageTitle() {
    const t = document.querySelector(".topbar-title .t");
    const eyebrow = document.querySelector(".topbar-title .eyebrow");
    return [eyebrow && eyebrow.textContent, t && t.textContent].filter(Boolean).join(" \u00B7 ").trim();
  }

  function voiceDriveRoute() {
    try {
      return parseHash().route || "";
    } catch (err) {
      return String(location.hash || "").replace(/^#\/?/, "").split("/")[0] || "";
    }
  }

  function voiceDrivePick() {
    const list = typeof speechSynthesis !== "undefined" ? speechSynthesis.getVoices() : [];
    if (!list || !list.length) return null;
    const score = (v) => {
      const lang = String(v.lang || "").replace("_", "-").toLowerCase();
      const name = String(v.name || "").toLowerCase();
      let n = 0;
      if (lang === "en-ca") n += 12;
      else if (lang.indexOf("en-ca") === 0) n += 10;
      else if (lang === "en-us" || lang.indexOf("en-us") === 0) n += 5;
      else if (lang.indexOf("en-gb") === 0) n += 4;
      else if (lang.indexOf("en") === 0) n += 2;
      else return -1;
      if (v.localService) n += 2;
      if (/natural|neural|premium|enhanced/.test(name)) n += 8;
      if (/google|microsoft|samantha|daniel|karen|moira|ava|allison|siri/.test(name)) n += 4;
      if (/compact|espeak|festival|robot/.test(name)) n -= 5;
      return n;
    };
    return list.slice().sort((a, b) => score(b) - score(a))[0] || null;
  }

  function voiceDriveSay(text, done) {
    const words = String(text || "").trim();
    voiceDriveAfterSpeech = typeof done === "function" ? done : null;
    if (!words) {
      if (voiceDriveAfterSpeech) {
        const next = voiceDriveAfterSpeech;
        voiceDriveAfterSpeech = null;
        next();
      }
      return;
    }
    if (typeof speechSynthesis === "undefined" || typeof SpeechSynthesisUtterance === "undefined") {
      toast("Voice answer", words, "info");
      if (voiceDriveAfterSpeech) {
        const next = voiceDriveAfterSpeech;
        voiceDriveAfterSpeech = null;
        next();
      }
      return;
    }
    clearTimeout(voiceDriveSpeechTimer);
    const token = ++voiceDriveSayToken;
    try {
      speechSynthesis.cancel();
    } catch (err) {
    }
    if (voiceDriveListening) {
      voiceDriveSpeaking = true;
      try {
        voiceDriveRecognition && voiceDriveRecognition.abort();
      } catch (err) {
      }
    }
    const utter = new SpeechSynthesisUtterance(words);
    const voice = voiceDriveCurrentVoice || voiceDrivePick();
    voiceDriveCurrentVoice = voice;
    if (voice) {
      utter.voice = voice;
      utter.lang = voice.lang || "en-CA";
    } else {
      utter.lang = "en-CA";
    }
    utter.rate = 0.98;
    utter.pitch = 0.96;
    utter.volume = 1;
    const finish = () => {
      if (token !== voiceDriveSayToken) return;
      clearTimeout(voiceDriveSpeechTimer);
      if (!voiceDriveSpeaking) return;
      voiceDriveSpeaking = false;
      const micWarning = document.getElementById("voice-mic-warn");
      if (voiceDrivePending) voiceDriveStatus(`Waiting for yes: ${voiceDrivePending.label}.`, "wait");
      else if (micWarning && !micWarning.hidden) voiceDriveStatus(micWarning.dataset.title || "The microphone is unavailable", "bad");
      else voiceDriveStatus(voiceDriveSession ? voiceDriveAwake ? "Listening. Say a command." : `Say "${VOICE_WAKE_PHRASE}" to start.` : "Voice is stopped.", "ok");
      const next = voiceDriveAfterSpeech;
      voiceDriveAfterSpeech = null;
      if (next) next();
      if (voiceDriveSession) voiceDriveStartRecognition(420);
    };
    utter.onend = finish;
    utter.onerror = finish;
    voiceDriveSpeaking = true;
    voiceDriveStatus("Speaking\u2026", "speak");
    /* A phone that never fires the end event must not leave the microphone
       shut forever. Stop waiting after the longest sensible reading. */
    voiceDriveSpeechTimer = setTimeout(finish, Math.max(5000, Math.min(45000, words.length * 92)));
    try {
      speechSynthesis.speak(utter);
    } catch (err) {
      finish();
    }
  }

  function voiceDriveStopSpeech() {
    voiceDriveSayToken += 1;
    clearTimeout(voiceDriveSpeechTimer);
    voiceDriveSpeaking = false;
    voiceDriveAfterSpeech = null;
    try {
      if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
    } catch (err) {
    }
  }

  function voiceDriveHelp() {
    voiceDriveSay("Start with Hey Reno. On a noisy site, say the wake phrase and the command together. Then I can open any page in your menu: say open the money page, open customer documents, or open the jobs page. I can open a job by customer, address or work order number: say open the Smith job. If two customers or addresses match, I ask which job. I can press a button you can see: say press download PDF, or email the statement. I always ask before I send, pay or change a job. I can read just the page intro, scroll down, go back, or answer a question about the books. Say what needs attention for the top three items, then follow the first item to open it. You can also join two commands with then. Questions go to an AI provider, so do not say passwords or payment card numbers. Say stop listening when you are done.");
    voiceDriveStatus("Listening. Say a command.", "ok");
  }

  function voiceDriveReadPage() {
    const title = voiceDrivePageTitle() || "this page";
    const first = document.querySelector("#view p, #view .small.muted, #view .note");
    const raw = first ? String(first.textContent || "").replace(/\s+/g, " ").trim() : "";
    const opening = (raw.match(/[^.!?]+[.!?]+/) || [raw])[0].trim();
    const intro = opening.length > 240 ? `${opening.slice(0, 240).replace(/\s+\S*$/, "")}\u2026` : opening;
    const out = [`You are on ${title}.`];
    if (intro) out.push(intro);
    else out.push("This page has no written introduction I can read aloud.");
    out.push("Say a section name if you want me to open it.");
    voiceDriveSay(out.join(" "));
  }

  function voiceDriveVoiceMoney(value) {
    return typeof money === "function" ? money(value) : `$${Number(value || 0).toFixed(2)}`;
  }

  function voiceDriveVoiceDate(value) {
    if (!value) return "no date";
    return typeof fmtDate === "function" ? fmtDate(value) : String(value);
  }

  /* The same records Money uses, reduced to the three things that most need a
     decision. No page walk and no full ledger. */
  function voiceDriveAttentionItems() {
    const s2 = typeof get === "function" ? get() : null;
    if (!s2) return null;
    if (!["admin", "sales"].includes(s2.role)) return { restricted: true };
    const today = new Date().toISOString().slice(0, 10);
    const summary = typeof moneySummary === "function" ? moneySummary(s2) : null;
    const invoices = summary && Array.isArray(summary.unpaid) ? summary.unpaid : (s2.invoices || []).filter((i) => i.status !== "paid");
    const balanceOf = typeof invoiceBalanceOf === "function" ? invoiceBalanceOf : (i) => Number(i.balance || 0);
    const open = invoices
      .filter((i) => balanceOf(i) > 0.005)
      .sort((a, b) => String(a.due || "9999-12-31").localeCompare(String(b.due || "9999-12-31")));
    const overdue = open.filter((i) => i.due && i.due < today);
    const picked = (overdue.length ? overdue : open).slice(0, 3);
    const total = (overdue.length ? overdue : open).reduce((sum, i) => sum + balanceOf(i), 0);
    const workOrders = (s2.roofing && s2.roofing.workOrders) || [];
    const allInvoices = s2.invoices || [];
    const unbilled = workOrders.filter((w) => (w.status === "completed" || Number(w.progress && w.progress.pct) >= 100)
      && !allInvoices.some((i) => i.woId === w.id));
    return { s2, open, overdue, picked, total, unbilled, balanceOf };
  }

  function voiceDriveAttention() {
    const data = voiceDriveAttentionItems();
    if (!data) {
      voiceDriveSay("I cannot read the books on this screen.");
      return;
    }
    if (data.restricted) {
      voiceDriveSay("The books are for the office team. Ask an administrator or sales lead to check what needs attention.");
      return;
    }
    const parts = [];
    if (data.overdue.length) {
      parts.push(`${data.overdue.length} overdue invoice${data.overdue.length === 1 ? "" : "s"}, ${voiceDriveVoiceMoney(data.total)} past due.`);
    } else if (data.open.length) {
      parts.push(`${data.open.length} open invoice${data.open.length === 1 ? "" : "s"}, ${voiceDriveVoiceMoney(data.total)} outstanding.`);
    } else {
      parts.push("No unpaid invoices.");
    }
    data.picked.forEach((i) => {
      const balance = data.balanceOf(i);
      const due = data.overdue.includes(i) ? `was due ${voiceDriveVoiceDate(i.due)}` : i.due ? `due ${voiceDriveVoiceDate(i.due)}` : "has no due date";
      parts.push(`${i.id}${i.customer ? ` for ${i.customer}` : ""}, ${voiceDriveVoiceMoney(balance)}, ${due}.`);
    });
    if (data.unbilled.length) {
      parts.push(`${data.unbilled.length} finished job${data.unbilled.length === 1 ? " has" : "s have"} no invoice on file yet.`);
    }
    if (!data.picked.length && !data.unbilled.length) parts.push("Nothing needs your attention right now.");
    voiceDriveAttentionTargets = data.picked.map((i) => ({
      label: `${i.id}${i.customer ? ` for ${i.customer}` : ""}`,
      href: i.woId && workOrderById(i.woId) ? `#/job/${i.woId}` : "#/money",
    }));
    data.unbilled.slice(0, Math.max(0, 3 - voiceDriveAttentionTargets.length)).forEach((w) => {
      voiceDriveAttentionTargets.push({
        label: `finished job ${w.id}${w.customer ? ` for ${w.customer}` : ""}${w.address ? ` at ${w.address}` : ""}, no invoice yet`,
        href: `#/job/${w.id}`,
      });
    });
    voiceDriveAttentionAt = Date.now();
    voiceDriveSay(parts.join(" "));
  }

  function voiceDriveFollowItem(text) {
    const clean = voiceDriveNormalize(text);
    const match = clean.match(/^(?:(?:open|go to|show|take me to|jump to|follow)\s+)?(?:the\s+)?(first|second|third)(?:\s+(?:one|item|invoice|job))?$/);
    if (!match) return false;
    if (!voiceDriveAttentionTargets.length || Date.now() - voiceDriveAttentionAt > 300000) {
      voiceDriveStatus("No recent list.", "warn");
      voiceDriveSay("I do not have a recent attention list. Ask what needs attention first, then follow the first item.");
      return true;
    }
    const order = match[1];
    const index = order === "first" ? 0 : order === "second" ? 1 : 2;
    const target = voiceDriveAttentionTargets[index];
    if (!target) {
      voiceDriveStatus("That item is not on the list.", "warn");
      voiceDriveSay(`There is no ${order} item on the recent list.`);
      return true;
    }
    voiceDriveStatus(`Opening the ${order} item: ${target.label}.`, "working");
    voiceDriveSay(`Opening the ${order} item, ${target.label}.`);
    location.hash = target.href;
    return true;
  }

  function voiceDriveStepCommand(text) {
    return /^(?:please\s+)?(?:open|go to|show|show me|take me|navigate|switch)\b/i.test(String(text || "").trim());
  }

  function voiceDriveStepAction(text) {
    return /^(?:please\s+)?(?:open|go to|show|show me|take me|navigate|switch|read|press|click|tap|select|choose|hit|scroll|email|mail|pay|record|send|post|file|mark|download|what needs attention|what needs my attention|attention summary|where am i|help)\b/i.test(String(text || "").trim());
  }

  function voiceDriveStepTarget(text) {
    return String(text || "")
      .replace(/^(?:please\s+)?(?:open|go to|show me|take me to|navigate to|switch to|show|bring up|load)\s+/i, "")
      .replace(/\s+(?:page|screen|portal|section)$/i, "")
      .trim();
  }

  function voiceDriveSplitSteps(text) {
    const clean = String(text || "").trim();
    const match = clean.match(/^(.+?)\s+(?:and then|then|and)\s+(.+)$/i);
    if (!match) return null;
    const first = match[1].replace(/[,\s]+$/, "").trim();
    const second = match[2].replace(/^[,\s]+/, "").trim();
    if (!first || !second) return null;
    if (!voiceDriveStepCommand(first)) return null;
    const target = voiceDriveStepTarget(first);
    if (!voiceDriveFindPage(target) && !voiceDriveFindJob(target)) return null;
    if (!voiceDriveStepAction(second)) return null;
    return [first, second];
  }

  function voiceDriveRunSteps(first, second) {
    voiceDriveStatus(`First: ${first}.`, "working");
    clearTimeout(voiceDriveStepTimer);
    voiceDriveHandle(first, "typed", 1);
    voiceDriveStepTimer = setTimeout(() => {
      if (!voiceDrivePanel || !voiceDriveSession) return;
      voiceDriveHandle(second, "typed", 1);
    }, 1200);
  }

  function voiceDriveCanOpenHref(href) {
    const route = String(href || "").replace(/^#\//, "").split("?")[0].split("/")[0];
    if (!route) return false;
    try {
      const s2 = typeof get === "function" ? get() : null;
      const role = typeof askRoleNow === "function" ? askRoleNow() : ((s2 && s2.role) || "worker");
      if (typeof pageCanOpen === "function") return pageCanOpen(route, role, s2);
      if (typeof askAllowedRoutes === "function") return askAllowedRoutes().has(route);
    } catch (err) {
    }
    return false;
  }

  function voiceDriveFindPage(text) {
    const clean = voiceDriveNormalize(text)
      .replace(/^(?:the|a|an)\s+/, "")
      .replace(/\b(?:page|screen|portal|app|section|tab)\b/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!clean) return null;
    const words = clean.split(" ").filter(Boolean);
    const candidates = [];
    const add = (label, href, fromMenu) => {
      const key = voiceDriveNormalize(label);
      if (!key || !href || String(href).slice(0, 2) !== "#/") return;
      if (!voiceDriveCanOpenHref(href)) return;
      const existing = candidates.find((c) => c.href === href);
      if (existing) {
        if (fromMenu && !existing.fromMenu) {
          existing.label = String(label || "").trim();
          existing.key = key;
          existing.fromMenu = true;
        }
        return;
      }
      candidates.push({ label: String(label || "").trim(), href: String(href), key, fromMenu: Boolean(fromMenu) });
    };
    /* The menu gives the canonical page name, so the brand link to Today does
       not shadow the page called Today. */
    if (typeof NAV !== "undefined" && Array.isArray(NAV)) {
      NAV.forEach((group) => (group.items || []).forEach((item) => add(item.label, item.href, true)));
    }
    document.querySelectorAll('a[href^="#/"]').forEach((a) => {
      const label = a.getAttribute("aria-label") || a.getAttribute("title") || a.textContent;
      add(label, a.getAttribute("href"), Boolean(a.closest(".sidebar, .mobile-tabs")));
    });
    const scoreFor = (c) => {
      if (!c.key) return 0;
      if (c.key === clean) return 100;
      if (c.key.replace(/s$/, "") === clean.replace(/s$/, "")) return 92;
      if (c.key.indexOf(clean) === 0) return 80;
      if (clean.indexOf(c.key) === 0) return 74;
      if (c.key.indexOf(clean) >= 0) return 58;
      if (clean.indexOf(c.key) >= 0) return 50;
      let hits = 0;
      words.forEach((word) => {
        if (word.length > 2 && c.key.split(" ").indexOf(word) >= 0) hits += 1;
      });
      if (!hits) return 0;
      return 34 + hits * 5;
    };
    const ranked = candidates.map((c) => ({ ...c, score: scoreFor(c) })).filter((c) => c.score >= 50).sort((a, b) => b.score - a.score);
    if (ranked.length) return ranked[0];
    if (typeof askFind === "function") {
      try {
        const found = askFind(text);
        if (found && found.best && found.best.score >= 3 && voiceDriveCanOpenHref(found.best.entry.href)) {
          return { href: found.best.entry.href, label: found.best.entry.label, score: found.best.score };
        }
      } catch (err) {
      }
    }
    return null;
  }

  function voiceDriveJobRank(text) {
    const clean = voiceDriveNormalize(text)
      .replace(/\b(?:the|a|an|job|work order|file|page|for|customer|open|go to|show me|show|at|on)\b/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!clean) return [];
    const s2 = typeof get === "function" ? get() : null;
    if (!s2) return [];
    const jobs = ((s2.roofing && s2.roofing.workOrders) || []).filter((w) => w && w.status !== "archived");
    if (!jobs.length) return [];
    const cleanId = clean.replace(/\b(?:wo|ts|job|number|no)\b/g, "").replace(/\s+/g, " ").trim();
    const idText = (w) => voiceDriveNormalize(w.id).replace(/\b(?:wo|ts|job)\b/g, "").replace(/\s+/g, " ").trim();
    const words = clean.split(" ").filter((word) => word.length > 2);
    const ranked = [];
    jobs.forEach((w) => {
      const id = idText(w);
      const customer = voiceDriveNormalize(w.customer);
      const address = voiceDriveNormalize(w.address);
      const city = voiceDriveNormalize(w.city);
      const title = voiceDriveNormalize(w.title);
      let score = 0;
      if (cleanId && id && cleanId === id) score = Math.max(score, 150);
      if (id && voiceDriveNormalize(w.id) === clean) score = Math.max(score, 140);
      if (customer && customer === clean) score = Math.max(score, 120);
      if (address && address === clean) score = Math.max(score, 120);
      if (customer && clean.length > 2 && customer.indexOf(clean) === 0) score = Math.max(score, 100);
      if (address && clean.length > 2 && address.indexOf(clean) === 0) score = Math.max(score, 96);
      if (customer && clean.length > 2 && customer.indexOf(clean) >= 0) score = Math.max(score, 88);
      if (address && clean.length > 2 && address.indexOf(clean) >= 0) score = Math.max(score, 86);
      if (title && title === clean) score = Math.max(score, 90);
      if (city && city === clean) score = Math.max(score, 62);
      let hits = 0;
      words.forEach((word) => {
        if ([customer, address, title, city].some((field) => field && field.split(" ").indexOf(word) >= 0)) hits += 1;
      });
      if (hits) score = Math.max(score, 48 + hits * 10);
      if (score >= 72) ranked.push({ job: w, score });
    });
    return ranked.sort((a, b) => b.score - a.score);
  }

  function voiceDriveFindJob(text) {
    const ranked = voiceDriveJobRank(text);
    return ranked.length ? ranked[0].job : null;
  }

  function voiceDriveJobLabel(job) {
    return `${job.id}${job.address ? ` at ${job.address}` : ""}${job.customer ? ` for ${job.customer}` : ""}`;
  }

  function voiceDriveOpenJobRecord(job) {
    if (typeof closeModal === "function") closeModal();
    if (typeof askClose === "function") askClose();
    voiceDriveStatus(`Opening job ${job.id}.`, "working");
    voiceDriveSay(`Opening job ${job.id}${job.address ? ` at ${job.address}` : ""}.`);
    location.hash = `#/job/${job.id}`;
    return true;
  }

  function voiceDriveAskJobChoice(jobs) {
    const labels = jobs.map(voiceDriveJobLabel);
    const count = labels.length === 2 ? "Two" : labels.length === 3 ? "Three" : "Several";
    voiceDriveJobChoices = jobs.map((job) => ({
      id: job.id,
      label: voiceDriveJobLabel(job),
      customer: voiceDriveNormalize(job.customer),
      address: voiceDriveNormalize(job.address),
    }));
    voiceDriveStatus(`${count} jobs match. Which one?`, "warn");
    voiceDriveSay(`${count} jobs match. Which one: ${labels.join(", or ")}?`);
    return true;
  }

  function voiceDriveOpenJob(text) {
    const ranked = voiceDriveJobRank(text);
    if (!ranked.length) return false;
    const top = ranked[0];
    const close = ranked.filter((entry) => entry.score >= top.score - 2).slice(0, 4);
    if (close.length > 1 && top.score < 140 && top.score >= 80) {
      return voiceDriveAskJobChoice(close.map((entry) => entry.job));
    }
    return voiceDriveOpenJobRecord(top.job);
  }

  function voiceDrivePickJob(raw) {
    const choices = voiceDriveJobChoices;
    if (!choices || !choices.length) return false;
    const clean = voiceDriveNormalize(raw);
    if (/^(stop listening|stop voice|quit voice|voice off|goodbye|good bye|that is all|thats all)$/.test(clean)) {
      voiceDriveJobChoices = null;
      voiceDriveStop("Stopped listening.");
      return true;
    }
    if (/^(cancel|never mind|forget it|no|none|not now)$/.test(clean)) {
      voiceDriveJobChoices = null;
      voiceDriveStatus("Cancelled. No job was opened.", "ok");
      voiceDriveSay("Cancelled. I did not open a job.");
      return true;
    }
    const ordinal = { first: 0, one: 0, "1": 0, second: 1, two: 1, "2": 1, third: 2, three: 2, "3": 2, fourth: 3, four: 3, "4": 3 };
    let picked = Object.prototype.hasOwnProperty.call(ordinal, clean) ? choices[ordinal[clean]] : null;
    if (!picked) {
      const byNumber = choices.filter((choice) => {
        const id = voiceDriveNormalize(choice.id);
        return id && (clean === id || clean.indexOf(id) >= 0);
      });
      if (byNumber.length === 1) picked = byNumber[0];
      else if (byNumber.length > 1) {
        voiceDriveStatus("Still more than one. Say the job number.", "warn");
        voiceDriveSay("I still have more than one match. Say the job number.");
        return true;
      }
    }
    if (!picked) {
      const byAddress = choices.filter((choice) => choice.address && (clean.indexOf(choice.address) >= 0 || choice.address.indexOf(clean) === 0));
      if (byAddress.length === 1) picked = byAddress[0];
      else if (byAddress.length > 1) {
        voiceDriveStatus("More than one at that address. Say the job number.", "warn");
        voiceDriveSay("More than one job is at that address. Say the job number.");
        return true;
      }
    }
    if (!picked) {
      const byCustomer = choices.filter((choice) => choice.customer && (clean.indexOf(choice.customer) >= 0 || choice.customer.indexOf(clean) >= 0));
      if (byCustomer.length === 1) picked = byCustomer[0];
      else if (byCustomer.length > 1) {
        voiceDriveStatus("Still more than one for that customer. Say the address.", "warn");
        voiceDriveSay("I still have more than one for that customer. Say the address or the job number.");
        return true;
      }
    }
    if (!picked) {
      voiceDriveStatus("Which job? Say the number.", "warn");
      voiceDriveSay(`I did not catch which job. Say ${choices.map((choice) => choice.label).join(", or ")}, or cancel.`);
      return true;
    }
    voiceDriveJobChoices = null;
    const s2 = typeof get === "function" ? get() : null;
    const job = ((s2 && s2.roofing && s2.roofing.workOrders) || []).find((w) => String(w.id) === String(picked.id));
    if (!job) {
      voiceDriveStatus("That job is gone.", "warn");
      voiceDriveSay("That job is no longer on the list, so I did not open it.");
      return true;
    }
    return voiceDriveOpenJobRecord(job);
  }

  function voiceDriveOpenPage(text) {
    const page = voiceDriveFindPage(text);
    if (!page) return voiceDriveOpenJob(text);
    if (typeof closeModal === "function") closeModal();
    if (typeof askClose === "function") askClose();
    voiceDriveStatus(`Opening ${page.label}.`, "working");
    voiceDriveSay(`Opening ${page.label}.`);
    if (String(location.hash || "") === page.href) {
      return true;
    }
    location.hash = page.href;
    return true;
  }

  function voiceDriveControlElements() {
    const nodes = [...document.querySelectorAll("#app button, #app [role='button'], #app input[type='submit'], #app input[type='button'], #app a.btn, #app .tab, #app .chip, #app summary, .topbar button, .topbar a.btn, #modal-root button, #modal-root input[type='submit'], #modal-root input[type='button']")]
      .filter((el) => {
        if (!el || !el.isConnected) return false;
        if (el.closest("#voice-drive")) return false;
        if (el.disabled || el.getAttribute("aria-disabled") === "true") return false;
        const style = window.getComputedStyle(el);
        if (!style || style.display === "none" || style.visibility === "hidden") return false;
        const rect = el.getBoundingClientRect();
        return rect.width > 4 && rect.height > 4 && (el.getClientRects().length > 0);
      });
    return nodes;
  }

  function voiceDriveControlLabel(el) {
    if (!el) return "";
    const value = el.tagName === "INPUT" ? el.value : "";
    return String(el.getAttribute("aria-label") || el.getAttribute("title") || value || el.textContent || "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 80);
  }

  function voiceDriveControls() {
    const seen = new Set();
    const out = [];
    voiceDriveControlElements().forEach((el) => {
      const label = voiceDriveControlLabel(el);
      const key = voiceDriveNormalize(label);
      if (!key || seen.has(key)) return;
      seen.add(key);
      out.push(label);
    });
    return out.slice(0, 80);
  }

  function voiceDriveFindControl(text) {
    const clean = voiceDriveNormalize(text)
      .replace(/\b(?:the|a|an|button|tab|link|control|for me|please|on the screen|on screen)\b/g, " ")
      .replace(/^on\s+/, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!clean) return null;
    const words = clean.split(" ").filter(Boolean);
    const nodes = voiceDriveControlElements();
    let best = null;
    nodes.forEach((el, index) => {
      const label = voiceDriveControlLabel(el);
      const key = voiceDriveNormalize(label).replace(/\b(?:the|a|an)\b/g, " ").replace(/\s+/g, " ").trim();
      if (!key) return;
      let score = 0;
      if (key === clean) score = 120;
      else if (key.replace(/s$/, "") === clean.replace(/s$/, "")) score = 110;
      else if (key.indexOf(clean) === 0) score = 94;
      else if (clean.indexOf(key) === 0) score = 82;
      else if (key.indexOf(clean) >= 0) score = 68;
      else if (clean.indexOf(key) >= 0) score = 56;
      else {
        let hits = 0;
        words.forEach((word) => {
          if (word.length > 2 && key.split(" ").indexOf(word) >= 0) hits += 1;
        });
        if (hits) score = 30 + hits * 8;
      }
      if (!score) return;
      if (el.closest("#view")) score += 4;
      if (el.tagName === "BUTTON") score += 2;
      score -= index * 0.01;
      if (!best || score > best.score) best = { el, label, score, index };
    });
    return best && best.score >= 56 ? best : null;
  }

  function voiceDriveIsCareful(label, el) {
    const action = el && el.dataset ? el.dataset.action : "";
    const text = `${label || ""} ${action || ""}`;
    /* Downloading and viewing do not change anything, so they should not stop
       for a yes even when the label contains "save" or "copy". */
    const readOnly = /(download|save as pdf|save a copy|view|print|spreadsheet|csv|work order pdf)/i.test(text)
      && !/(send|email|pay|record|charge|complete|update|delete|post|award|accept|fund)/i.test(text);
    if (readOnly) return false;
    return VOICE_CAREFUL.test(text);
  }

  function voiceDriveCarefulKind(label, el) {
    const action = el && el.dataset ? el.dataset.action : "";
    const text = `${label || ""} ${action || ""}`;
    if (/(email|mail|send|submit|post|publish)/i.test(text)) return "send";
    if (/(pay|payment|record|charge|transfer|refund|void|fund|collect|credit|escrow|invoice|mark paid|deposit|take balance)/i.test(text)) return "money";
    if (/(job|work order|complete|accept|award|schedule|assign|status|move|change order|update customer|cancel|reopen|archive|save|delete|remove|edit)/i.test(text)) return "job";
    return "action";
  }

  function voiceDriveReadBack(el, label, kind) {
    const modal = el && el.closest ? el.closest(".modal, [role='dialog']") : null;
    if (modal) {
      const title = String((modal.querySelector(".modal-head h3") || {}).textContent || "").replace(/\s+/g, " ").trim();
      const subtitle = String((modal.querySelector(".modal-head p") || {}).textContent || "").replace(/\s+/g, " ").trim();
      if (kind === "send") {
        const field = modal.querySelector('input[type="email"], input[id*="email" i], input[name*="email" i], input[id*="to" i]');
        const to = field ? String(field.value || "").trim() : "";
        const parts = [title, to ? `to ${to}` : "", subtitle].filter(Boolean);
        if (parts.length) return parts.join(", ");
      } else if (kind === "money") {
        const amount = (subtitle.match(/\$[\d,]+(?:\.\d{2})?/) || [])[0] || "";
        const parts = [title, amount ? `amount ${amount}` : subtitle].filter(Boolean);
        if (parts.length) return parts.join(", ");
      } else {
        const parts = [title, subtitle].filter(Boolean);
        if (parts.length) return parts.join(", ");
      }
    }
    const id = el && el.dataset ? String(el.dataset.id || "") : "";
    const s2 = typeof get === "function" ? get() : null;
    if (id && s2) {
      const work = ((s2.roofing && s2.roofing.workOrders) || []).find((w) => String(w.id) === id);
      const invoice = (s2.invoices || []).find((i) => String(i.id) === id || String(i.woId) === id);
      const parts = [];
      if (work) {
        parts.push(`job ${work.id}`);
        if (work.address) parts.push(work.address);
        if (work.customer) parts.push(`for ${work.customer}`);
      }
      if (invoice) {
        parts.push(`invoice ${invoice.id}`);
        const balance = typeof invoiceBalanceOf === "function" ? invoiceBalanceOf(invoice) : Number(invoice.balance || 0);
        if (balance > 0.005) parts.push(voiceDriveVoiceMoney(balance));
      }
      if (parts.length) return parts.slice(0, 4).join(", ");
    }
    return label;
  }

  function voiceDriveConfirmText(label, kind, detail) {
    const what = detail || label;
    if (kind === "send") return `This will send or prepare a message: ${what}. Say yes to continue, or no to cancel.`;
    if (kind === "money") return `This records or moves money: ${what}. Say yes to continue, or no to cancel.`;
    if (kind === "job") return `This changes a job: ${what}. Say yes to continue, or no to cancel.`;
    return `That will press ${what}. Say yes to confirm, or no to cancel.`;
  }

  function voiceDriveIsOwner() {
    const s2 = typeof get === "function" ? get() : null;
    if (!s2) return false;
    const email = String((s2.auth && s2.auth.email) || (s2.profile && s2.profile.email) || "").toLowerCase();
    if (!email) return false;
    if (s2.ownerEmail) return email === String(s2.ownerEmail).toLowerCase();
    return s2.role === "admin" && !s2.staffSession;
  }

  function voiceDriveGateSamples() {
    return {
      send: { label: "Test email", detail: "test email to jane@example.com" },
      money: { label: "Test payment", detail: "test invoice at $125.00" },
      job: { label: "Test job change", detail: "test job WO-TEST at 12 Main Street" },
    };
  }

  function voiceDriveGateResult(kind, text) {
    voiceDriveGateResults[kind] = text;
    const el = document.getElementById(`voice-gate-${kind}-result`);
    if (el) el.textContent = text;
  }

  function voiceDriveGateTest(kind) {
    const sample = voiceDriveGateSamples()[kind];
    if (!sample) return false;
    clearTimeout(voiceDrivePendingTimer);
    voiceDrivePending = { test: true, kind, label: sample.label, detail: sample.detail };
    voiceDriveGateResult(kind, "Waiting for yes or no\u2026");
    voiceDriveStatus(`Test: ${sample.label}. Say yes or no.`, "wait");
    voiceDriveSay(voiceDriveConfirmText(sample.label, kind, sample.detail));
    voiceDrivePendingTimer = setTimeout(() => {
      if (!voiceDrivePending || !voiceDrivePending.test) return;
      const timedOut = voiceDrivePending.kind;
      voiceDrivePending = null;
      voiceDriveGateResult(timedOut, "Expired \u2014 nothing happened.");
      voiceDriveStatus("Test expired. Nothing happened.", "warn");
      voiceDriveSay("The test expired without an answer. Nothing was sent or changed.");
    }, 20000);
    return true;
  }

  function voiceDriveGateHtml() {
    if (!voiceDriveIsOwner()) return "";
    const row = (kind, label) => `<div class="voice-gate-row">
      <button class="voice-chip" type="button" data-voice-gate="${kind}">${label}</button>
      <span class="voice-gate-result" id="voice-gate-${kind}-result">${voiceDriveGateResults[kind] || "Not run yet"}</span>
    </div>`;
    return `<div class="voice-gate" id="voice-gate">
      <div class="voice-gate-head">Test voice confirmations</div>
      <div class="voice-gate-note">Sample details only. Reno asks yes or no; nothing is sent or changed.</div>
      ${row("send", "Email gate")}
      ${row("money", "Payment gate")}
      ${row("job", "Job gate")}
    </div>`;
  }

  function voiceDriveActionLoad() {
    try {
      const raw = JSON.parse(localStorage.getItem(VOICE_ACTION_KEY) || "[]");
      if (!Array.isArray(raw)) return [];
      return raw.filter((entry) => entry && entry.label && entry.at).slice(0, 6);
    } catch (err) {
      return [];
    }
  }

  function voiceDriveActionSave() {
    try {
      localStorage.setItem(VOICE_ACTION_KEY, JSON.stringify(voiceDriveActionLog.slice(0, 6)));
    } catch (err) {
    }
  }

  function voiceDriveActionRender() {
    const host = document.getElementById("voice-log-list");
    if (!host) return;
    host.textContent = "";
    if (!voiceDriveActionLog.length) {
      host.textContent = "No confirmed voice actions yet.";
      return;
    }
    voiceDriveActionLog.forEach((entry) => {
      const row = document.createElement("div");
      row.className = "voice-log-row";
      const time = document.createElement("span");
      time.className = "voice-log-time";
      time.textContent = new Date(entry.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
      const text = document.createElement("span");
      text.textContent = `${entry.label}${entry.detail && entry.detail !== entry.label ? ` \xB7 ${entry.detail}` : ""}`.slice(0, 180);
      row.appendChild(time);
      row.appendChild(text);
      host.appendChild(row);
    });
  }

  function voiceDriveActionRecord(entry) {
    voiceDriveActionLog.unshift({ at: Date.now(), ...entry });
    voiceDriveActionLog = voiceDriveActionLog.slice(0, 6);
    voiceDriveActionSave();
    voiceDriveActionRender();
  }

  function voiceDriveConfirmAnswer(clean) {
    if (/^(yes|yeah|yep|yup|sure|ok|okay|confirm|confirmed|do it|go ahead|send it|pay it|record it|complete it|file it|post it)\b/.test(clean)) return "yes";
    if (/^(no|nope|nah|cancel|stop|dont|do not|never mind|nevermind|forget it)\b/.test(clean)) return "no";
    return "";
  }

  function voiceDrivePressLabel(label, source) {
    const found = voiceDriveFindControl(label);
    if (!found) {
      voiceDriveSay(`I cannot see a button called ${label} on this screen. Say read this page and I will name what is here.`);
      return false;
    }
    if (voiceDriveIsCareful(found.label, found.el)) {
      const kind = voiceDriveCarefulKind(found.label, found.el);
      const detail = voiceDriveReadBack(found.el, found.label, kind);
      voiceDrivePending = { el: found.el, label: found.label, source: source || "", kind, detail };
      voiceDriveStatus(`Waiting for yes: ${found.label}.`, "wait");
      clearTimeout(voiceDrivePendingTimer);
      voiceDrivePendingTimer = setTimeout(() => {
        if (!voiceDrivePending) return;
        voiceDrivePending = null;
        voiceDriveStatus("Confirmation expired. Nothing was pressed.", "warn");
        voiceDriveSay("I did not hear a yes, so I did not press it.");
      }, 20000);
      voiceDriveSay(voiceDriveConfirmText(found.label, kind, detail));
      return true;
    }
    voiceDriveStatus(`Pressing ${found.label}.`, "working");
    voiceDriveSay(`Pressing ${found.label}.`, () => voiceDriveStatus("Listening. Say a command.", "ok"));
    try {
      found.el.click();
    } catch (err) {
      voiceDriveSpeakSafe(`I could not press ${found.label}.`);
      return false;
    }
    return true;
  }

  function voiceDriveSpeakSafe(text) {
    voiceDriveSay(text);
  }

  function voiceDriveConfirmYes() {
    const pending = voiceDrivePending;
    if (!pending) return false;
    voiceDrivePending = null;
    clearTimeout(voiceDrivePendingTimer);
    if (pending.test) {
      voiceDriveGateResult(pending.kind, "Passed \u2014 nothing was sent or changed.");
      voiceDriveStatus("Test passed. Nothing happened.", "ok");
      voiceDriveSay("Test passed. Nothing was sent or changed.");
      return true;
    }
    let el = pending.el;
    if (!el || !el.isConnected) {
      const found = voiceDriveFindControl(pending.label);
      el = found && found.el;
    }
    if (!el) {
      voiceDriveStatus("That button is gone. Nothing was pressed.", "warn");
      voiceDriveSay("That button is no longer on the screen, so I did not press it.");
      return false;
    }
    voiceDriveStatus(`Pressing ${pending.label}.`, "working");
    voiceDriveSay(`Confirmed. Pressing ${pending.label}.`);
    try {
      el.click();
      voiceDriveActionRecord({ label: pending.label, kind: pending.kind || "action", detail: pending.detail || pending.label });
      return true;
    } catch (err) {
      voiceDriveSpeakSafe("That button did not answer.");
      return false;
    }
  }

  function voiceDriveConfirmNo() {
    if (!voiceDrivePending) return false;
    const pending = voiceDrivePending;
    voiceDrivePending = null;
    clearTimeout(voiceDrivePendingTimer);
    if (pending.test) {
      voiceDriveGateResult(pending.kind, "Cancelled \u2014 nothing happened.");
      voiceDriveStatus("Test cancelled. Nothing happened.", "ok");
      voiceDriveSay("Test cancelled. Nothing was sent or changed.");
      return true;
    }
    voiceDriveStatus("Cancelled.", "ok");
    voiceDriveSay(`Cancelled. I did not press ${pending.label}.`);
    return true;
  }

  function voiceDriveSearch(query) {
    const text = String(query || "").trim();
    if (!text) return false;
    const open = document.querySelector('[data-action="search-open"]');
    if (!open) {
      voiceDriveSay("I cannot find the search button on this screen.");
      return false;
    }
    voiceDriveStatus(`Searching for ${text}.`, "working");
    voiceDriveSay(`Searching for ${text}.`);
    open.click();
    const fill = (tries) => {
      const field = document.getElementById("site-search");
      if (field) {
        field.value = text;
        field.dispatchEvent(new Event("input", { bubbles: true }));
        field.focus();
        return;
      }
      if (tries > 0) setTimeout(() => fill(tries - 1), 100);
    };
    setTimeout(() => fill(12), 90);
    return true;
  }

  function voiceDriveScrolling(amount) {
    window.scrollBy({ top: amount, behavior: "smooth" });
    voiceDriveSay(amount > 0 ? "Scrolling down." : "Scrolling up.");
  }

  function voiceDriveRunCommand(command) {
    if (!command || !command.name) return false;
    if (command.name === "search") return voiceDriveSearch(command.args && command.args.query);
    if (command.name === "press") return voiceDrivePressLabel(String(command.args && command.args.label || ""), "ai");
    const route = String(command.args && command.args.route || "").replace(/[^a-z0-9:_-]/gi, "");
    if (!route) return false;
    if (command.name === "tour" && typeof tourJump === "function" && tourJump(route)) return true;
    location.hash = `#/${route}`;
    return true;
  }

  function voiceDriveAskAi(text) {
    if (typeof fetch !== "function") return;
    /* Keep a page this role cannot open as a spoken refusal; never send it to
       the model as a question. */
    if (typeof askFind === "function") {
      try {
        const held = askFind(text);
        if (held && !held.best && held.blocked && held.blocked.length) {
          voiceDriveBusy = false;
          voiceDriveThinking = false;
          voiceDriveStatus("Listening. Say a command.", "ok");
          voiceDriveSay("That page is not open to your role. Ask the office if you need something from that page.");
          return;
        }
      } catch (err) {
      }
    }
    const run = ++voiceDriveTurn;
    voiceDriveBusy = true;
    voiceDriveThinking = true;
    voiceDriveListening = false;
    try {
      if (voiceDriveRecognition) voiceDriveRecognition.abort();
    } catch (err) {
    }
    voiceDriveStatus("Thinking\u2026", "working");
    const controller = typeof AbortController === "function" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 24000) : 0;
    const pages = typeof askPageContext === "function" ? askPageContext(text) : [];
    const books = typeof askBooksText === "function" ? askBooksText() : "";
    const screen = typeof askScreenText === "function" ? askScreenText() : "";
    let role = "worker";
    try {
      if (typeof askRoleNow === "function") role = askRoleNow();
      else if (typeof get === "function" && get() && get().role) role = get().role;
    } catch (err) {
      role = "worker";
    }
    const route = typeof askRouteNow === "function" ? askRouteNow() : voiceDriveRoute();
    const matched = typeof askFind === "function" ? Boolean((askFind(text) || {}).best) : false;
    fetch("./api/reno", {
      method: "POST",
      headers: { "content-type": "application/json" },
      signal: controller ? controller.signal : undefined,
      body: JSON.stringify({
        question: text,
        role,
        route,
        deep: false,
        stream: false,
        matched,
        screen,
        books,
        history: voiceDriveHistory.slice(-4),
        pages,
        controls: voiceDriveControls(),
      }),
    })
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        return { ok: res.ok, data };
      })
      .then((out) => {
        if (timer) clearTimeout(timer);
        if (run !== voiceDriveTurn) return;
        voiceDriveBusy = false;
        voiceDriveThinking = false;
        const data = out.data || {};
        if (!out.ok || !data.ok) {
          const polite = data.error === "not-configured"
            ? "My AI brain is not switched on yet. I can still open pages and press buttons by name. Say help to hear what I know."
            : "I could not reach my AI answer. I can still open pages and press buttons by name. Say help to hear what I know.";
          voiceDriveStatus("Listening. Say a command.", "ok");
          voiceDriveSay(polite);
          return;
        }
        const answer = String(data.answer || "").trim();
        if (answer) {
          voiceDriveHistory.push({ q: text.slice(0, 300), a: answer.slice(0, 400) });
          if (voiceDriveHistory.length > 4) voiceDriveHistory = voiceDriveHistory.slice(-4);
        }
        const command = data.command || null;
        if (command) voiceDriveRunCommand(command);
        /* A money, send or delete button has already spoken its confirmation;
           do not talk over it and bury the yes prompt. */
        if (voiceDrivePending) return;
        voiceDriveSay(answer || "I found the page you asked for.");
      })
      .catch(() => {
        if (timer) clearTimeout(timer);
        if (run !== voiceDriveTurn) return;
        voiceDriveBusy = false;
        voiceDriveThinking = false;
        voiceDriveStatus("Listening. Say a command.", "ok");
        voiceDriveSay("I could not reach my AI answer. I can still open pages and press buttons by name. Say help to hear what I know.");
      });
  }

  function voiceDriveHandle(raw, source, depth) {
    const heard = String(raw || "").trim();
    if (!heard) return;
    if (!depth) clearTimeout(voiceDriveStepTimer);
    voiceDriveHeard(heard);
    const wake = voiceDriveWakeMatch(heard);
    const woke = wake.woke;
    const wasAwake = voiceDriveAwake;
    let text = wake.text;
    if (woke) clearTimeout(voiceDriveWakeTimer);
    if (source === "voice" && woke && !wasAwake) voiceDriveChime();
    /* The microphone waits for the wake phrase. Once awake it keeps listening
       for commands, and typing a command wakes it too. */
    if (source === "voice" && !voiceDriveAwake) {
      if (!woke) {
        voiceDriveStatus(`Say "${VOICE_WAKE_PHRASE}" to start.`, "ok");
        return;
      }
      voiceDriveAwake = true;
      if (!text) {
        voiceDriveArmWakeWindow();
        voiceDriveSay("I am listening.");
        return;
      }
    }
    if (source === "typed") voiceDriveAwake = true;
    if (!text) return;
    clearTimeout(voiceDriveWakeTimer);
    const clean = voiceDriveNormalize(text);

    if (voiceDrivePickJob(clean)) return;

    if (voiceDrivePending) {
      if (/^(stop listening|stop voice|quit voice|voice off|goodbye|good bye|that is all|thats all)$/.test(clean)) {
        voiceDrivePending = null;
        clearTimeout(voiceDrivePendingTimer);
        voiceDriveStop("Stopped listening.");
        return;
      }
      const answer = voiceDriveConfirmAnswer(clean);
      if (answer === "yes") {
        voiceDriveConfirmYes();
        return;
      }
      if (answer === "no") {
        voiceDriveConfirmNo();
        return;
      }
      voiceDrivePending = null;
      clearTimeout(voiceDrivePendingTimer);
      voiceDriveSay("I did not confirm that button, so nothing was pressed.");
      return;
    }

    if (!depth) {
      if (voiceDriveFollowItem(text)) return;
      const steps = voiceDriveSplitSteps(text);
      if (steps) {
        voiceDriveRunSteps(steps[0], steps[1]);
        return;
      }
    }
    if (/^(stop listening|stop voice|quit voice|voice off|goodbye|good bye|that is all|thats all)$/.test(clean)) {
      voiceDriveStop("Stopped listening.");
      return;
    }
    if (/^(stop talking|be quiet|quiet|silence|pause talking)$/.test(clean)) {
      voiceDriveStopSpeech();
      voiceDriveStatus("Listening. I will stay quiet.", "ok");
      return;
    }
    if (/^(help|what can i say|how do i use this|what do you do|commands)$/.test(clean)) {
      voiceDriveHelp();
      return;
    }
    if (/^(where am i|what page is this|what screen is this|what page|current page)$/.test(clean)) {
      const title = voiceDrivePageTitle() || "this page";
      voiceDriveSay(`You are on ${title}.`);
      return;
    }
    if (/^(read this page|read the page|read page|what is on this page|whats on this page|summari[sz]e this page|summari[sz]e the page)$/.test(clean)) {
      voiceDriveReadPage();
      return;
    }
    if (/^(what needs attention|what needs my attention|what should i focus on|what is urgent|whats urgent|what needs doing|what do i need to do|attention summary|catch me up)$/.test(clean)) {
      voiceDriveAttention();
      return;
    }
    if (/^(scroll down|page down|down)$/.test(clean)) {
      voiceDriveScrolling(Math.max(260, window.innerHeight * 0.72));
      return;
    }
    if (/^(scroll up|page up|up)$/.test(clean)) {
      voiceDriveScrolling(-Math.max(260, window.innerHeight * 0.72));
      return;
    }
    if (/^(go back|back|previous page)$/.test(clean)) {
      voiceDriveSay("Going back.");
      history.back();
      return;
    }
    if (/^(open|close) (the )?(menu|navigation)$/.test(clean)) {
      const menu = document.querySelector('[data-action="nav-toggle"]');
      if (menu) {
        menu.click();
        voiceDriveSay("Opening the menu.");
      }
      return;
    }

    let press = text.match(/^(?:please\s+)?(?:press|click|tap|select|choose|hit)\s+(?:on\s+)?(.+)$/i);
    if (press) {
      voiceDrivePressLabel(press[1], "voice");
      return;
    }
    let open = text.match(/^(?:please\s+)?(?:open|go to|show me|take me to|navigate to|switch to|show|bring up|load)\s+(.+)$/i);
    if (open) {
      const target = open[1].replace(/\s+(?:page|screen|portal|section)$/i, "").trim();
      if (voiceDriveOpenPage(target)) return;
      const button = voiceDriveFindControl(target);
      if (button && button.score >= 82) {
        voiceDrivePressLabel(target, "voice");
        return;
      }
      voiceDriveAskAi(text);
      return;
    }

    /* A plain button name still works: "email the statement", "download pdf". */
    const direct = voiceDriveFindControl(text);
    if (direct && direct.score >= 110) {
      voiceDrivePressLabel(text, "voice");
      return;
    }
    const page = voiceDriveFindPage(text);
    if (page && page.score >= 74) {
      voiceDriveOpenPage(text);
      return;
    }

    voiceDriveAskAi(text);
  }

  function voiceDriveRecognitionAvailable() {
    return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  function voiceDriveStartRecognition(delay) {
    clearTimeout(voiceDriveRestart);
    if (!voiceDriveSession || voiceDriveSpeaking || voiceDriveThinking) return;
    if (!voiceDriveRecognitionAvailable()) return;
    if (!voiceDriveRecognition) voiceDriveBuildRecognition();
    const wait = Math.max(0, Number(delay) || 0);
    voiceDriveRestart = setTimeout(() => {
      if (!voiceDriveSession || voiceDriveSpeaking || !voiceDriveRecognition) return;
      try {
        voiceDriveRecognition.start();
      } catch (err) {
        /* start() throws if the browser still thinks it is listening; a short
           retry settles it without ever opening two microphones. */
        voiceDriveRestart = setTimeout(() => {
          if (!voiceDriveSession || voiceDriveSpeaking || voiceDriveThinking) return;
          try {
            voiceDriveRecognition.start();
          } catch (err2) {
          }
        }, 700);
      }
    }, wait);
  }

  function voiceDriveBuildRecognition() {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) return;
    const rec = new Recognition();
    rec.lang = "en-CA";
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 3;
    rec.onstart = () => {
      voiceDriveListening = true;
      const warning = document.getElementById("voice-mic-warn");
      if (warning) {
        warning.hidden = true;
        delete warning.dataset.title;
      }
      voiceDriveStatus(voiceDriveAwake ? "Listening. Say a command." : `Say "${VOICE_WAKE_PHRASE}" to start.`, "ok");
    };
    rec.onresult = (event) => {
      if (!event || !event.results) return;
      let interim = "";
      let final = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (!result || !result.length) continue;
        /* Three readings arrive from the phone. Before the wake phrase, prefer a
           reading that contains the wake phrase. After it, prefer the clearest. */
        let piece = "";
        let best = -1;
        for (let n = 0; n < result.length; n += 1) {
          const alt = result[n];
          const spoken = alt && alt.transcript ? String(alt.transcript).trim() : "";
          if (!spoken) continue;
          const match = voiceDriveWakeMatch(spoken);
          const confidence = Number(alt && alt.confidence);
          let score = Number.isFinite(confidence) ? confidence * 100 : 0;
          if (!voiceDriveAwake && match.woke) score += 1000;
          if (voiceDriveAwake && match.woke) score += 40;
          if (score > best) {
            best = score;
            piece = spoken;
          }
        }
        if (!piece) continue;
        if (result.isFinal) final += ` ${piece}`;
        else interim += ` ${piece}`;
      }
      if (interim.trim()) voiceDriveStatus(`Hearing: ${interim.trim().slice(0, 80)}`, "hear");
      if (final.trim()) {
        voiceDriveListening = false;
        try {
          rec.stop();
        } catch (err) {
        }
        const previous = voiceDriveWakeTail && Date.now() - voiceDriveWakeTailAt < 3600 ? voiceDriveWakeTail : "";
        const phrase = voiceDriveWakeJoin(previous, final.trim());
        const match = voiceDriveWakeMatch(phrase);
        if (match.woke && !match.text) {
          voiceDriveWakeTail = phrase;
          voiceDriveWakeTailAt = Date.now();
        } else {
          voiceDriveWakeTail = "";
          voiceDriveWakeTailAt = 0;
        }
        voiceDriveHandle(phrase, "voice");
      }
    };
    rec.onerror = (event) => {
      const reason = event && event.error ? event.error : "";
      if (reason === "not-allowed" || reason === "service-not-allowed") {
        voiceDriveMicWarn("The microphone is blocked", "Allow microphone access for this site in your browser settings, then tap the mic again.");
        voiceDriveSay("The microphone is blocked for this site. Allow it in your browser settings, then press the microphone button again.");
        return;
      }
      if (reason === "aborted") return;
      if (reason === "no-speech") return;
      if (reason === "audio-capture") {
        voiceDriveMicWarn("No microphone found", "Plug in a microphone or check your device's microphone, then tap the mic again. You can still type a command below.");
        voiceDriveSay("I cannot find a microphone. Plug one in or check your device settings, then try again. You can still type a command below.");
        return;
      }
      voiceDriveStatus("I missed that. Still listening.", "warn");
    };
    rec.onend = () => {
      voiceDriveListening = false;
      if (voiceDriveSession && !voiceDriveSpeaking && !voiceDriveThinking) {
        voiceDriveStatus(voiceDriveAwake ? "Listening. Say a command." : `Say "${VOICE_WAKE_PHRASE}" to start.`, "ok");
        voiceDriveStartRecognition(320);
      }
    };
    voiceDriveRecognition = rec;
  }

  function voiceDriveStart() {
    if (!voiceDriveRecognitionAvailable()) {
      voiceDriveSession = false;
      voiceDriveStatus("This browser cannot listen", "bad");
      const text = document.getElementById("voice-type");
      if (text) text.focus({ preventScroll: true });
      return;
    }
    voiceDriveSession = true;
    voiceDriveAwake = false;
    voiceDriveThinking = false;
    const warning = document.getElementById("voice-mic-warn");
    if (warning) {
      warning.hidden = true;
      warning.textContent = "";
      delete warning.dataset.title;
    }
    voiceDriveChimePrepare();
    voiceDriveWakeTail = "";
    voiceDriveWakeTailAt = 0;
    clearTimeout(voiceDriveWakeTimer);
    if (!voiceDriveRecognition) voiceDriveBuildRecognition();
    voiceDriveStatus("Starting the microphone\u2026", "hear");
    voiceDriveStartRecognition(0);
    voiceDriveWakeLockOn();
  }

  function voiceDriveStop(message) {
    voiceDriveSession = false;
    voiceDriveAwake = false;
    voiceDriveTurn += 1;
    voiceDriveBusy = false;
    voiceDriveThinking = false;
    voiceDrivePending = null;
    voiceDriveJobChoices = null;
    clearTimeout(voiceDrivePendingTimer);
    voiceDriveListening = false;
    voiceDriveSpeaking = false;
    voiceDriveWakeTail = "";
    voiceDriveWakeTailAt = 0;
    clearTimeout(voiceDriveWakeTimer);
    clearTimeout(voiceDriveRestart);
    clearTimeout(voiceDriveSpeechTimer);
    clearTimeout(voiceDriveStepTimer);
    clearTimeout(voiceDrivePendingTimer);
    try {
      if (voiceDriveRecognition) voiceDriveRecognition.abort();
    } catch (err) {
    }
    voiceDriveStopSpeech();
    voiceDriveWakeLockOff();
    voiceDriveStatus(message || "Voice is stopped.", "idle");
    const button = document.getElementById("voice-drive-button");
    if (button) button.dataset.listening = "0";
  }

  function voiceDriveWakeLockOn() {
    if (!navigator.wakeLock || typeof navigator.wakeLock.request !== "function" || voiceDriveWakeLock) return;
    navigator.wakeLock.request("screen").then((lock) => {
      voiceDriveWakeLock = lock;
      lock.addEventListener("release", () => {
        voiceDriveWakeLock = null;
      });
    }).catch(() => {
    });
  }

  function voiceDriveWakeLockOff() {
    const lock = voiceDriveWakeLock;
    voiceDriveWakeLock = null;
    if (lock && typeof lock.release === "function") {
      try {
        lock.release();
      } catch (err) {
      }
    }
  }

  function voiceDriveClose() {
    voiceDriveStop("Voice is stopped.");
    if (voiceDrivePanel) voiceDrivePanel.remove();
    voiceDrivePanel = null;
    document.body.classList.remove("voice-open");
    try {
      document.getElementById("voice-drive-button")?.focus({ preventScroll: true });
    } catch (err) {
    }
  }

  function voiceDriveShellHtml() {
    const chimeLevel = Math.max(0, Math.min(100, Math.round(Number(voiceDriveChimeLevel) || 0)));
    return `<div class="voice-layer" id="voice-drive" role="dialog" aria-modal="false" aria-label="Voice drive with Reno">
  <div class="voice-sheet">
    <div class="voice-head">
      <span class="voice-mark" aria-hidden="true">${typeof renoTigerFace === "function" ? renoTigerFace("xs") : icon("mic")}</span>
      <div class="voice-head-copy"><b>Drive with Reno</b><span>Hands-free pages and buttons, with the answer read aloud.</span></div>
      <button class="voice-x" type="button" data-voice-close aria-label="Close voice drive">${icon("x")}</button>
    </div>
    <div class="voice-main">
      <button class="voice-orb" id="voice-orb" type="button" data-voice-orb aria-label="Start listening">
        <span class="voice-ring" aria-hidden="true"></span>${icon("mic")}
      </button>
      <div class="voice-copy">
        <div class="voice-status" id="voice-status" data-tone="idle">${voiceDriveRecognitionAvailable() ? "Tap to start listening" : "This browser cannot listen"}</div>
        <div class="voice-heard" id="voice-heard" hidden></div>
        <div class="voice-hint">${voiceDriveRecognitionAvailable() ? `Say "${VOICE_WAKE_PHRASE}" first, then the command. A short chime confirms the wake word. On a noisy site, say both in one breath \u2014 the panel checks the clearest of three readings.` : "Use Chrome or Edge, or type a command below."}</div>
        <div class="voice-hint" style="margin-top:6px">${icon("shield")} Questions and needed records go to a third-party AI provider outside Tiger Striped. With no company AI key, free public providers answer by default. With a company AI key, no free public AI provider is used. Keep passwords and payment card numbers out.</div>
      </div>
    </div>
    <div class="voice-warn" id="voice-mic-warn" role="alert" hidden></div>
    <div class="voice-try">
      <button type="button" class="voice-chip" data-voice-say="Hey Reno, open the money page">${VOICE_WAKE_PHRASE}, open the money page</button>
      <button type="button" class="voice-chip" data-voice-say="Read this page">Read this page</button>
      <button type="button" class="voice-chip" data-voice-say="What needs attention?">What needs attention?</button>
      <button type="button" class="voice-chip" data-voice-say="Press download PDF">Press download PDF</button>
      <button type="button" class="voice-chip" data-voice-say="Email the statement">Email the statement</button>
      <button type="button" class="voice-chip" data-voice-say="Help">Help</button>
    </div>
    ${voiceDriveGateHtml()}
    <div class="voice-chime">
      <label for="voice-chime">Chime volume</label>
      <input id="voice-chime" type="range" min="0" max="100" step="5" value="${chimeLevel}" aria-label="Chime volume">
      <output id="voice-chime-out" for="voice-chime">${chimeLevel ? `${chimeLevel}%` : "Off"}</output>
    </div>
    <div class="voice-log">
      <div class="voice-log-head">Recent voice actions</div>
      <div class="voice-log-list" id="voice-log-list"></div>
    </div>
    <form class="voice-type-row" data-voice-form>
      <input class="voice-type" id="voice-type" type="text" autocomplete="off" autocapitalize="sentences" placeholder="Or type a command" aria-label="Type a command">
      <button class="btn primary sm" type="submit">${icon("send")}Go</button>
    </form>
    <div class="voice-safe">${icon("shield")} Email, payment and job-changing buttons ask for a spoken yes and read back the details Reno can see.</div>
  </div>
</div>`;
  }

  function voiceDriveStyle() {
    if (document.getElementById("voice-drive-style")) return;
    const style = document.createElement("style");
    style.id = "voice-drive-style";
    style.textContent = `
      #voice-drive-button{position:fixed;right:18px;bottom:calc(88px + env(safe-area-inset-bottom,0px));z-index:860;display:inline-flex;align-items:center;gap:8px;min-height:52px;padding:0 18px;border:1px solid rgba(226,149,63,.6);border-radius:999px;background:linear-gradient(145deg,#20160f,#0d0d0d);color:#fff4e4;font:750 14px/1 system-ui,sans-serif;letter-spacing:.02em;box-shadow:0 16px 38px rgba(0,0,0,.55),0 0 0 1px rgba(226,149,63,.12);cursor:pointer}
      /* On a phone Voice is the last item in the bottom bar, so it never floats
         over a card. */
      #voice-drive-button.in-tabs{position:static;right:auto;bottom:auto;z-index:auto;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-height:48px;width:100%;padding:0;border:0;border-radius:8px;background:transparent;box-shadow:none;color:#8b8378;font:inherit;font-size:10.5px;letter-spacing:0}
      #voice-drive-button.in-tabs svg{width:20px;height:20px;color:inherit}
      #voice-drive-button.in-tabs[data-listening="1"],#voice-drive-button.in-tabs[data-speaking="1"]{color:#ffc27a;box-shadow:none;background:rgba(226,149,63,.09)}
      /* A phone with no bottom bar (the public preview) gets no floating Voice
         pill either: it would sit on top of the page. */
      @media (max-width:640px){#voice-drive-button.no-bar{display:none}}
      #voice-drive-button svg{width:21px;height:21px;color:#ffbd72}
      #voice-drive-button[data-listening="1"]{border-color:#ffb765;box-shadow:0 0 0 5px rgba(226,149,63,.15),0 16px 38px rgba(0,0,0,.55)}
      #voice-drive-button[data-speaking="1"]{border-color:#8fd7b4}
      body.voice-open #voice-drive-button{display:none}
      @media (min-width:900px){#voice-drive-button{right:24px;bottom:24px}}
      .voice-layer{position:fixed;inset:auto 0 0 0;z-index:1080;display:flex;justify-content:center;padding:12px 12px calc(12px + env(safe-area-inset-bottom,0px));pointer-events:none}
      .voice-sheet{pointer-events:auto;width:min(470px,100%);max-height:min(72vh,620px);overflow:auto;border:1px solid rgba(226,149,63,.38);border-radius:22px;background:linear-gradient(160deg,rgba(29,22,15,.985),rgba(10,10,10,.99));box-shadow:0 28px 70px rgba(0,0,0,.72);color:#f7efe3;padding:14px}
      .voice-head{display:flex;align-items:center;gap:10px}
      .voice-mark{width:38px;height:38px;flex:none;display:grid;place-items:center;border-radius:14px;background:rgba(226,149,63,.14);border:1px solid rgba(226,149,63,.3);overflow:hidden}
      .voice-mark .reno-tiger-mascot{width:38px;height:38px}
      .voice-head-copy{min-width:0;flex:1}
      .voice-head-copy b{display:block;font-size:15.5px;letter-spacing:.01em}
      .voice-head-copy span{display:block;font-size:11.4px;line-height:1.35;color:#bdb3a4;margin-top:2px}
      .voice-x{width:38px;height:38px;flex:none;border-radius:12px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.04);color:#fff;display:grid;place-items:center}
      .voice-x svg{width:17px;height:17px}
      .voice-main{display:flex;align-items:center;gap:14px;margin-top:14px;padding:12px;border-radius:18px;background:rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.07)}
      .voice-orb{position:relative;width:76px;height:76px;flex:none;border-radius:50%;border:1px solid rgba(226,149,63,.7);background:radial-gradient(circle at 34% 28%,#54351c,#1b120b 68%);color:#ffd0a0;display:grid;place-items:center;cursor:pointer}
      .voice-orb svg{width:31px;height:31px}
      .voice-orb[data-listening="1"]{background:radial-gradient(circle at 34% 28%,#7a4a21,#25160b 68%);border-color:#ffbd72;color:#fff2df;box-shadow:0 0 0 6px rgba(226,149,63,.13)}
      .voice-ring{position:absolute;inset:-8px;border:2px solid rgba(226,149,63,.5);border-radius:50%;opacity:0;pointer-events:none}
      #voice-drive[data-listening="1"] .voice-ring{opacity:1;animation:voice-pulse 1.8s ease-out infinite}
      @keyframes voice-pulse{0%{transform:scale(.85);opacity:.7}80%{transform:scale(1.16);opacity:0}100%{opacity:0}}
      .voice-copy{min-width:0;flex:1}
      .voice-status{font-size:15.2px;font-weight:680;line-height:1.35;color:#f8ead8}
      .voice-status[data-tone="bad"]{color:#ffb3bf}
      .voice-status[data-tone="warn"]{color:#ffd888}
      .voice-status[data-tone="working"]{color:#ffd0a0}
      .voice-status[data-tone="speak"]{color:#b9e9d0}
      .voice-status[data-tone="hear"]{color:#ffd888}
      .voice-status[data-tone="wait"]{color:#ffd888}
      .voice-heard{margin-top:5px;font-size:12.4px;line-height:1.35;color:#d4c8b7;border-left:2px solid rgba(226,149,63,.55);padding-left:7px;overflow-wrap:anywhere}
      .voice-hint{margin-top:5px;font-size:11.1px;line-height:1.35;color:#9f968a}
      .voice-try{display:flex;flex-wrap:wrap;gap:6px;margin-top:11px}
      .voice-chip{border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.045);color:#e8ddcd;border-radius:999px;padding:8px 11px;font:600 11.6px/1.2 system-ui,sans-serif}
      .voice-gate{margin-top:10px;padding:8px 10px;border:1px solid rgba(226,149,63,.22);border-radius:12px;background:rgba(226,149,63,.045)}
      .voice-gate-head{font:700 11.3px/1.2 system-ui,sans-serif;color:#ffd0a0;margin-bottom:2px}
      .voice-gate-note{font:500 10.4px/1.35 system-ui,sans-serif;color:#a69d91;margin-bottom:6px}
      .voice-gate-row{display:flex;align-items:center;gap:7px;padding:3px 0}
      .voice-gate-result{font:500 10.6px/1.3 system-ui,sans-serif;color:#cfc4b6;min-width:0}
      .voice-chime{display:flex;align-items:center;gap:9px;margin-top:10px;padding:7px 10px;border:1px solid rgba(255,255,255,.08);border-radius:12px;background:rgba(255,255,255,.025)}
      .voice-chime label{font:600 11.3px/1.2 system-ui,sans-serif;color:#cfc4b6;white-space:nowrap}
      .voice-chime input{flex:1;min-width:0;accent-color:#e2953f}
      .voice-chime output{min-width:28px;text-align:right;font:600 11.3px/1.2 system-ui,sans-serif;color:#ffd0a0}
      .voice-log{margin-top:10px;padding:8px 10px;border:1px solid rgba(255,255,255,.08);border-radius:12px;background:rgba(255,255,255,.025)}
      .voice-log-head{font:600 10.8px/1.2 system-ui,sans-serif;letter-spacing:.03em;text-transform:uppercase;color:#a69d91;margin-bottom:4px}
      .voice-log-list{max-height:76px;overflow:auto;font:500 10.8px/1.35 system-ui,sans-serif;color:#cfc4b6}
      .voice-log-row{display:flex;gap:7px;padding:3px 0;border-top:1px solid rgba(255,255,255,.06)}
      .voice-log-row:first-child{border-top:0;padding-top:0}
      .voice-log-time{flex:none;color:#ffd0a0;font-variant-numeric:tabular-nums}
      .voice-warn{margin-top:10px;padding:9px 11px;border:1px solid rgba(251,113,133,.55);border-radius:11px;background:rgba(251,113,133,.12);color:#ffe4e8;font:600 11.8px/1.4 system-ui,sans-serif}
      .voice-type-row{display:flex;gap:7px;margin-top:11px}
      .voice-type{flex:1;min-width:0;border-radius:12px;border:1px solid rgba(255,255,255,.13);background:#111;color:#fff;padding:11px 12px;font:14px/1.25 system-ui,sans-serif}
      .voice-type::placeholder{color:#8f877b}
      .voice-safe{display:flex;align-items:flex-start;gap:6px;margin-top:10px;font-size:10.6px;line-height:1.4;color:#a69d91}
      .voice-safe svg{width:13px;height:13px;flex:none;margin-top:1px;color:#ffbd72}
      @media (min-width:900px){.voice-layer{justify-content:flex-end;padding:20px 24px}.voice-sheet{width:410px}}
      @media (prefers-reduced-motion:reduce){.voice-ring{animation:none!important}}
    `;
    document.head.appendChild(style);
  }

  /* Keep the voice control wherever it fits: in the bottom bar on a phone, as the
     floating pill on a wide screen. Called on mount, after every render and on a
     resize, so it is never left behind by a screen being drawn again. */
  function voiceDrivePlace() {
    const button = document.getElementById("voice-drive-button");
    if (!button) return;
    const tabs = document.querySelector(".mobile-tabs");
    const phone = typeof window !== "undefined" && window.innerWidth <= 640;
    if (phone && tabs) {
      if (button.parentElement !== tabs) tabs.appendChild(button);
      button.classList.add("in-tabs");
      button.classList.remove("no-bar");
      return;
    }
    button.classList.remove("in-tabs");
    button.classList.toggle("no-bar", Boolean(phone));
    if (button.parentElement !== document.body) document.body.appendChild(button);
  }
  if (typeof window !== "undefined") window.addEventListener("resize", () => voiceDrivePlace());
  /* On a phone the button lives inside the bottom bar, which the app draws again
     on every screen. Put it back after a re-draw instead of losing it. */
  function voiceDriveReseat() {
    voiceDrivePlace();
    if (document.getElementById("voice-drive-button")) return;
    voiceDriveMounted = false;
    voiceDriveMount();
  }
  function voiceDriveMount() {
    if (voiceDriveMounted) return;
    if (!document.body) return;
    voiceDriveMounted = true;
    voiceDriveStyle();
    if (document.getElementById("voice-drive-button")) return;
    const button = document.createElement("button");
    button.id = "voice-drive-button";
    button.type = "button";
    button.setAttribute("aria-label", "Drive with Reno by voice");
    button.title = "Drive with Reno by voice";
    button.innerHTML = `${icon("mic")}<span>Voice</span>`;
    button.addEventListener("click", () => {
      if (voiceDrivePanel) {
        if (voiceDriveSession) {
          voiceDriveStop("Voice is paused.");
          const orb = document.getElementById("voice-orb");
          if (orb) orb.dataset.listening = "0";
          return;
        }
        voiceDriveStart();
        return;
      }
      voiceDriveOpenPanel();
    });
    document.body.appendChild(button);
    voiceDrivePlace();
    if (typeof speechSynthesis !== "undefined" && typeof speechSynthesis.getVoices === "function" && !voiceDriveVoicesWired) {
      voiceDriveVoicesWired = true;
      voiceDrivePick();
      speechSynthesis.addEventListener?.("voiceschanged", () => {
        voiceDriveCurrentVoice = voiceDrivePick();
      });
    }
  }

  function voiceDriveOpenPanel() {
    if (voiceDrivePanel) return;
    voiceDriveStyle();
    voiceDriveChimeLevel = voiceDriveChimeLoad();
    voiceDriveActionLog = voiceDriveActionLoad();
    document.body.insertAdjacentHTML("beforeend", voiceDriveShellHtml());
    voiceDrivePanel = document.getElementById("voice-drive");
    voiceDriveActionRender();
    document.body.classList.add("voice-open");
    if (typeof askClose === "function") askClose();
    voiceDrivePanel.addEventListener("click", (event) => {
      const close = event.target.closest("[data-voice-close]");
      if (close) return voiceDriveClose();
      const gate = event.target.closest("[data-voice-gate]");
      if (gate) {
        voiceDriveGateTest(gate.getAttribute("data-voice-gate"));
        return;
      }
      const orb = event.target.closest("[data-voice-orb]");
      if (orb) {
        if (voiceDriveSession) voiceDriveStop("Voice is stopped.");
        else voiceDriveStart();
        return;
      }
      const say = event.target.closest("[data-voice-say]");
      if (say) {
        const text = say.getAttribute("data-voice-say") || "";
        voiceDriveHandle(text, "typed");
      }
    });
    const form = voiceDrivePanel.querySelector("[data-voice-form]");
    if (form) {
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        const input = document.getElementById("voice-type");
        const text = input ? input.value.trim() : "";
        if (!text) return;
        input.value = "";
        voiceDriveHandle(text, "typed");
      });
    }
    const chime = voiceDrivePanel.querySelector("#voice-chime");
    const chimeOut = voiceDrivePanel.querySelector("#voice-chime-out");
    if (chime) {
      const showChimeLevel = () => {
        voiceDriveChimeLevel = Math.max(0, Math.min(100, Number(chime.value) || 0));
        voiceDriveChimeStore(voiceDriveChimeLevel);
        if (chimeOut) chimeOut.textContent = voiceDriveChimeLevel ? `${Math.round(voiceDriveChimeLevel)}%` : "Off";
      };
      chime.addEventListener("input", showChimeLevel);
      chime.addEventListener("change", () => {
        showChimeLevel();
        voiceDriveChime();
      });
    }
    voiceDriveStart();
    const button = document.getElementById("voice-drive-button");
    if (button) button.setAttribute("aria-expanded", "true");
  }

  if (typeof window !== "undefined") {
    window.addEventListener("hashchange", () => {
      if (!voiceDrivePanel) return;
      const title = voiceDrivePageTitle();
      if (title) voiceDriveStatus(`Listening on ${title}.`, "ok");
    });
    window.addEventListener("beforeunload", () => {
      voiceDriveStop();
      voiceDriveStopSpeech();
    });
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", voiceDriveMount, { once: true });
    else setTimeout(voiceDriveMount, 0);
  }
