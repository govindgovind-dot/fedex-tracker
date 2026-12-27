const { test } = require("node:test");
const assert = require("node:assert/strict");
const t = require("./metrics.js");
const rows = t.parse({
  active: [
    {
      tracking: 123,
      part: "Pump",
      status: "In transit",
      event: "Clearance delay",
    },
    { status: "On the way" },
    { status: "cancelled" },
  ],
  delivered: [
    {
      shipDate: "2026-01-01",
      actualDelivery: "2026-01-02",
      updated: "2026-01-07",
    },
    { shipDate: "2026-01-01", actualDelivery: "2026-01-05" },
    { updated: "2026-01-07" },
  ],
});
test("calendar days and leap dates", () => {
  assert.equal(
    t.transit({ shipDate: "2024-02-28", actualDelivery: "03/01/2024" }),
    2,
  );
  assert.equal(t.day("2025-02-29"), null);
  assert.equal(
    t.transit({ shipDate: "2026-04-01", actualDelivery: "2026-04-01T23:30Z" }),
    0,
  );
});
test("exclude missing and reversed dates", () => {
  assert.equal(
    t.transit({ shipDate: "2026-01-01", updated: "2026-01-03" }),
    null,
  );
  assert.equal(
    t.transit({ shipDate: "2026-01-03", actualDelivery: "2026-01-01" }),
    null,
  );
});
test("correct median, coverage and empty metrics", () => {
  assert.deepEqual(t.stats(rows.delivered), {
    n: 2,
    median: 2.5,
    average: 2.5,
    within: 100,
  });
  assert.equal(t.stats([]).median, null);
});
test("boundaries", () =>
  assert.deepEqual([0, 7, 8, 14, 15, null].map(t.band), [
    "0–7 days",
    "0–7 days",
    "8–14 days",
    "8–14 days",
    "15+ days",
    "Missing dates",
  ]));
test("exception precedence and search", () => {
  assert.equal(
    t.select(rows.active, "", "Exceptions", "Source order").length,
    2,
  );
  assert.equal(
    t.select(rows.active, "pUMp", "Exceptions", "Source order")[0].tracking,
    "123",
  );
  assert.equal(
    t.select(rows.active, "123", "In transit", "Source order").length,
    0,
  );
});
test("sort valid days first without changing input", () => {
  assert.deepEqual(
    t.select(rows.delivered, "", "All", "Longest transit").map((x) => x.days),
    [4, 1, null],
  );
  assert.equal(rows.delivered[0].days, 1);
});
test("malformed feeds", () => {
  assert.throws(() => t.parse({}));
  assert.throws(() => t.parse({ active: [null], delivered: [] }));
});
test("FedEx default, explicit carrier and service mapping", () => {
  const feed = t.parse({
    active: [
      { tracking: "12345678" },
      { service: "UPS Ground" },
      { Carrier: "usps" },
      { carrier: "DHL Express" },
      { carrier: "Local" },
    ],
    delivered: [{ carrier: "UPS" }],
  });
  assert.deepEqual(
    feed.active.map((r) => r.carrier),
    ["FedEx", "UPS", "USPS", "DHL", "Local"],
  );
  assert.equal(t.scope(feed, "FedEx").active.length, 1);
  assert.equal(t.scope(feed, "UPS").delivered.length, 1);
  assert.equal(t.scope(feed, "").active.length, 5);
});
test("Tracking numbers use the chosen carrier only", () => {
  for (const [name, host] of [
    ["FedEx", "www.fedex.com"],
    ["UPS", "www.ups.com"],
    ["USPS", "tools.usps.com"],
    ["DHL", "www.dhl.com"],
  ]) {
    const url = new URL(t.trackingURL(name, "0012 3456"));
    assert.equal(url.hostname, host);
    assert.ok(url.href.endsWith("00123456"));
  }
  assert.equal(t.trackingURL("Unknown", "12345678"), null);
  assert.equal(t.trackingURL("UPS", "DEMO-003"), null);
  assert.equal(t.trackingURL("UPS", "123&456"), null);
});
