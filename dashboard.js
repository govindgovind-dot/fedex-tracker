"use strict";
const byId = (id) => document.getElementById(id);
const demo = new URLSearchParams(location.search).get("demo") === "1";
const sample = {
  active: [
    "Clearance delay",
    "In transit",
    "On the way",
    "Clearance in progress",
    "Delivery exception",
    "Picked up",
  ].map((status, i) => ({
    tracking: "DEMO-" + (101 + i),
    carrier: ["FedEx", "UPS", "USPS", "FedEx", "FedEx", "DHL"][i],
    status,
    part: [
      "Shaft kit",
      "Couplings",
      "Motor parts",
      "Adapters",
      "Test fixtures",
      "Drive cables",
    ][i],
    location: ["Memphis", "Tampa", "Miami", "Orlando", "Chicago", "Tampa"][i],
    event: [
      "Awaiting documents",
      "Departed facility",
      "At destination",
      "Customs review",
      "Address check",
      "Collected",
    ][i],
    eta: "2026-12-29",
    updated: "2026-12-27",
  })),
  delivered: Array.from({ length: 95 }, (_, i) => {
    const start = Date.UTC(2026, 2 + Math.floor(9 * Math.sqrt(i / 95)), 1);
    return {
      tracking: "DEMO-" + (200 + i),
      carrier: ["FedEx", "FedEx", "FedEx", "UPS", "DHL", "USPS"][i % 6],
      part: "Sample " + (i + 1),
      shipDate: new Date(start).toISOString().slice(0, 10),
      actualDelivery: new Date(
        start + 86400000 * (i % 5 ? (i % 9) + 1 : (i % 20) + 1),
      )
        .toISOString()
        .slice(0, 10),
      service: i % 2 ? "Ground" : "Express",
    };
  }),
};
let feed,
  data,
  view = "overview",
  filter = "All",
  page = 0;
const size = 25;
function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = String(text);
  if (cls) node.className = cls;
  return node;
}
function button(label, fn) {
  const b = el("button", label);
  b.onclick = fn;
  return b;
}
function table(rows, delivered = false) {
  if (!rows.length) return el("p", "No matching shipments.", "empty");
  const wrap = el("div", null, "scroll"),
    grid = el("table"),
    head = grid.createTHead().insertRow(),
    body = grid.createTBody();
  const columns = delivered
    ? [
        "Tracking #",
        "Carrier",
        "Part / ref",
        "Shipped",
        "Delivered",
        "Transit",
        "Location",
        "Service",
        "Last event",
      ]
    : [
        "Tracking #",
        "Carrier",
        "Part / ref",
        "Status",
        "Location",
        "Last event",
        "Est. delivery",
        "Updated",
      ];
  for (const label of columns) {
    const cell = el("th", label);
    cell.scope = "col";
    head.append(cell);
  }
  for (const r of rows) {
    const row = body.insertRow(),
      first = row.insertCell();
    const url = Tracker.trackingURL(r.carrier, r.tracking);
    if (url) {
      const a = el("a", r.tracking);
      a.href = url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      first.append(a);
    } else first.textContent = r.tracking || "—";
    const cell = (v) => (row.insertCell().textContent = v || "—");
    cell(r.carrier);
    cell(r.part);
    if (delivered) {
      cell(r.shipDate);
      cell(r.actualDelivery);
      row
        .insertCell()
        .append(
          el(
            "span",
            r.days === null ? "—" : r.days + (r.days === 1 ? " day" : " days"),
            "badge " +
              (r.days === null
                ? ""
                : r.days > 14
                  ? "warn"
                  : r.days <= 7
                    ? "good"
                    : ""),
          ),
        );
      cell(r.location);
      cell(r.service);
      cell(r.event);
    } else {
      row
        .insertCell()
        .append(
          el(
            "span",
            r.status || r.event || "—",
            "badge " + (r.category === "Exceptions" ? "warn" : ""),
          ),
        );
      cell(r.location);
      cell(r.event);
      cell(r.eta);
      cell(r.updated);
    }
  }
  wrap.append(grid);
  return wrap;
}
function countBy(rows, key) {
  const counts = new Map();
  for (const r of rows) {
    const label = key(r);
    counts.set(label, (counts.get(label) || 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1]);
}
function bars(title, rows, unit = "") {
  const panel = el("article");
  panel.append(el("h2", title));
  const max = Math.max(1, ...rows.map((r) => r[1]));
  for (const [label, n] of rows) {
    const line = el("div", null, "line"),
      bar = el("i");
    bar.style.width = (100 * n) / max + "%";
    line.append(el("span", label), bar, el("b", n + unit));
    panel.append(line);
  }
  if (!rows.length) panel.append(el("p", "No dated records.", "empty"));
  return panel;
}
function summary() {
  const { active, delivered } = data,
    exceptions = active.filter((r) => r.category === "Exceptions");
  const { average, n, median, within } = Tracker.stats(delivered);
  const cards = [
    [
      "Active shipments",
      active.length,
      "View current shipments",
      "active",
      "All",
      "#1061ec",
      "#e0edff",
      "M2 6h13v12H2z M15 10h4l3 4v4h-7 M6 18v2 M19 18v2",
    ],
    [
      "Exceptions",
      exceptions.length,
      "Delays and delivery issues",
      "active",
      "Exceptions",
      "#cb3949",
      "#ffe7ec",
      "M12 3 2 21h20L12 3zM12 10v4m0 3v.2",
    ],
    [
      "Delivered",
      delivered.length,
      n + " with transit dates",
      "delivered",
      "All",
      "#087e63",
      "#dcf6ee",
      "M3 12l6 6L21 6",
    ],
    [
      "Avg. transit",
      n ? average + " d" : "—",
      n ? "Median · " + median + " days" : "No valid dates",
      "delivered",
      "All",
      "#654acd",
      "#ece6ff",
      "M12 3a9 9 0 1 0 .01 0M12 7v5l4 2",
    ],
  ];
  byId("stats").replaceChildren(
    ...cards.map(([label, value, sub, tab, f, color, tint, path]) => {
      const b = button("", () => navigate(tab, f));
      b.className = "stat";
      b.style.setProperty("--ink", color);
      b.style.setProperty("--tint", tint);
      const top = el("div", label, "stat-top"),
        icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      icon.setAttribute("viewBox", "0 0 24 24");
      icon.setAttribute("aria-hidden", "true");
      const p = document.createElementNS(icon.namespaceURI, "path");
      p.setAttribute("d", path);
      icon.append(p);
      top.append(icon);
      b.append(top, el("strong", value), el("small", sub));
      return b;
    }),
  );
  byId("exceptions").replaceChildren(
    exceptions.length
      ? table(exceptions.slice(0, 5))
      : el("p", "No current delivery exceptions.", "empty"),
  );
  byId("attention").textContent =
    "Review exceptions (" + exceptions.length + ") →";
  byId("attention").hidden = view !== "overview" || !exceptions.length;
  const months = countBy(
    delivered.filter((r) => Tracker.day(r.actualDelivery) !== null),
    (r) =>
      new Date(Tracker.day(r.actualDelivery) * 86400000)
        .toISOString()
        .slice(0, 7),
  )
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-12);
  const max = Math.max(1, ...months.map((r) => r[1]));
  byId("monthly").replaceChildren(
    ...months.map(([key, num]) => {
      const col = el("div", num, "month"),
        bar = el("i");
      bar.style.height = (135 * num) / max + "px";
      const label = new Date(key + "-01T00:00Z").toLocaleString("en-US", {
        month: "short",
        timeZone: "UTC",
      });
      col.append(bar, el("small", label), el("small", key.slice(0, 4)));
      return col;
    }),
  );
  if (!months.length)
    byId("monthly").append(el("p", "No delivery dates available.", "empty"));
  const ring = el("div", null, "ring"),
    center = el("div"),
    legend = el("div", null, "legend");
  center.append(el("strong", n ? within + "%" : "—"), el("small", "≤ 14 days"));
  ring.append(center);
  let offset = 0;
  const stops = ["0–7 days", "8–14 days", "15+ days"].map((label, i) => {
    const count = delivered.filter((r) => r.band === label).length,
      color = ["#1264ed", "#28b8ad", "#f6ac4f"][i],
      start = offset;
    const b = button("", () => navigate("delivered", label)),
      dot = el("i");
    dot.style.background = color;
    b.append(dot, el("span", label), el("b", count));
    legend.append(b);
    offset += n ? (count * 100) / n : 0;
    return color + " " + start + "% " + offset + "%";
  });
  ring.style.background = n
    ? "conic-gradient(" + stops.join(",") + ")"
    : "#e4edf5";
  byId("speed").replaceChildren(ring, legend);
  byId("coverage").textContent =
    n +
    " dated deliveries · " +
    (delivered.length - n) +
    " excluded for missing or invalid dates";
  const dated = delivered
    .filter((r) => r.days !== null)
    .sort((a, b) => a.days - b.days);
  const services = new Map();
  for (const r of dated) {
    const name = r.service || "Unknown";
    if (!services.has(name)) services.set(name, []);
    services.get(name).push(r.days);
  }
  const ranking = (r) => [(r.part || "Shipment") + " · " + r.tracking, r.days];
  const bins = [7, 14, 21, 30, 45, Infinity];
  byId("details").replaceChildren(
    bars(
      "Active status",
      countBy(active, (r) => r.category),
    ),
    bars(
      "Transit days",
      bins.map((v, i) => [
        ["0–7", "8–14", "15–21", "22–30", "31–45", "46+"][i],
        dated.filter((r) => r.days > (bins[i - 1] ?? -1) && r.days <= v).length,
      ]),
    ),
    bars(
      "Service volume",
      countBy(delivered, (r) => r.service || "Unknown").slice(0, 8),
    ),
    bars(
      "Average transit by service",
      [...services]
        .map(([label, days]) => [
          label,
          Math.round((days.reduce((a, b) => a + b, 0) * 10) / days.length) / 10,
        ])
        .sort((a, b) => a[1] - b[1])
        .slice(0, 8),
      " d",
    ),
    bars("Fastest deliveries", dated.slice(0, 5).map(ranking), " d"),
    bars("Slowest deliveries", dated.slice(-5).reverse().map(ranking), " d"),
  );
}
function results() {
  if (!data || view === "overview") return;
  const del = view === "delivered";
  const rows = Tracker.select(
    data[view],
    byId("search").value,
    filter,
    byId("sort").value,
  );
  const pages = Math.max(1, Math.ceil(rows.length / size));
  page = Math.min(page, pages - 1);
  byId("count").textContent =
    rows.length + " of " + data[view].length + " shipments";
  byId("results").replaceChildren(
    table(rows.slice(page * size, (page + 1) * size), del),
  );
  byId("page").textContent = page + 1 + " / " + pages;
  byId("prev").disabled = !page;
  byId("next").disabled = page + 1 >= pages;
}
function navigate(tab, f = "All") {
  if (!data) return;
  view = tab;
  filter = f;
  page = 0;
  byId("search").value = "";
  const home = tab === "overview",
    del = tab === "delivered";
  byId("heading").textContent = home
    ? "Shipment overview"
    : del
      ? "Delivered shipments"
      : "Active shipments";
  byId("overview").hidden = !home;
  byId("shipments").hidden = home;
  byId("attention").hidden =
    !home || !data.active.some((r) => r.category === "Exceptions");
  document
    .querySelectorAll("nav button")
    .forEach((b) => b.setAttribute("aria-pressed", b.dataset.tab === tab));
  if (home) return;
  const choices = del
    ? ["0–7 days", "8–14 days", "15+ days", "Missing dates"]
    : ["Exceptions", "In clearance", "On the way", "In transit", "Other"];
  byId("filters").replaceChildren(
    ...["All", ...choices].map((label) => {
      const b = button(label, () => {
        filter = label;
        page = 0;
        for (const item of byId("filters").children)
          item.setAttribute("aria-pressed", item === b);
        results();
      });
      b.setAttribute("aria-pressed", label === filter);
      return b;
    }),
  );
  byId("sort").replaceChildren(
    ...[
      "Source order",
      ...(del
        ? ["Latest delivery", "Longest transit"]
        : ["Earliest ETA", "Recently updated"]),
      "Part / reference",
    ].map((v) => el("option", v)),
  );
  results();
}
document
  .querySelectorAll("[data-tab]")
  .forEach((b) => (b.onclick = () => navigate(b.dataset.tab)));
byId("attention").onclick = () => navigate("active", "Exceptions");
byId("prev").onclick = () => {
  page--;
  results();
};
byId("next").onclick = () => {
  page++;
  results();
};
byId("clear").onclick = () => navigate(view);
byId("search").oninput = byId("sort").onchange = () => {
  page = 0;
  results();
};
// Keep the legacy Apps Script callback outside the dashboard's origin.
function readFeed() {
  if (demo) return Promise.resolve(sample);
  return new Promise((resolve, reject) => {
    const url = new URL(
      document.querySelector("meta[name=shipment-source]").content,
    );
    if (
      url.origin !== "https://script.google.com" ||
      !/^\/macros\/s\/[a-zA-Z0-9_-]+\/exec$/.test(url.pathname)
    )
      throw Error("Invalid feed");
    url.search = new URLSearchParams({
      callback: "__sswCallback",
      t: String(Date.now()),
    });
    const frame = document.createElement("iframe");
    frame.hidden = true;
    frame.setAttribute("sandbox", "allow-scripts");
    frame.referrerPolicy = "no-referrer";
    function finish() {
      clearTimeout(timer);
      window.removeEventListener("message", receive);
      frame.remove();
    }
    function receive(event) {
      if (event.source !== frame.contentWindow || event.origin !== "null")
        return;
      finish();
      resolve(event.data);
    }
    const timer = setTimeout(() => {
      finish();
      reject(Error("Timeout"));
    }, 15000);
    window.addEventListener("message", receive);
    frame.srcdoc =
      '<meta name="referrer" content="no-referrer"><script>window.__sswCallback=data=>parent.postMessage(data,"*")</script><script src="' +
      url.href +
      '"></script>';
    document.body.append(frame);
  });
}
async function refresh() {
  const btn = byId("refresh");
  if (btn.disabled) return;
  btn.disabled = true;
  byId("notice").textContent = data ? "Refreshing shipments…" : "";
  byId("loading").hidden = !!data;
  try {
    const next = Tracker.parse(await readFeed());
    const first = !data;
    feed = next;
    const select = byId("carrier"),
      selected = select.value;
    const names = [
      ...new Set([
        "FedEx",
        "UPS",
        "USPS",
        "DHL",
        ...next.active.map((r) => r.carrier),
        ...next.delivered.map((r) => r.carrier),
      ]),
    ];
    select.replaceChildren(
      ...["", ...names].map((name) => {
        const opt = el("option", name || "All carriers");
        opt.value = name;
        return opt;
      }),
    );
    select.value = names.includes(selected) ? selected : "";
    select.disabled = false;
    setCarrier();
    if (first) navigate("overview");
    else results();
    const time = new Date(data.ts);
    byId("time").textContent = demo
      ? "Demo data"
      : data.ts && Number.isFinite(+time)
        ? "Updated " + time.toLocaleString()
        : "Source time unknown";
    byId("notice").textContent = demo
      ? "Preview with fictional shipments · No connection to the live feed."
      : "";
  } catch {
    byId("notice").textContent = data
      ? "Refresh failed. Showing the last loaded shipments."
      : "Could not read the shipment feed. Check access and refresh.";
  } finally {
    btn.disabled = false;
    byId("loading").hidden = true;
  }
}
function setCarrier() {
  const carrier = byId("carrier").value;
  data = Tracker.scope(feed, carrier);
  byId("scope").textContent = (carrier || "All carriers").toUpperCase();
  if (["FedEx", "UPS", "USPS", "DHL"].includes(carrier))
    byId("lookup").value = carrier;
  summary();
}
byId("carrier").onchange = () => {
  setCarrier();
  navigate(view);
};
byId("number").oninput = () => byId("number").setCustomValidity("");
byId("quick").onsubmit = (event) => {
  event.preventDefault();
  const input = byId("number"),
    url = Tracker.trackingURL(byId("lookup").value, input.value);
  if (!url) {
    input.setCustomValidity(
      "Check the tracking number. Use 6–40 letters, digits or hyphens.",
    );
    input.reportValidity();
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
};
byId("refresh").onclick = refresh;
refresh();
