import "server-only";

const apiBase = "https://api.flutterwave.com/v3";

function secret() {
  const value = process.env.FLW_SECRET_KEY;
  if (!value) throw new Error("FLW_SECRET_KEY is not configured");
  return value;
}

export async function createFlutterwaveCheckout(input: {
  tx_ref: string; amount: number; currency: string; email: string; name: string; redirect_url: string;
}) {
  const response = await fetch(`${apiBase}/payments`, {
    method: "POST",
    headers: { Authorization: `Bearer ${secret()}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      tx_ref: input.tx_ref, amount: input.amount, currency: input.currency,
      redirect_url: input.redirect_url, customer: { email: input.email, name: input.name },
      customizations: { title: "Gerardine Bookstore", description: "The Pilgrim’s Journey" }
    }),
    cache: "no-store"
  });
  const json = await response.json();
  if (!response.ok || json.status !== "success" || !json.data?.link) {
    throw new Error("Flutterwave could not create checkout session");
  }
  return json.data.link as string;
}

export async function verifyFlutterwaveTransaction(transactionId: string) {
  const response = await fetch(`${apiBase}/transactions/${encodeURIComponent(transactionId)}/verify`, {
    headers: { Authorization: `Bearer ${secret()}` }, cache: "no-store"
  });
  const json = await response.json();
  if (!response.ok || json.status !== "success" || !json.data) {
    throw new Error("Flutterwave transaction verification failed");
  }
  return json.data as {
    id: number; tx_ref: string; status: string; amount: number; currency: string;
    charged_amount?: number; customer?: { email?: string; name?: string };
  };
}
