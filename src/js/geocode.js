  // files/js/geocode.js
  var AB = { lat0: 48.9, lat1: 60.1, lon0: -120.5, lon1: -109.4 };
  var inAlberta = (lat, lon) => Number.isFinite(lat) && Number.isFinite(lon) && lat >= AB.lat0 && lat <= AB.lat1 && lon >= AB.lon0 && lon <= AB.lon1;
  var withTimeout = async (url, ms = 7e3) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms);
    try {
      const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: "application/json" } });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  };
  var SUFFIX = {
    street: "st",
    st: "st",
    avenue: "ave",
    ave: "ave",
    av: "ave",
    crescent: "cres",
    cres: "cres",
    drive: "dr",
    dr: "dr",
    road: "rd",
    rd: "rd",
    place: "pl",
    pl: "pl",
    boulevard: "blvd",
    blvd: "blvd",
    trail: "tr",
    tr: "tr",
    court: "ct",
    ct: "ct",
    lane: "ln",
    ln: "ln",
    close: "cl",
    cl: "cl",
    circle: "cir",
    cir: "cir",
    terrace: "terr",
    terr: "terr",
    parkway: "pkwy",
    pkwy: "pkwy",
    highway: "hwy",
    hwy: "hwy",
    way: "way",
    row: "row",
    bay: "bay",
    green: "green",
    manor: "manor",
    gardens: "gdn",
    garden: "gdn",
    gdn: "gdn",
    point: "pt",
    pt: "pt",
    view: "view",
    rise: "rise",
    landing: "landing",
    common: "common",
    heights: "hts",
    hts: "hts",
    square: "sq",
    sq: "sq"
  };
  var normCity = (v) => norm2(v).replace(/\bst\b/g, "saint");
  var norm2 = (v) => String(v || "").toLowerCase().replace(/[’']/g, "").replace(/\b(\d+)(st|nd|rd|th)\b/g, "$1").replace(/[^a-z0-9]+/g, " ").trim().split(/\s+/).filter(Boolean).map((w) => SUFFIX[w] || w).join(" ");
  var cleanAddress = (address) => String(address || "").replace(/\s+/g, " ").replace(/[,\s]+AB\.?$/i, "").replace(/[,\s]+Alberta$/i, "").replace(/[,\s]+Canada$/i, "").trim();
  var normalizePostal = (postal) => String(postal || "").toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^(.{3})(.{3})$/, "$1 $2");
  var postalKey = (postal) => String(normalizePostal(postal)).replace(/\s/g, "");
  var parseAddress = (address, city = "", postal = "") => {
    let line2 = cleanAddress(address);
    const town = String(city || "").trim();
    const post2 = postalKey(postal) || (line2.toUpperCase().match(/\b[Tt]\d[A-Za-z]\s?\d[A-Za-z]\d\b/) || [""])[0].replace(/\s/g, "");
    if (post2) line2 = line2.replace(new RegExp(post2.split("").join("\\s*"), "ig"), " ").replace(/\s{2,}/g, " ").trim();
    if (town) line2 = line2.replace(new RegExp(`,?\\s*${town.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`, "i"), "").trim();
    const unit = line2.match(/^\s*(?:#|unit|suite|apt|apartment)\s*[\w-]+\s*[-,]?\s*/i) || line2.match(/^\s*\d{1,3}\s*-\s*(?=\d{1,6}\s+[A-Za-z])/);
    if (unit) line2 = line2.slice(unit[0].length).trim();
    const house = line2.match(/^\s*(\d+[A-Za-z]?)(?:\s*[-,]\s*|\s+)/);
    const number2 = house ? house[1].replace(/[^0-9A-Za-z]/g, "") : "";
    const street = (house ? line2.slice(house[0].length) : line2).split(",")[0].replace(/\s+/g, " ").trim();
    return { line: line2, number: number2, street, city: town, postal: normalizePostal(post2) };
  };
  var targetStreetWords = (p) => norm2(p.street).split(" ").filter(Boolean);
  var overlap = (a, b) => {
    const A = new Set(a);
    const B2 = new Set(b);
    if (!A.size || !B2.size) return 0;
    let hit = 0;
    A.forEach((w) => {
      if (B2.has(w)) hit += 1;
    });
    return hit / Math.max(A.size, B2.size);
  };
  var addressOfPhoton = (p) => {
    const street = p.street || p.name || p.locality || "";
    const number2 = p.housenumber || (String(p.name || "").match(/^\s*(\d+[A-Za-z]?)\b/) || [])[1] || "";
    return {
      number: String(number2 || "").replace(/[^0-9A-Za-z]/g, ""),
      street: String(street || "").replace(/^\s*\d+[A-Za-z]?\s+/, ""),
      city: p.city || p.town || p.village || p.municipality || p.locality || p.county || "",
      postal: p.postcode || "",
      label: [p.name, p.street, p.city || p.town, p.state].filter(Boolean).join(", "),
      source: "photon",
      type: p.osm_value || p.type || ""
    };
  };
  var addressOfArcgis = (hit) => {
    const attrs = hit.attributes || {};
    const full = attrs.Match_addr || hit.address || "";
    const first3 = String(full).split(",")[0].trim();
    const number2 = (first3.match(/^\s*(\d+[A-Za-z]?)\b/) || [])[1] || "";
    return {
      number: String(number2).replace(/[^0-9A-Za-z]/g, ""),
      street: first3.replace(/^\s*\d+[A-Za-z]?\s+/, ""),
      city: attrs.City || String(full).split(",")[1] || "",
      postal: (String(full).match(/\b[A-Z]\d[A-Z] ?\d[A-Z]\d\b/i) || [])[0] || attrs.Postal || "",
      label: full,
      source: "arcgis",
      type: attrs.Addr_type || "",
      providerScore: Number(hit.score) || 0
    };
  };
  var fromArcgis = async (query) => {
    const data = await withTimeout(`https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?SingleLine=${encodeURIComponent(query)}&f=json&maxLocations=5&countryCode=CAN&outFields=Addr_type,Match_addr,Postal,City&outSR=4326`);
    return (data && data.candidates || []).map((hit) => {
      const lat = Number(hit.location && hit.location.y);
      const lon = Number(hit.location && hit.location.x);
      if (!inAlberta(lat, lon)) return null;
      return { lat, lon, ...addressOfArcgis(hit) };
    }).filter(Boolean);
  };
  var scoreCandidate = (cand, target) => {
    const streetScore = overlap(targetStreetWords(target), norm2(cand.street).split(" ").filter(Boolean));
    if (target.street && streetScore < 0.55) return null;
    const postalMatch = target.postal && cand.postal ? postalKey(target.postal) === postalKey(cand.postal) : null;
    const cityMatch = !target.city || !cand.city ? null : normCity(cand.city) === normCity(target.city);
    if (cityMatch === false) return null;
    if (target.city && cityMatch !== true && !postalMatch) return null;
    if (target.number && cand.number && target.number !== cand.number) return null;
    let score = 0;
    if (cityMatch) score += 22;
    if (postalMatch) score += 34;
    if (target.number && cand.number === target.number) score += 46;
    else if (target.number && !cand.number) score += 4;
    else if (!target.number) score += 14;
    score += streetScore * 34;
    if (/house|building|residential|apartments|dwelling|pointaddress|streetaddress/i.test(cand.type)) score += 8;
    if (cand.providerScore >= 95) score += 5;
    if (!cand.number && !target.number) score += 4;
    const exact = Boolean(target.number && cand.number === target.number && streetScore >= 0.8);
    const street = !exact && streetScore >= 0.55;
    if (!exact && !street) return null;
    return {
      ...cand,
      score: Math.min(99, Math.round(score)),
      precision: exact ? "exact" : "street",
      confidence: exact ? Math.min(99, Math.round(score + 8)) : Math.min(84, Math.round(score))
    };
  };
  var fromPhoton = async (query) => {
    const data = await withTimeout(`https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=10&lang=en`);
    const features = data && data.features || [];
    return features.map((f) => {
      const p = f.properties || {};
      const coords = f.geometry && f.geometry.coordinates || [];
      const lon = Number(coords[0]);
      const lat = Number(coords[1]);
      if (!inAlberta(lat, lon)) return null;
      if ((p.countrycode || p.country_code || "").toLowerCase() !== "ca") return null;
      return { lat, lon, ...addressOfPhoton(p) };
    }).filter(Boolean);
  };
  var bestOf = (candidates, target) => candidates.map((cand) => scoreCandidate(cand, target)).filter(Boolean).sort((a, b) => b.score - a.score || (a.precision === "exact" ? -1 : 1))[0] || null;
  async function geocodeAddress(address, city = "", postal = "") {
    const target = parseAddress(address, city, postal);
    if (!target.line && !target.city) return null;
    if (!target.line) {
      return { lat: null, lon: null, precision: "none", confidence: 0, label: "", source: "none", target };
    }
    const line2 = target.line;
    const town = target.city || String(city || "").trim();
    const post2 = target.postal;
    const queries = [];
    if (line2 && town && post2) queries.push(`${line2}, ${town}, ${post2}, Alberta, Canada`);
    if (line2 && town) queries.push(`${line2}, ${town}, Alberta, Canada`);
    if (line2 && post2) queries.push(`${line2}, ${post2}, Alberta, Canada`);
    if (line2) queries.push(`${line2}, Alberta, Canada`);
    const candidates = [];
    for (const q of queries.slice(0, 2)) {
      const [arcgis, photon] = await Promise.all([fromArcgis(q), fromPhoton(q)]);
      candidates.push(...arcgis, ...photon);
      const best = bestOf(candidates, target);
      if (best && best.precision === "exact" && best.confidence >= 80) break;
    }
    return bestOf(candidates, target);
  }
  var geoKey = (address, city, postal = "") => `${cleanAddress(address).toLowerCase()}|${String(city || "").trim().toLowerCase()}|${postalKey(postal)}`;

