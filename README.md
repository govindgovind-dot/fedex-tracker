# SSW Logistics Tracker

A responsive shipment dashboard for reviewing exceptions, delivery speed and service performance. It reads the existing Google Apps Script feed. It makes no direct calls to a FedEx API. Tracking numbers open FedEx only when selected.

## Preview without live data

Open `index.html?demo=1` from a local web server. The demo uses fictional rows and skips the external feed. No dependencies or build step are required.

```sh
python3 -m http.server 8080 --bind 127.0.0.1
# http://127.0.0.1:8080/?demo=1
node --test tracker.test.cjs
```

- Choose **Review exceptions** to investigate delays, cancellations or delivery failures. An exception takes precedence over movement events.
- Select a speed range to inspect deliveries. Search by tracking number, reference, location or event. Sort by ETA, update date, delivery date, duration or reference. Reset returns to source order.
- Expand **Service performance and transit details** for status counts, service volumes, time distribution and ranked deliveries.
- Refresh retains the last successful view on a feed error. An explicit warning remains until refresh succeeds.

## Calculation rules

| Measure        | Definition                                                                                                                                     |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Transit        | Calendar days from ship date through actual delivery, with same-day transit counted as zero.                                                   |
| Within 14 days | Share of deliveries with a valid transit interval of at most 14 days. This does not measure compliance with a promised date.                   |
| Missing dates  | Missing, invalid or reversed date pairs are excluded from speed metrics and visible in Delivered. An update is never substituted for delivery. |
| Volume         | Most recent 12 months with recorded delivery dates, using the date at the source.                                                              |

## Integration and release

The feed must return `active` and `delivered` arrays and may include a source timestamp `ts`. Row keys are `tracking`, `part`, `status`, `event`, `location`, `eta`, `updated`, `service`, `shipDate` and `actualDelivery`. Use ISO calendar dates or MM/DD/YYYY. Store tracking numbers as strings to preserve leading zeros.

The existing Apps Script address in index.html is visible to visitors. The sandbox isolates callback execution. It cannot make a public feed private. Before deployment, verify source permissions, replace JSONP with authenticated JSON for confidential data, and compare the counts to the authorized sheet. Keep credentials, customer data and real sample exports out of Git.

Publish index.html, styles.css, metrics.js and dashboard.js together after review. A change to the Pages production branch can update the live site.

## Carriers

FedEx is selected by default. Switch to All carriers to see every supplied row. Provide a carrier column on both shipment lists. Carrier, courier and provider are also recognized. The original FedEx-only sheet still works. If the field is absent, recognized service prefixes take precedence, then FedEx is assumed. Preserve tracking numbers as strings.

FedEx, UPS, USPS and DHL have direct tracking links. Other named carriers appear as text and can be filtered. Track a package opens the selected carrier website on request. This does not add shipments to the sheet. Refreshing another carrier's statuses requires the existing feed to supply those rows. No carrier credentials belong in this repository.
