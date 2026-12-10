// Creates a Flutterwave hosted payment link. Needs env var FLW_SECRET_KEY (set in Netlify, never in the page).
const json = (statusCode, body) => ({
  statusCode,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return json(405, { error: "Method not allowed" });
  if (!process.env.FLW_SECRET_KEY) return json(500, { error: "Payment is not configured" });

  let b;
  try { b = JSON.parse(event.body || "{}"); } catch { return json(400, { error: "Bad request" }); }

  const name = String(b.name || "").trim().slice(0, 100);
  const email = String(b.email || "").trim().slice(0, 150);
  const phone = String(b.phone || "").trim().slice(0, 30);
  const desc = String(b.description || "Payment to NDSMAN & SONS").trim().slice(0, 150);
  const amount = Number(b.amount);
  const currency = ["USD", "NGN"].includes(b.currency) ? b.currency : null;

  if (!name || !/^\S+@\S+\.\S+$/.test(email) || !currency || !isFinite(amount) || amount <= 0 || amount > 100000000) {
    return json(400, { error: "Check your name, email, amount and currency" });
  }

  const site = (process.env.URL || event.headers.origin || "").replace(/\/$/, "");
  if (!site) return json(500, { error: "Site URL unknown" });

  const tx_ref = "NDS-" + Date.now() + "-" + Math.floor(Math.random() * 1e6);

  try {
    const r = await fetch("https://api.flutterwave.com/v3/payments", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + process.env.FLW_SECRET_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        tx_ref,
        amount,
        currency,
        redirect_url: site + "/",
        customer: { email, name, phonenumber: phone || undefined },
        customizations: { title: "NDSMAN & SONS", description: desc },
      }),
    });
    const d = await r.json();
    if (d.status === "success" && d.data && d.data.link) return json(200, { link: d.data.link, tx_ref });
    return json(502, { error: "Could not start payment. Try again or message us on WhatsApp." });
  } catch {
    return json(502, { error: "Could not reach the payment provider" });
  }
};
