// Input dates are calendar dates as reported by the source, independent of the viewer's time zone.
const Tracker = (() => {
  const fields = [
    "tracking",
    "part",
    "status",
    "location",
    "event",
    "eta",
    "updated",
    "service",
    "shipDate",
    "actualDelivery",
  ];
  function day(s) {
    if (!s) return null;
    const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ,]|$)/.exec(s);
    const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ ,]|$)/.exec(s);
    if (!iso && !us) return null;
    const [y, m, d] = (iso ? iso.slice(1) : [us[3], us[1], us[2]]).map(Number);
    const utc = new Date(Date.UTC(y, m - 1, d));
    return utc.getUTCFullYear() === y &&
      utc.getUTCMonth() === m - 1 &&
      utc.getUTCDate() === d
      ? utc.getTime() / 86400000
      : null;
  }
  function transit(row) {
    const a = day(row.shipDate),
      b = day(row.actualDelivery);
    return a === null || b === null || b < a ? null : b - a;
  }
  function status(r) {
    const text = r.status + " " + r.event;
    if (/delay|exception|failure|undeliverable|cancel/i.test(text))
      return "Exceptions";
    if (/clearance in progress/i.test(text)) return "In clearance";
    if (/delivery updated|on the way|destination sort/i.test(text))
      return "On the way";
    if (/in transit|out for delivery|on vehicle|at fedex|picked up/i.test(text))
      return "In transit";
    return "Other";
  }
  function band(d) {
    return d === null
      ? "Missing dates"
      : d <= 7
        ? "0–7 days"
        : d <= 14
          ? "8–14 days"
          : "15+ days";
  }
  function parse(data) {
    if (!Array.isArray(data?.active) || !Array.isArray(data?.delivered))
      throw Error("Missing shipment lists");
    function normalize(r) {
      if (!r || typeof r !== "object" || Array.isArray(r))
        throw Error("Invalid shipment");
      const row = Object.fromEntries(
        fields.map((k) => [
          k,
          ["string", "number"].includes(typeof r[k]) ? String(r[k]).trim() : "",
        ]),
      );
      row.days = transit(row);
      row.category = status(row);
      row.band = band(row.days);
      return row;
    }
    return {
      active: data.active.map(normalize),
      delivered: data.delivered.map(normalize),
      ts: data.ts,
    };
  }
  function stats(rows) {
    const days = rows
      .map((r) => r.days)
      .filter(Number.isFinite)
      .sort((a, b) => a - b);
    const n = days.length;
    return {
      n,
      median: n
        ? (days[Math.floor((n - 1) / 2)] + days[Math.floor(n / 2)]) / 2
        : null,
      average: n
        ? Math.round((days.reduce((a, b) => a + b, 0) * 10) / n) / 10
        : null,
      within: n
        ? Math.round((100 * days.filter((d) => d <= 14).length) / n)
        : null,
    };
  }
  function select(rows, query, filter, sort) {
    const q = query.trim().toLowerCase();
    const chosen = rows.filter(
      (r) =>
        (filter === "All" || r.category === filter || r.band === filter) &&
        fields.some((k) => r[k].toLowerCase().includes(q)),
    );
    const value = (r) =>
      sort === "Longest transit"
        ? r.days
        : day(
            sort === "Latest delivery"
              ? r.actualDelivery
              : sort === "Earliest ETA"
                ? r.eta
                : r.updated,
          );
    if (sort === "Part / reference")
      return chosen.sort((a, b) =>
        a.part.localeCompare(b.part, undefined, { numeric: true }),
      );
    if (sort === "Source order") return chosen;
    return chosen.sort((a, b) => {
      const x = value(a),
        y = value(b);
      if (x === null || y === null)
        return Number(x === null) - Number(y === null);
      return sort === "Earliest ETA" ? x - y : y - x;
    });
  }
  return { parse, day, transit, band, stats, select, status };
})();
if (typeof module !== "undefined") module.exports = Tracker;
