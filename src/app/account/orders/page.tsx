"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api-client";
import { bookstoreAuth } from "@/lib/auth-client";
import { formatPrice } from "@/lib/products";
import Icon from "@/components/icon";

type Order = {
  id: string;
  order_number: string;
  created_at: string;
  status: string;
  currency: string;
  total_amount: number | string;
  shipping_status: string;
  tracking_url?: string | null;
  order_items?: { product_title: string; product_format: string; quantity: number }[];
};

export default function Orders() {
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadOrders() {
      try {
        const { data: { session } } = await bookstoreAuth.auth.getSession();
        if (!active) return;
        if (!session) {
          router.replace("/account?next=/account/orders");
          return;
        }

        const response = await apiFetch("/api/account/orders", { headers: { Authorization: `Bearer ${session.access_token}` } });
        const data = await response.json();
        if (!active) return;
        if (response.status === 401) {
          router.replace("/account?next=/account/orders");
          return;
        }
        if (!response.ok) throw new Error(data.error || "Could not load orders.");
        setOrders(data.orders || []);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load orders.");
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadOrders();
    return () => { active = false; };
  }, [router]);

  return <section className="section-pad"><div className="container"><span className="eyebrow">ORDER HISTORY</span><h1 className="page-title">My orders</h1>{loading ? <p>Checking your sign-in…</p> : error ? <div className="empty-state"><Icon name="package"/><p>{error}</p><Link href="/account" className="button button-dark">Go to account</Link></div> : orders.length === 0 ? <div className="empty-state"><p>You have no orders yet.</p><Link href="/books" className="button button-dark">Browse editions</Link></div> : <div className="orders-list">{orders.map((order) => <article className="order-card" key={order.id}><div className="order-card-head"><div><span className="eyebrow">{order.order_number}</span><h2>{new Date(order.created_at).toLocaleDateString()}</h2></div><strong className={`status-pill status-${order.status}`}>{order.status}</strong></div><div className="order-card-lines">{(order.order_items || []).map((item) => <p key={`${item.product_title}-${item.product_format}`}>{item.product_title} · {item.product_format} × {item.quantity}</p>)}</div><div className="order-card-foot"><strong>{formatPrice(order.total_amount, order.currency)}</strong><span>{order.shipping_status === "not_required" ? "Digital order" : `Shipping: ${order.shipping_status}`}</span>{order.tracking_url && <a href={order.tracking_url} target="_blank" rel="noreferrer">Track shipment</a>}</div></article>)}</div>}</div></section>;
}
