  // files/js/weather.js
  var TOWNS = {
    "Calgary": [51.0447, -114.0719],
    "Edmonton": [53.5461, -113.4938],
    "Red Deer": [52.2681, -113.8112],
    "Lethbridge": [49.6956, -112.8451],
    "Fort McMurray": [56.7264, -111.381],
    "Grande Prairie": [55.1707, -118.7947],
    "Medicine Hat": [50.0405, -110.6764],
    "Airdrie": [51.2917, -114.0144],
    "St. Albert": [53.6305, -113.6256],
    "Spruce Grove": [53.545, -113.9009],
    "Sherwood Park": [53.5412, -113.2957],
    "Leduc": [53.2594, -113.549],
    "Cochrane": [51.189, -114.4672],
    "Okotoks": [50.7256, -113.9749],
    "Chestermere": [51.037, -113.8211],
    "Canmore": [51.089, -115.359],
    "Banff": [51.1784, -115.5708],
    "Drumheller": [51.465, -112.71],
    "Lloydminster": [53.278, -110.005],
    "Camrose": [53.0168, -112.835],
    "Wetaskiwin": [52.969, -113.377],
    "Lacombe": [52.468, -113.737],
    "Sylvan Lake": [52.308, -114.097],
    "Brooks": [50.564, -111.898],
    "Cold Lake": [54.464, -110.183],
    "Edson": [53.582, -116.435],
    "Hinton": [53.411, -117.563],
    "Whitecourt": [54.142, -115.684],
    "Slave Lake": [55.283, -114.769],
    "Peace River": [56.234, -117.29],
    "High River": [50.583, -113.871],
    "Strathmore": [51.038, -113.396],
    "Drayton Valley": [53.222, -114.977],
    "Bonnyville": [54.268, -110.735],
    "Stettler": [52.323, -112.711],
    "Vegreville": [53.5, -112.052],
    "Morinville": [53.802, -113.649],
    "Beaumont": [53.353, -113.416],
    "Fort Saskatchewan": [53.712, -113.214],
    "Athabasca": [54.721, -113.285],
    "Rocky Mountain House": [52.375, -114.921],
    "Olds": [51.793, -114.106],
    "Innisfail": [52.026, -113.95],
    "Ponoka": [52.676, -113.581],
    "Barrhead": [54.123, -114.402],
    "Westlock": [54.152, -113.854],
    "Stony Plain": [53.526, -114.005]
  };
  var DEFAULT_TOWNS = ["Calgary", "Edmonton", "Red Deer", "Lethbridge", "Grande Prairie", "Fort McMurray", "Medicine Hat"];
  var SKY = {
    0: ["Clear", "\u2600\uFE0F"],
    1: ["Mostly clear", "\u{1F324}"],
    2: ["Partly cloudy", "\u26C5"],
    3: ["Overcast", "\u2601\uFE0F"],
    45: ["Fog", "\u{1F32B}"],
    48: ["Freezing fog", "\u{1F32B}"],
    51: ["Light drizzle", "\u{1F326}"],
    53: ["Drizzle", "\u{1F326}"],
    55: ["Heavy drizzle", "\u{1F327}"],
    56: ["Freezing drizzle", "\u{1F327}"],
    57: ["Freezing drizzle", "\u{1F327}"],
    61: ["Light rain", "\u{1F326}"],
    63: ["Rain", "\u{1F327}"],
    65: ["Heavy rain", "\u{1F327}"],
    66: ["Freezing rain", "\u{1F327}"],
    67: ["Freezing rain", "\u{1F327}"],
    71: ["Light snow", "\u{1F328}"],
    73: ["Snow", "\u{1F328}"],
    75: ["Heavy snow", "\u2744\uFE0F"],
    77: ["Snow grains", "\u{1F328}"],
    80: ["Rain showers", "\u{1F326}"],
    81: ["Rain showers", "\u{1F327}"],
    82: ["Heavy showers", "\u26C8"],
    85: ["Snow showers", "\u{1F328}"],
    86: ["Heavy snow showers", "\u2744\uFE0F"],
    95: ["Thunderstorm", "\u26C8"],
    96: ["Thunderstorm with hail", "\u26C8"],
    99: ["Thunderstorm with hail", "\u26C8"]
  };
  var sky = (code) => SKY[Number(code)] || ["Cloudy", "\u2601\uFE0F"];
  var townCoords = (name) => {
    const key = Object.keys(TOWNS).find((t) => t.toLowerCase() === String(name).toLowerCase());
    return key ? TOWNS[key] : null;
  };
  async function findTown(name) {
    const known = townCoords(name);
    if (known) return { name, lat: known[0], lon: known[1] };
    if (noServiceOn()) return null;
    try {
      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=1&language=en&format=json&countryCode=CA`;
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) return null;
      const data = await res.json();
      const hit = (data.results || [])[0];
      if (!hit) return null;
      return { name: hit.name, admin: hit.admin1 || "", lat: hit.latitude, lon: hit.longitude };
    } catch {
      return null;
    }
  }
  async function fetchTownWeather(name, coords) {
    if (noServiceOn()) return null;
    let point = coords || townCoords(name);
    if (!point) point = await findTown(name);
    if (!point) return null;
    const lat = Array.isArray(point) ? point[0] : point.lat;
    const lon = Array.isArray(point) ? point[1] : point.lon;
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_gusts_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=America%2FEdmonton&forecast_days=7`;
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) return null;
      const data = await res.json();
      const cur = data.current || {};
      const day = data.daily || {};
      const [label, icon2] = sky(cur.weather_code);
      const forecast = (day.time || []).slice(0, 7).map((date, i) => {
        const [dLabel, dIcon] = sky(day.weather_code?.[i]);
        return {
          day: (/* @__PURE__ */ new Date(`${date}T12:00:00`)).toLocaleDateString("en-CA", { weekday: "short" }),
          icon: dIcon,
          label: dLabel,
          hi: Math.round(day.temperature_2m_max?.[i] ?? 0),
          lo: Math.round(day.temperature_2m_min?.[i] ?? 0),
          rain: Math.round(day.precipitation_probability_max?.[i] ?? 0)
        };
      });
      const wind = Math.round(cur.wind_speed_10m ?? 0);
      return {
        city: name,
        at: (/* @__PURE__ */ new Date()).toISOString(),
        temp: Math.round(cur.temperature_2m ?? 0),
        feels: Math.round(cur.apparent_temperature ?? cur.temperature_2m ?? 0),
        condition: label,
        icon: icon2,
        wind,
        gust: Math.round(cur.wind_gusts_10m ?? wind),
        rain: forecast[0]?.rain ?? 0,
        workable: (cur.wind_gusts_10m ?? wind) < 40 && (forecast[0]?.rain ?? 0) < 60,
        forecast,
        live: true
      };
    } catch {
      return null;
    }
  }

