  // files/js/merge.js
  var isObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
  var has = (object, key) => Boolean(object) && Object.prototype.hasOwnProperty.call(object, key);
  var same = (a, b) => {
    if (a === b) return true;
    try {
      return JSON.stringify(a) === JSON.stringify(b);
    } catch {
      return false;
    }
  };
  var copy = (value) => {
    if (value === void 0) return void 0;
    try {
      return JSON.parse(JSON.stringify(value));
    } catch {
      return value;
    }
  };
  var arrayKey = (base, local, remote2) => {
    const lists = [base, local, remote2].filter(Array.isArray);
    const records = lists.filter((list2) => list2.length);
    if (!records.length) return null;
    for (const key of ["id", "key", "email"]) {
      const usable = records.every((list2) => list2.every((item) => isObject(item) && item[key] !== void 0 && item[key] !== null));
      if (usable) return key;
    }
    return null;
  };
  var primitiveArray = (list2) => list2.every((item) => item === null || ["string", "number", "boolean"].includes(typeof item));
  function mergeWorkspace(base, local, remote2) {
    const conflicts = [];
    const note = (path) => {
      if (conflicts.length < 40) conflicts.push(path || "workspace");
    };
    const merge = (b, l, r, path) => {
      if (same(l, b)) return copy(r);
      if (same(r, b)) return copy(l);
      if (same(l, r)) return copy(l);
      if (isObject(l) && isObject(r) && l.id !== void 0 && String(l.id) === String(r.id)) {
        const stamp2 = ["createdAt", "at", "openedAt", "joined", "issued"].find((key) => l[key] && r[key] && String(l[key]) !== String(r[key]));
        if (stamp2) {
          note(path);
          const lt = Date.parse(l[stamp2]);
          const rt = Date.parse(r[stamp2]);
          return !Number.isFinite(lt) || Number.isFinite(rt) && rt > lt ? copy(r) : copy(l);
        }
      }
      if (isObject(l) && isObject(r)) {
        const before = isObject(b) ? b : {};
        const out = {};
        const keys = /* @__PURE__ */ new Set([...Object.keys(before), ...Object.keys(l), ...Object.keys(r)]);
        for (const key of keys) {
          const lb = has(l, key);
          const rb = has(r, key);
          if (!lb && !rb) continue;
          const child = path ? `${path}.${key}` : key;
          if (!lb) {
            if (same(r[key], before[key])) continue;
            out[key] = copy(r[key]);
            if (has(before, key)) note(child);
            continue;
          }
          if (!rb) {
            if (same(l[key], before[key])) continue;
            out[key] = copy(l[key]);
            if (has(before, key)) note(child);
            continue;
          }
          out[key] = merge(before[key], l[key], r[key], child);
        }
        return out;
      }
      if (Array.isArray(l) && Array.isArray(r)) {
        const key = arrayKey(b, l, r);
        if (key) {
          const before2 = Array.isArray(b) ? b : [];
          const bm = new Map(before2.map((item) => [String(item[key]), item]));
          const rm = new Map(r.map((item) => [String(item[key]), item]));
          const out = [];
          const seen = /* @__PURE__ */ new Set();
          for (const item of l) {
            const id = String(item[key]);
            if (seen.has(id)) continue;
            seen.add(id);
            const old = bm.get(id);
            const other = rm.get(id);
            const child = `${path}[${id}]`;
            if (other === void 0) {
              if (old === void 0 || !same(item, old)) {
                out.push(copy(item));
                if (old !== void 0) note(child);
              }
              continue;
            }
            out.push(merge(old, item, other, child));
          }
          for (const item of r) {
            const id = String(item[key]);
            if (seen.has(id)) continue;
            seen.add(id);
            const old = bm.get(id);
            if (old === void 0 || !same(item, old)) {
              out.push(copy(item));
              if (old !== void 0) note(`${path}[${id}]`);
            }
          }
          return out;
        }
        const before = Array.isArray(b) ? b : [];
        if (primitiveArray(l) && primitiveArray(r) && primitiveArray(before)) {
          const bs = new Set(before);
          const rs = new Set(r);
          const ls = new Set(l);
          const out = [];
          for (const item of l) {
            if (bs.has(item) && !rs.has(item)) continue;
            out.push(copy(item));
          }
          for (const item of r) {
            if (!ls.has(item) && !bs.has(item)) out.push(copy(item));
          }
          if (!same(l, r) && !same(l, before) && !same(r, before)) note(path);
          return out;
        }
        note(path);
        return copy(l);
      }
      note(path);
      return copy(l);
    };
    return { value: merge(base, local, remote2, ""), conflicts };
  }

