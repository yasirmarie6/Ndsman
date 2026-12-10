// Confirms a payment with Flutterwave using the secret key. Never trust the browser redirect alone.
const json = (statusCode, body) => ({
  statusCode,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

exports.handler = async (event) => {
  if (!process.env.FLW_SECRET_KEY) return json(500, { error: "Payment is not configured" });
  const tx_ref = String((event.queryStringParameters || {}).tx_ref || "");
  if (!/^NDS-\d+-\d+$/.test(tx_ref)) return json(400, { error: "Bad reference" });

  try {
    const r = await fetch(
      "https://api.flutterwave.com/v3/transactions/verify_by_reference?tx_ref=" + encodeURIComponent(tx_ref),
      { headers: { Authorization: "Bearer " + process.env.FLW_SECRET_KEY } }
    );
    const d = await r.json();
    const t = d && d.data;
    const verified = d.status === "success" && !!t && t.status === "successful" && t.tx_ref === tx_ref;
    return json(200, {
      verified,
      tx_ref,
      status: t ? t.status : "not_found",
      amount: t ? t.amount : null,
      currency: t ? t.currency : null,
    });
  } catch {
    return json(502, { error: "Could not verify right now" });
  }
};
