  // files/js/picker.js
  var optionHtml = (o) => `<button type="button" class="spick-option" role="option" data-spick-option data-value="${esc(o.value)}" data-label="${esc(o.label)}" data-search="${esc([o.label, o.group, o.note].filter(Boolean).join(" "))}">
  <span class="spick-option-label">${esc(o.label)}</span>
  ${o.note ? `<span class="spick-option-note">${esc(o.note)}</span>` : ""}
</button>`;
  var menuHtml = (options2) => {
    const groups = /* @__PURE__ */ new Map();
    options2.forEach((o) => {
      const group = o.group || "Options";
      if (!groups.has(group)) groups.set(group, []);
      groups.get(group).push(o);
    });
    return [...groups.entries()].map(([group, rows]) => `<div class="spick-group" data-spick-group>
    <div class="spick-group-label">${esc(group)}</div>
    ${rows.map(optionHtml).join("")}
  </div>`).join("") + '<div class="spick-empty" data-spick-empty hidden>No matches \u2014 try another word.</div>';
  };
  function searchPicker({
    id,
    value = "",
    options: options2 = [],
    placeholder = "Search\u2026",
    className = "",
    key = "",
    resetOnSelect = false,
    ariaLabel = "",
    browse = false
  } = {}) {
    const selected = options2.find((o) => String(o.value) === String(value));
    const trigger = browse ? `<button type="button" class="spick-trigger" data-spick-trigger aria-haspopup="listbox" aria-expanded="false" aria-label="${esc(ariaLabel || placeholder)}">
        <span class="spick-trigger-label">${esc(selected?.label || placeholder)}</span>
        <span class="spick-caret" aria-hidden="true">\u2304</span>
      </button>` : `<input type="text" class="spick-input" data-spick-input value="${esc(selected?.label || "")}" placeholder="${esc(placeholder)}" autocomplete="off" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-label="${esc(ariaLabel || placeholder)}">
    <span class="spick-caret" aria-hidden="true">\u2304</span>`;
    return `<div class="spick ${browse ? "spick-browse" : ""} ${className}" data-spick data-spick-key="${esc(key)}" data-value="${esc(value)}" data-placeholder="${esc(placeholder)}" data-reset="${resetOnSelect ? "1" : "0"}">
    ${trigger}
    <input type="hidden" id="${esc(id)}" data-spick-value value="${esc(value)}">
    <div class="spick-menu" data-spick-menu hidden role="listbox">${menuHtml(options2)}</div>
  </div>`;
  }
  var visibleOptions = (root) => [...root.querySelectorAll("[data-spick-option]")].filter((el) => !el.hidden);
  var currentOption = (root) => root.querySelector("[data-spick-option].active");
  var closePicker = (root) => {
    if (!root) return;
    root.classList.remove("open");
    const menu = root.querySelector("[data-spick-menu]");
    const input = root.querySelector("[data-spick-input], [data-spick-trigger]");
    if (menu) menu.hidden = true;
    if (input) input.setAttribute("aria-expanded", "false");
    root.querySelectorAll("[data-spick-option].active").forEach((el) => el.classList.remove("active"));
  };
  var closeAll = (except = null) => {
    document.querySelectorAll("[data-spick].open").forEach((root) => {
      if (root !== except) closePicker(root);
    });
  };
  var filterPicker = (root, query) => {
    const q = String(query || "").trim().toLowerCase();
    let shown = 0;
    root.querySelectorAll("[data-spick-group]").forEach((group) => {
      let groupShown = 0;
      group.querySelectorAll("[data-spick-option]").forEach((option) => {
        const hit = !q || String(option.getAttribute("data-search") || "").toLowerCase().includes(q);
        option.hidden = !hit;
        if (hit) groupShown += 1;
      });
      group.hidden = groupShown === 0;
      shown += groupShown;
    });
    const empty2 = root.querySelector("[data-spick-empty]");
    if (empty2) empty2.hidden = shown > 0;
    root.querySelectorAll("[data-spick-option].active").forEach((el) => el.classList.remove("active"));
  };
  var press = null;
  var menuMaxHeight = () => Math.round(Math.min(window.innerHeight * 0.62, 460));
  /* A phone keeps the header stuck at the top and the tab bar fixed at the
     bottom. Keep the open list inside the clear space between them, so the
     header never covers the first option and the tab bar never covers the last. */
  var menuSafeArea = () => {
    let top = 8;
    let bottom = window.innerHeight - 8;
    document.querySelectorAll(".topbar, .admin-view-banner").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.bottom > 0 && r.bottom < window.innerHeight * 0.6) top = Math.max(top, Math.round(r.bottom) + 8);
    });
    const tabs = document.querySelector(".mobile-tabs");
    if (tabs) {
      const r = tabs.getBoundingClientRect();
      const cs = window.getComputedStyle(tabs);
      if (cs.display !== "none" && cs.position === "fixed" && r.top > window.innerHeight * 0.5) bottom = Math.min(bottom, Math.round(r.top) - 8);
    }
    if (bottom - top < 160) return { top: 8, bottom: window.innerHeight - 8 };
    return { top, bottom };
  };
  var positionMenu = (root) => {
    const input = root.querySelector("[data-spick-input], [data-spick-trigger]");
    const menu = root.querySelector("[data-spick-menu]");
    if (!input || !menu) return;
    const rect = input.getBoundingClientRect();
    const width = Math.min(Math.max(rect.width, 290), Math.max(240, window.innerWidth - 20));
    menu.style.width = `${Math.round(width)}px`;
    menu.style.left = `${Math.round(Math.max(10, Math.min(rect.left, window.innerWidth - width - 10)))}px`;
    const safe = menuSafeArea();
    const maxHeight = Math.max(160, Math.min(menuMaxHeight(), safe.bottom - safe.top));
    menu.style.maxHeight = `${Math.round(maxHeight)}px`;
    const height = Math.min(menu.scrollHeight || 280, maxHeight);
    let top = rect.bottom + 6;
    if (top + height > safe.bottom) top = rect.top - height - 6;
    top = Math.max(safe.top, Math.min(top, safe.bottom - height));
    menu.style.top = `${Math.round(top)}px`;
  };
  var openPicker = (root) => {
    if (!root) return;
    closeAll(root);
    const menu = root.querySelector("[data-spick-menu]");
    const input = root.querySelector("[data-spick-input], [data-spick-trigger]");
    if (!menu || !input) return;
    const keepX = window.scrollX;
    const keepY = window.scrollY;
    menu.hidden = false;
    root.classList.add("open");
    input.setAttribute("aria-expanded", "true");
    filterPicker(root, "");
    positionMenu(root);
    requestAnimationFrame(() => {
      if (Math.abs(window.scrollY - keepY) > 2 || Math.abs(window.scrollX - keepX) > 2) {
        window.scrollTo({ left: keepX, top: keepY, behavior: "auto" });
        positionMenu(root);
      }
    });
  };
  var chooseOption = (root, option) => {
    if (!root || !option) return;
    const input = root.querySelector("[data-spick-input]");
    const trigger = root.querySelector("[data-spick-trigger] .spick-trigger-label");
    const hidden2 = root.querySelector("[data-spick-value]");
    if (!input && !trigger || !hidden2) return;
    const value = option.getAttribute("data-value") || "";
    const label = option.getAttribute("data-label") || value;
    hidden2.value = value;
    if (input) input.value = label;
    if (trigger) trigger.textContent = label;
    root.dataset.value = value;
    closePicker(root);
    const pageY = window.scrollY;
    hidden2.dispatchEvent(new Event("change", { bubbles: true }));
    requestAnimationFrame(() => {
      if (Math.abs(window.scrollY - pageY) > 2) window.scrollTo({ top: pageY, behavior: "auto" });
    });
    if (root.dataset.reset === "1") {
      setTimeout(() => {
        if (!root.isConnected) return;
        hidden2.value = "";
        if (input) input.value = "";
        const placeholder = root.dataset.placeholder || "";
        if (trigger) trigger.textContent = placeholder;
        root.dataset.value = "";
      }, 0);
    }
  };
  var moveActive = (root, step2) => {
    const options2 = visibleOptions(root);
    if (!options2.length) return;
    const current = currentOption(root);
    let index19 = options2.indexOf(current);
    index19 = index19 < 0 ? step2 > 0 ? 0 : options2.length - 1 : (index19 + step2 + options2.length) % options2.length;
    options2.forEach((el) => el.classList.remove("active"));
    options2[index19].classList.add("active");
    options2[index19].scrollIntoView({ block: "nearest" });
  };
  document.addEventListener("focusin", (e) => {
    const input = e.target.closest("[data-spick-input]");
    if (!input) return;
    const root = input.closest("[data-spick]");
    if (!root) return;
    input.select();
    openPicker(root);
  });
  document.addEventListener("click", (e) => {
    const input = e.target.closest("[data-spick-input], [data-spick-trigger]");
    if (!input) return;
    const root = input.closest("[data-spick]");
    if (!root || root.classList.contains("open")) return;
    openPicker(root);
  }, true);
  document.addEventListener("input", (e) => {
    const input = e.target.closest("[data-spick-input]");
    if (!input) return;
    const root = input.closest("[data-spick]");
    if (!root) return;
    if (!root.classList.contains("open")) openPicker(root);
    filterPicker(root, input.value);
  });
  document.addEventListener("pointerdown", (e) => {
    const option = e.target.closest("[data-spick-option]");
    if (option) {
      const root = option.closest("[data-spick]");
      if (root) {
        press = { option, root, x: e.clientX, y: e.clientY, moved: false };
        return;
      }
    }
    if (e.target.closest("[data-spick]")) {
      press = null;
      return;
    }
    press = null;
    closeAll();
  });
  document.addEventListener("pointermove", (e) => {
    if (!press) return;
    if (Math.abs(e.clientX - press.x) > 8 || Math.abs(e.clientY - press.y) > 8) press.moved = true;
  });
  document.addEventListener("pointerup", (e) => {
    if (!press) return;
    const held = press;
    press = null;
    if (held.moved) return;
    const option = e.target.closest?.("[data-spick-option]");
    if (option !== held.option) return;
    e.preventDefault();
    chooseOption(held.root, option);
  });
  document.addEventListener("pointercancel", () => {
    press = null;
  });
  document.addEventListener("keydown", (e) => {
    const input = e.target.closest("[data-spick-input]");
    if (!input) return;
    const root = input.closest("[data-spick]");
    if (!root) return;
    if (e.key === "Escape") {
      e.preventDefault();
      closePicker(root);
      input.blur();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!root.classList.contains("open")) openPicker(root);
      moveActive(root, 1);
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!root.classList.contains("open")) openPicker(root);
      moveActive(root, -1);
      return;
    }
    if (e.key === "Enter") {
      const active = currentOption(root);
      if (active) {
        e.preventDefault();
        chooseOption(root, active);
      }
    }
  });
  document.addEventListener("focusout", (e) => {
    const input = e.target.closest("[data-spick-input]");
    if (!input) return;
    const root = input.closest("[data-spick]");
    if (!root) return;
    setTimeout(() => {
      if (!root.isConnected || press || root.contains(document.activeElement)) return;
      closePicker(root);
      const hidden2 = root.querySelector("[data-spick-value]");
      const selected = [...root.querySelectorAll("[data-spick-option]")].find((o) => o.getAttribute("data-value") === hidden2?.value);
      input.value = selected?.getAttribute("data-label") || "";
    }, 120);
  });
  window.addEventListener("scroll", (e) => {
    if (e.target.closest?.("[data-spick-menu]")) return;
    closeAll();
  }, true);
  window.addEventListener("resize", () => closeAll());

