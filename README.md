# Store Monitoring Lab

A small pretend store, watched with Prometheus and Grafana. You can break checkout on purpose and practise finding the problem.

The store, the setup files and the automatic check were written with an AI coding tool. The dashboard and the alert were built by hand, and the tests were run by hand.

![The Store health dashboard during a failed checkout test](screenshots/failed-checkout.png)

See the [test results](test-results.md). The finished dashboard is in [dashboard.json](dashboard.json).

## 1. Start it

On GitHub, choose **Code**, then **Codespaces**, then **Create codespace**. When the terminal appears, run:

```bash
docker compose up -d
```

The first start takes a few minutes. Check that four services are running:

```bash
docker compose ps
```

## 2. Open Grafana

Open the **Ports** tab next to the terminal and open port **3000**. Keep its visibility set to **Private**.

The first login is `admin` / `admin`. Grafana then asks you to choose a new password.

## 3. Connect Prometheus

In Grafana, add a new data source and choose Prometheus. Enter `http://prometheus:9090`, then choose **Save & test**.

## 4. Build the dashboard

Make one panel for each query:

| Panel | Query | Unit |
|---|---|---|
| Requests per second | `sum by (route) (rate(http_requests_total[1m]))` | requests/sec |
| Error rate | `sum(rate(http_requests_total{status=~"5.."}[1m])) / sum(rate(http_requests_total[1m]))` | percent (0.0-1.0) |
| Checkout p95 time | `histogram_quantile(0.95, sum by (le) (rate(http_request_duration_seconds_bucket{route="/checkout"}[1m])))` | seconds |
| Orders per minute | `sum(rate(orders_total{result="success"}[1m])) * 60` | none |

## 5. Add an alert

Alert when checkout errors stay above 5% for one minute:

```promql
sum(rate(http_requests_total{route="/checkout",status=~"5.."}[1m])) / sum(rate(http_requests_total{route="/checkout"}[1m]))
```

Condition: above `0.05`. Pending period: `1m`.

You can see the alert change state inside Grafana. No email is set up.

## 6. Break it and find it

Run one line at a time, wait three minutes and watch the dashboard:

```bash
curl "localhost:4000/fault?mode=slow"
```

```bash
curl "localhost:4000/fault?mode=errors"
```

```bash
curl "localhost:4000/fault?mode=off"
```

For each one, write down which graph changed first, how long the alert took, what customers would notice and when things returned to normal.

## 7. Save your work

Deleting the codespace deletes the dashboard. Export the dashboard as JSON from Grafana and save it over `dashboard.json`. Add your screenshots, and write `incident-notes.md` with these headings: What happened, Effect on customers, Timeline, Cause, What went well, What to improve.

## 8. Stop it

```bash
docker compose down
```

Then stop the codespace at https://github.com/codespaces so that it does not use up your free hours.
