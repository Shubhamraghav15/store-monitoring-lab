// Pretend customers. Docker Compose starts this too.
const base = process.env.STORE_URL ?? "http://127.0.0.1:4000";
const visit = (path) => fetch(base + path).then((r) => r.text()).catch(() => {});

async function customer() {
  await visit("/product");
  if (Math.random() < 0.5) await visit("/cart");
  if (Math.random() < 0.3) await visit("/checkout");
}
setInterval(customer, 200);                          // about 5 customers a second
console.log("Sending customers to the store. Press Ctrl+C to stop.");
