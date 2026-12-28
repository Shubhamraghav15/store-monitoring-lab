// A tiny pretend store that reports its own numbers for Prometheus.
// Docker Compose starts it. To run it alone: node shop.mjs
import http from "node:http";

const PORT = 4000;
const HOST = process.env.HOST ?? "127.0.0.1";
const BUCKETS = [0.05, 0.1, 0.25, 0.5, 1, 2.5, 5];   // seconds
const ROUTES = ["/product", "/cart", "/checkout"];

let fault = "off";                                   // off, slow or errors
const requests = new Map();                          // counter: route + status
const times = new Map();                             // histogram: route
const orders = { success: 0, failed: 0 };            // counter: result

// Start every line at zero, so graphs work before the first error.
for (const route of ROUTES) {
  requests.set(`${route} 200`, 0);
  requests.set(`${route} 502`, 0);
  times.set(route, { buckets: BUCKETS.map(() => 0), sum: 0, count: 0 });
}

function record(route, status, seconds) {
  const key = `${route} ${status}`;
  requests.set(key, (requests.get(key) ?? 0) + 1);
  const t = times.get(route);
  BUCKETS.forEach((limit, i) => { if (seconds <= limit) t.buckets[i]++; });
  t.sum += seconds;
  t.count++;
}

function metrics() {
  const out = ["# HELP http_requests_total Requests handled.", "# TYPE http_requests_total counter"];
  for (const [key, n] of requests) {
    const [route, status] = key.split(" ");
    out.push(`http_requests_total{route="${route}",status="${status}"} ${n}`);
  }
  out.push("# HELP http_request_duration_seconds Time taken.", "# TYPE http_request_duration_seconds histogram");
  for (const [route, t] of times) {
    BUCKETS.forEach((limit, i) =>
      out.push(`http_request_duration_seconds_bucket{route="${route}",le="${limit}"} ${t.buckets[i]}`));
    out.push(`http_request_duration_seconds_bucket{route="${route}",le="+Inf"} ${t.count}`);
    out.push(`http_request_duration_seconds_sum{route="${route}"} ${t.sum}`);
    out.push(`http_request_duration_seconds_count{route="${route}"} ${t.count}`);
  }
  out.push("# HELP orders_total Orders by result.", "# TYPE orders_total counter");
  for (const [result, n] of Object.entries(orders)) out.push(`orders_total{result="${result}"} ${n}`);
  return out.join("\n") + "\n";
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/metrics") {
    res.writeHead(200, { "content-type": "text/plain; version=0.0.4" });
    return res.end(metrics());
  }
  if (url.pathname === "/fault") {                   // break it on purpose
    const mode = url.searchParams.get("mode");
    if (!["off", "slow", "errors"].includes(mode)) {
      res.writeHead(400);
      return res.end("Use mode=off, slow or errors\n");
    }
    fault = mode;
    console.log("Fault is now:", fault);
    return res.end(`Fault is now: ${fault}\n`);
  }
  if (!ROUTES.includes(url.pathname)) {
    res.writeHead(404);
    return res.end("Not found\n");
  }

  const start = performance.now();
  const checkout = url.pathname === "/checkout";
  await wait(20 + Math.random() * 60);
  if (checkout) await wait(fault === "slow" ? 1500 : 50);
  const status = checkout && fault === "errors" && Math.random() < 0.4 ? 502 : 200;
  if (checkout) orders[status === 200 ? "success" : "failed"]++;
  record(url.pathname, status, (performance.now() - start) / 1000);
  res.writeHead(status);
  res.end(status === 200 ? "ok\n" : "payment service failed\n");
});

server.listen(PORT, HOST, () => console.log(`Store running on http://localhost:${PORT}`));
