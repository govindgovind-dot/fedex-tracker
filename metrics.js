// Input dates are calendar dates as reported by the source, independent of the viewer's time zone.
const Tracker = (() => {
  const fields = [
    "tracking",
    "carrier",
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
  const destinations = new Map([
    ["FedEx", "https://www.fedex.com/fedextrack/?trknbr="],
    ["UPS", "https://www.ups.com/track?loc=en_US&tracknum="],
    ["USPS", "https://tools.usps.com/go/TrackConfirmAction?tLabels="],
    ["DHL", "https://www.dhl.com/us-en/home/tracking.html?tracking-id="],
  ]);
  function normalizeCarrier(value, service) {
    // The original sheet was FedEx only. Never infer another carrier from the digits alone.
    const label = (value || "").trim();
    const source = label || service || "";
    for (const name of destinations.keys()) {
      if (new RegExp("^" + name + "(?:$|[ _-])", "i").test(source)) return name;
    }
    if (/^federal express/i.test(source)) return "FedEx";
    if (/^united states postal service/i.test(source)) return "USPS";
    if (/^united parcel service/i.test(source)) return "UPS";
    return label || "FedEx";
  }
  function trackingURL(carrier, number) {
    const prefix = destinations.get(carrier),
      id = String(number || "").replace(/ /g, "");
    return prefix &&
      /^[A-Za-z0-9-]{6,40}$/.test(id) &&
      /\d/.test(id) &&
      !/^DEMO-/i.test(id)
      ? prefix + encodeURIComponent(id)
      : null;
  }
  function scope(data, carrier) {
    const keep = (r) => !carrier || r.carrier === carrier;
    return {
      active: data.active.filter(keep),
      delivered: data.delivered.filter(keep),
      ts: data.ts,
    };
  }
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
      row.carrier = normalizeCarrier(
        row.carrier || String(r.Carrier || r.courier || r.provider || ""),
        row.service,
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
  return {
    scope,
    trackingURL,
    normalizeCarrier,
    parse,
    day,
    transit,
    band,
    stats,
    select,
    status,
  };
})();
if (typeof module !== "undefined") module.exports = Tracker;
