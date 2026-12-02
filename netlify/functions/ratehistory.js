// Daily 30-yr fixed rate history by loan type — Optimal Blue Mortgage Market
// Indices via the official FRED API (api.stlouisfed.org). Needs FRED_API_KEY
// set as a Netlify environment variable. Cached 6 hours at the CDN.
const SERIES = {
  conv: "OBMMIC30YF",
  fha: "OBMMIFHA30YF",
  va: "OBMMIVA30YF",
  jumbo: "OBMMIJUMBO30YF",
  usda: "OBMMIUSDA30YF",
};

exports.handler = async () => {
  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Cache-Control": "public, max-age=21600",
  };
  const key = process.env.FRED_API_KEY;
  if (!key) return { statusCode: 500, headers, body: JSON.stringify({ error: "FRED_API_KEY not set" }) };

  async function tFetch(url, ms) {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), ms);
    try { return await fetch(url, { signal: ac.signal }); }
    finally { clearTimeout(t); }
  }

  const start = new Date(Date.now() - 400 * 86400000).toISOString().slice(0, 10);
  const out = {};
  let asOf = "";
  try {
    await Promise.all(Object.entries(SERIES).map(async ([k, id]) => {
      const res = await tFetch(
        "https://api.stlouisfed.org/fred/series/observations?series_id=" + id +
        "&api_key=" + key + "&file_type=json&observation_start=" + start, 8000
      );
      if (!res.ok) throw new Error(id + " " + res.status);
      const j = await res.json();
      const rows = (j.observations || []).filter(o => o.value !== "." && !isNaN(parseFloat(o.value)));
      if (!rows.length) throw new Error(id + " no data");
      out[k] = rows.map(o => o.date.slice(2).replace(/-/g, "") + ":" + parseFloat(o.value)).join(",");
      const last = rows[rows.length - 1].date;
      if (last > asOf) asOf = last;
    }));
    return { statusCode: 200, headers, body: JSON.stringify({ asOf, source: "Optimal Blue MMI via FRED", series: out }) };
  } catch (e) {
    return { statusCode: 502, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ error: String(e) }) };
  }
};
