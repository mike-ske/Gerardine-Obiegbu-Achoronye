<?php

namespace App\Http\Controllers;

use App\Mail\OrderUpdateMail;
use App\Models\Book;
use App\Models\Customer;
use App\Models\Order;
use App\Models\Role;
use App\Models\Shipment;
use App\Models\StoreRecord;
use App\Models\User;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password as PasswordRule;

class AdminController extends Controller
{
    private const MODULES = ['categories', 'authors', 'publishers', 'discounts', 'notifications', 'pages', 'settings', 'shipping_methods'];

    public function session(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json(['id' => $user->id, 'email' => $user->email, 'fullName' => $user->name, 'phone' => $user->phone, 'role' => $user->roles()->value('name')]);
    }

    public function products()
    {
        $products = Book::orderBy('format')->orderBy('title')->paginate(100);

        return response()->json(['products' => $products->items(), 'meta' => ['current_page' => $products->currentPage(), 'last_page' => $products->lastPage(), 'total' => $products->total()]]);
    }

    public function createProduct(Request $request)
    {
        $v = $request->validate(['title' => 'required|string|min:2|max:180', 'slug' => 'required|alpha_dash:ascii|unique:books,slug|max:180', 'format' => 'required|in:ebook,audiobook,paperback,hardcover,program', 'price' => 'required|numeric|min:0.01|max:99999999', 'currency' => 'required|in:USD,NGN', 'inventoryQuantity' => 'required|integer|min:0|max:100000', 'description' => 'nullable|string|max:12000']);
        $book = Book::create(['title' => $v['title'], 'slug' => $v['slug'], 'format' => $v['format'], 'price' => $v['price'], 'currency' => $v['currency'], 'inventory_quantity' => $v['inventoryQuantity'], 'description' => $v['description'] ?? '', 'is_active' => true]);
        $this->invalidateCatalog();
        app(AuditLogger::class)->record($request->user(), 'book.created', 'book', $book->id);

        return response()->json(['product' => $book], 201);
    }

    public function updateProduct(Request $request)
    {
        $v = $request->validate(['productId' => 'required|uuid', 'title' => 'sometimes|required|string|min:2|max:180', 'slug' => 'sometimes|required|alpha_dash:ascii|max:180', 'format' => 'sometimes|required|in:ebook,audiobook,paperback,hardcover,program', 'price' => 'sometimes|required|numeric|min:0|max:99999999', 'currency' => 'sometimes|required|in:USD,NGN', 'inventoryQuantity' => 'sometimes|required|integer|min:0|max:100000', 'isActive' => 'sometimes|boolean', 'description' => 'sometimes|nullable|string|max:12000', 'ebookStoragePath' => 'sometimes|nullable|string|max:1024', 'audioStoragePath' => 'sometimes|nullable|string|max:1024']);
        $book = Book::findOrFail($v['productId']);
        if (isset($v['slug']) && Book::where('slug', $v['slug'])->where('id', '!=', $book->id)->exists()) {
            return response()->json(['error' => 'That product URL slug is already in use.'], 422);
        }
        $map = ['title' => 'title', 'slug' => 'slug', 'format' => 'format', 'price' => 'price', 'currency' => 'currency', 'description' => 'description', 'isActive' => 'is_active', 'inventoryQuantity' => 'inventory_quantity', 'ebookStoragePath' => 'ebook_storage_path', 'audioStoragePath' => 'audio_storage_path'];
        foreach ($map as $key => $column) {
            if (array_key_exists($key, $v)) {
                $book->{$column} = $v[$key];
            }
        }
        $book->save();
        $this->invalidateCatalog();
        app(AuditLogger::class)->record($request->user(), 'book.updated', 'book', $book->id);

        return response()->json(['product' => $book]);
    }

    public function deleteProduct(Request $request)
    {
        $v = $request->validate(['productId' => 'required|uuid']);
        $book = Book::findOrFail($v['productId']);
        if (DB::table('order_items')->where('book_id', $book->id)->exists()) {
            return response()->json(['error' => 'This product is part of an order history and cannot be deleted. Mark it unavailable instead.'], 409);
        }
        $book->delete();
        $this->invalidateCatalog();

        return response()->json(['success' => true]);
    }

    public function upload(Request $request)
    {
        if ($request->hasFile('cover')) {
            $data = $request->validate(['productId' => 'required|uuid', 'cover' => 'required|image|mimes:jpg,jpeg,png,webp|max:10240']);
            $book = Book::findOrFail($data['productId']);
            $path = $request->file('cover')->storePublicly('book-covers', 'public');
            $book->cover_image_url = Storage::disk('public')->url($path);
            $book->save();
            $this->invalidateCatalog();
            app(AuditLogger::class)->record($request->user(), 'book.cover_uploaded', 'book', $book->id);

            return response()->json(['product' => $book]);
        }

        $v = $request->validate(['productId' => 'required|uuid', 'contentType' => 'required|string|in:application/pdf,audio/mpeg,audio/mp4,audio/aac,audio/x-m4a', 'size' => 'required|integer|min:1|max:524288000']);
        $book = Book::findOrFail($v['productId']);
        $ebook = $book->format === 'ebook';
        abort_unless(($ebook && $v['contentType'] === 'application/pdf') || (! $ebook && $book->format === 'audiobook' && str_starts_with($v['contentType'], 'audio/')), 422, 'The file type does not match this digital edition.');
        try {
            $path = 'books/'.$book->id.'/'.Str::uuid().($ebook ? '.pdf' : '.'.match ($v['contentType']) {
                'audio/mpeg' => 'mp3','audio/mp4','audio/x-m4a' => 'm4a','audio/aac' => 'aac'
            });
            $signed = Storage::disk('private')->temporaryUploadUrl($path, now()->addMinutes(10), ['ContentType' => $v['contentType']]);
        } catch (\Throwable $e) {
            report($e);

            return response()->json(['error' => 'Private cloud storage is not configured.'], 503);
        }

        return response()->json(['path' => $path, 'url' => $signed['url'], 'headers' => $signed['headers'] ?? [], 'expiresIn' => 600]);
    }

    public function orders()
    {
        $orders = Order::with(['customer:id,email,full_name', 'items'])->orderByDesc('created_at')->paginate(100);

        return response()->json(['orders' => $orders->getCollection()->map(fn (Order $o) => $this->orderPayload($o)), 'meta' => ['current_page' => $orders->currentPage(), 'last_page' => $orders->lastPage(), 'total' => $orders->total()]]);
    }

    public function updateOrder(Request $request)
    {
        $v = $request->validate(['orderId' => 'required|uuid', 'shippingStatus' => 'sometimes|in:unfulfilled,processing,shipped,delivered,returned', 'trackingNumber' => 'sometimes|nullable|string|max:120', 'trackingUrl' => ['sometimes', 'nullable', 'url', 'regex:/^https?:\/\//i'], 'carrier' => 'sometimes|nullable|string|max:100']);
        $order = DB::transaction(function () use ($v) {
            $order = Order::with('customer')->lockForUpdate()->findOrFail($v['orderId']);
            foreach (['shippingStatus' => 'shipping_status', 'trackingNumber' => 'tracking_number', 'trackingUrl' => 'tracking_url'] as $input => $column) {
                if (array_key_exists($input, $v)) {
                    $order->{$column} = $v[$input];
                }
            }
            $order->save();
            $shipment = Shipment::firstOrNew(['order_id' => $order->id]);
            $shipment->fill(['status' => $order->shipping_status, 'tracking_number' => $order->tracking_number, 'tracking_url' => $order->tracking_url, 'carrier' => $v['carrier'] ?? $shipment->carrier]);
            if (($v['shippingStatus'] ?? null) === 'shipped' && ! $shipment->shipped_at) {
                $shipment->shipped_at = now();
            }
            if (($v['shippingStatus'] ?? null) === 'delivered' && ! $shipment->delivered_at) {
                $shipment->delivered_at = now();
            }
            $shipment->save();
            if ($userId = $order->customer?->user_id) {
                DB::table('notifications')->insert(['id' => (string) Str::uuid(), 'user_id' => $userId, 'type' => 'shipping', 'title' => 'Order '.$order->order_number.' delivery update', 'data' => json_encode(['orderId' => $order->id, 'shippingStatus' => $order->shipping_status, 'trackingNumber' => $order->tracking_number, 'trackingUrl' => $order->tracking_url]), 'created_at' => now(), 'updated_at' => now()]);
            }

            return $order->load(['customer:id,email,full_name', 'items']);
        }, 3);
        app(AuditLogger::class)->record($request->user(), 'shipment.updated', 'order', $order->id);
        $emailQueued = false;
        if ($order->customer?->email && $order->customer?->user_id && ($v['shippingStatus'] ?? null)) {
            $preferences = DB::table('customer_records')->where('user_id', $order->customer->user_id)->where('module', 'notifications')->where('title', 'Notification preferences')->value('data');
            $preferences = is_string($preferences) ? json_decode($preferences, true) : $preferences;
            if (! is_array($preferences) || ($preferences['emailOrderUpdates'] ?? true)) {
                Mail::to($order->customer->email)->queue(new OrderUpdateMail($order, 'Your delivery status has changed.'));
                $emailQueued = true;
            }
        }

        return response()->json(['shipment' => $order->shipment()->first(), 'notificationRecorded' => true, 'emailQueued' => $emailQueued, 'order' => $this->orderPayload($order)]);
    }

    public function customers()
    {
        $rows = Customer::withCount('orders')->orderByDesc('created_at')->paginate(100);

        return response()->json(['customers' => $rows->items(), 'meta' => ['current_page' => $rows->currentPage(), 'last_page' => $rows->lastPage(), 'total' => $rows->total()]]);
    }

    public function createCustomer(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => 'required|string|min:2|max:120',
            'email' => 'required|email:rfc|max:254|unique:users,email',
            'phone' => 'nullable|string|max:40',
            'password' => ['required', 'confirmed', PasswordRule::min(8)->letters()->numbers()],
        ]);
        $email = mb_strtolower($data['email']);

        $customer = DB::transaction(function () use ($data, $email, $request) {
            $customer = Customer::where('email', $email)->lockForUpdate()->first();
            if ($customer?->user_id) {
                abort(409, 'This email is already connected to a customer account.');
            }

            $user = User::create([
                'name' => $data['name'],
                'email' => $email,
                'phone' => $data['phone'] ?? null,
                'password' => Hash::make($data['password']),
            ]);
            $customerRole = Role::firstOrCreate(['name' => 'customer'], ['label' => 'Customer']);
            $user->roles()->sync([$customerRole->id]);

            if ($customer) {
                $customer->update(['user_id' => $user->id, 'full_name' => $user->name, 'phone' => $user->phone]);
            } else {
                $customer = Customer::create(['user_id' => $user->id, 'email' => $email, 'full_name' => $user->name, 'phone' => $user->phone]);
            }

            app(AuditLogger::class)->record($request->user(), 'customer.created', 'customer', $customer->id);

            return $customer->loadCount('orders');
        }, 3);

        return response()->json(['customer' => $customer], 201);
    }

    public function contactRequests()
    {
        return response()->json(['requests' => DB::table('contact_messages')->where('subject', 'Publishing consultation request')->orderByDesc('created_at')->limit(500)->get()]);
    }

    public function updateContactRequest(Request $request)
    {
        $data = $request->validate(['id' => 'required|uuid', 'status' => 'required|in:received,contacted,scheduled,completed']);
        $updated = DB::table('contact_messages')->where('id', $data['id'])->where('subject', 'Publishing consultation request')->update(['status' => $data['status'], 'updated_at' => now()]);
        abort_unless($updated, 404, 'Consultation request not found.');

        return response()->json(['success' => true]);
    }

    public function records(Request $request)
    {
        $module = $request->query('module');
        abort_unless(in_array($module, self::MODULES, true), 400, 'Choose a valid management section.');

        return response()->json(['records' => StoreRecord::where('module', $module)->orderByDesc('created_at')->limit(500)->get()]);
    }

    public function createRecord(Request $request)
    {
        $v = $request->validate(['module' => 'required|string|in:'.implode(',', self::MODULES), 'title' => 'required|string|max:180', 'status' => 'required|in:active,draft,pending,archived', 'data' => 'nullable|array']);
        if ($v['module'] === 'shipping_methods' && (! is_numeric(data_get($v, 'data.rate')) || (float) data_get($v, 'data.rate') < 0)) {
            return response()->json(['error' => 'Enter a valid non-negative shipping rate.'], 422);
        }
        $record = StoreRecord::create([...$v, 'data' => $v['data'] ?? []]);

        return response()->json(['record' => $record], 201);
    }

    public function updateRecord(Request $request)
    {
        $v = $request->validate(['id' => 'required|uuid', 'module' => 'required|string|in:'.implode(',', self::MODULES), 'title' => 'required|string|max:180', 'status' => 'required|in:active,draft,pending,archived', 'data' => 'nullable|array']);
        if ($v['module'] === 'shipping_methods' && (! is_numeric(data_get($v, 'data.rate')) || (float) data_get($v, 'data.rate') < 0)) {
            return response()->json(['error' => 'Enter a valid non-negative shipping rate.'], 422);
        }
        $record = StoreRecord::where('module', $v['module'])->findOrFail($v['id']);
        $record->fill(array_intersect_key($v, array_flip(['title', 'status', 'data'])))->save();

        return response()->json(['record' => $record]);
    }

    public function deleteRecord(Request $request)
    {
        $v = $request->validate(['id' => 'required|uuid']);
        StoreRecord::findOrFail($v['id'])->delete();

        return response()->json(['success' => true]);
    }

    private function orderPayload(Order $order): array
    {
        $payload = $order->toArray();
        $payload['customers'] = $order->customer;
        $payload['order_items'] = $order->items;

        return $payload;
    }

    private function invalidateCatalog(): void
    {
        foreach (range(1, 100) as $page) {
            foreach (['all', 'ebook', 'audiobook', 'paperback', 'hardcover', 'program'] as $format) {
                Cache::forget("catalog:v6:{$format}:{$page}");
            }
        }
    }
}
