"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Icon from "@/components/icon";
import { useCart } from "@/components/cart-context";
import { apiFetch } from "@/lib/api-client";

export default function PaystackReturnPage() {
  const { clear } = useCart();
  const [message, setMessage] = useState("Checking your payment securely…");
  const [paid, setPaid] = useState(false);

  useEffect(() => {
    const reference = new URLSearchParams(window.location.search).get("reference");
    if (!reference) {
      setMessage("We could not find a payment reference. Please contact support.");
      return;
    }
    apiFetch("/api/payments/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference }),
    }).then(async (response) => ({ ok: response.ok, data: await response.json() }))
      .then(({ ok, data }) => {
        const success = ok && data.status === "paid";
        setPaid(success);
        if (success) clear();
        setMessage(success
          ? "Payment confirmed. Your order is complete. Digital purchases will appear in your library after verification."
          : data.message || data.error || "Payment is not confirmed yet. Please contact support before trying again.");
      })
      .catch(() => setMessage("We could not verify your payment. Please contact support before trying again."));
  }, [clear]);

  return <section className="section-pad"><div className="container narrow-panel payment-result"><Icon name={paid ? "check" : "shield"} size={38}/><span className="eyebrow">PAYMENT STATUS</span><h1>{paid ? "Thank you for your order" : "Confirming your order"}</h1><p className="lead">{message}</p><div className="payment-result-links"><Link className="button button-gold" href="/account/orders">View my orders</Link><Link className="button button-dark" href="/books">Continue shopping</Link></div></div></section>;
}
