<!doctype html>
<html lang="en"><body style="font-family:Arial,sans-serif;color:#242424;line-height:1.6">
<h1 style="color:#b97835">Gerardine Bookstore</h1>
<p>Hello {{ $order->customer?->full_name ?? 'Reader' }},</p>
<p>{{ $messageLine }}</p>
<p><strong>Order:</strong> {{ $order->order_number }}<br><strong>Status:</strong> {{ ucfirst($order->shipping_status ?? $order->status) }}</p>
@if($order->tracking_url)<p><a href="{{ $order->tracking_url }}">Track your delivery</a></p>@endif
<p>Thank you for choosing Gerardine Bookstore.</p>
</body></html>
