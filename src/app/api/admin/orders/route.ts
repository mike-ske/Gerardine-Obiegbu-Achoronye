import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Resend } from "resend";
import { supabaseAdmin } from "@/lib/supabase-admin";

export const runtime = "nodejs";

async function getAdmin(request: NextRequest) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !user) return null;
  const { data: admin } = await supabaseAdmin.from("admin_users").select("role").eq("user_id", user.id).maybeSingle();
  return admin ? user : null;
}

export async function GET(request: NextRequest) {
  if (!await getAdmin(request)) return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  const { data, error } = await supabaseAdmin.from("orders")
    .select("*,customers(email,full_name),order_items(*)")
    .order("created_at", { ascending: false }).limit(100);
  if (error) return NextResponse.json({ error: "Could not load orders." }, { status: 500 });
  return NextResponse.json({ orders: data || [] });
}

const updateSchema = z.object({
  orderId: z.string().uuid(),
  shippingStatus: z.enum(["unfulfilled", "processing", "shipped", "delivered", "returned"]).optional(),
  trackingNumber: z.string().max(120).optional(),
  trackingUrl: z.union([
    z.string().url().refine((value) => ["http:", "https:"].includes(new URL(value).protocol)),
    z.literal(""),
  ]).optional(),
  carrier: z.string().max(100).optional(),
});

export async function PATCH(request: NextRequest) {
  if (!await getAdmin(request)) return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  const parsed = updateSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid shipment update." }, { status: 400 });
  const values = parsed.data;
  const { data: before, error: readError } = await supabaseAdmin.from("orders")
    .select("id,order_number,customer_id,shipping_status,tracking_number,tracking_url,customers(auth_user_id,email,full_name)")
    .eq("id", values.orderId).maybeSingle();
  if (readError || !before) return NextResponse.json({ error: "Order not found." }, { status: 404 });

  const updates: Record<string, string | null> = {};
  if (values.shippingStatus) updates.shipping_status = values.shippingStatus;
  if (values.trackingNumber !== undefined) updates.tracking_number = values.trackingNumber || null;
  if (values.trackingUrl !== undefined) updates.tracking_url = values.trackingUrl || null;
  const { data: order, error: updateError } = await supabaseAdmin.from("orders")
    .update(updates).eq("id", values.orderId)
    .select("id,order_number,customer_id,shipping_status,tracking_number,tracking_url,customers(auth_user_id,email,full_name)")
    .single();
  if (updateError || !order) return NextResponse.json({ error: "Could not update shipment." }, { status: 500 });

  const shippedAt = values.shippingStatus === "shipped" && before.shipping_status !== "shipped" ? new Date().toISOString() : undefined;
  const deliveredAt = values.shippingStatus === "delivered" && before.shipping_status !== "delivered" ? new Date().toISOString() : undefined;
  const { data: shipment, error: shipmentError } = await supabaseAdmin.from("shipments").upsert({
    order_id: values.orderId,
    status: order.shipping_status,
    tracking_number: order.tracking_number,
    tracking_url: order.tracking_url,
    carrier: values.carrier || null,
    ...(shippedAt ? { shipped_at: shippedAt } : {}),
    ...(deliveredAt ? { delivered_at: deliveredAt } : {}),
  }, { onConflict: "order_id" }).select("id,order_id,status,tracking_number,tracking_url,carrier,shipped_at,delivered_at").single();
  if (shipmentError) return NextResponse.json({ error: "Order updated, but shipment details could not be saved." }, { status: 500 });

  const changed = before.shipping_status !== order.shipping_status || before.tracking_number !== order.tracking_number || before.tracking_url !== order.tracking_url;
  let emailSent = false;
  let customer = Array.isArray(order.customers) ? order.customers[0] : order.customers;
  if (changed && customer?.auth_user_id) {
    const { error: notificationError } = await supabaseAdmin.from("customer_records").insert({
      user_id: customer.auth_user_id,
      module: "notifications",
      title: `Order ${order.order_number} delivery update`,
      data: { orderId: order.id, shippingStatus: order.shipping_status, trackingNumber: order.tracking_number, trackingUrl: order.tracking_url },
    });
    if (notificationError) return NextResponse.json({ error: "Shipment saved, but the customer notification could not be recorded." }, { status: 500 });
  }
  if (changed && customer?.email && customer.auth_user_id && process.env.RESEND_API_KEY && process.env.ORDER_FROM_EMAIL) {
    const { data: preferences } = await supabaseAdmin.from("customer_records").select("data").eq("user_id", customer.auth_user_id).eq("module", "notifications").eq("title", "Notification preferences").maybeSingle();
    const wantsEmail = preferences?.data?.emailOrderUpdates !== false;
    if (wantsEmail) try {
      const resend = new Resend(process.env.RESEND_API_KEY);
      const link = order.tracking_url ? `<p><a href="${escapeHtml(order.tracking_url)}">Track your delivery</a></p>` : "";
      const result = await resend.emails.send({
        from: process.env.ORDER_FROM_EMAIL,
        to: customer.email,
        subject: `Delivery update for order ${order.order_number}`,
        html: `<p>Hello ${escapeHtml(customer.full_name || "Reader")},</p><p>Your order ${escapeHtml(order.order_number)} is now ${escapeHtml(order.shipping_status)}.</p>${order.tracking_number ? `<p>Tracking number: ${escapeHtml(order.tracking_number)}</p>` : ""}${link}`,
      });
      emailSent = !result.error;
    } catch {
      emailSent = false;
    }
  }
  return NextResponse.json({ shipment, notificationRecorded: changed && Boolean(customer?.auth_user_id), emailSent });
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character] || character));
}
