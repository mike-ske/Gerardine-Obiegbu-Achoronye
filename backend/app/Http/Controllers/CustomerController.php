<?php

namespace App\Http\Controllers;

use App\Models\Customer;
use App\Models\CustomerRecord;
use App\Models\Order;
use App\Models\Purchase;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class CustomerController extends Controller
{
    private const RECORD_MODULES = ['wishlist', 'addresses', 'reviews', 'notifications', 'recently_viewed', 'preferences'];

    public function link(Request $request)
    {
        $input = $request->validate(['fullName' => 'nullable|string|min:2|max:120', 'phone' => 'nullable|string|max:40']);
        $user = $request->user();
        $customer = Customer::where('email', mb_strtolower($user->email))->first();
        if ($customer && $customer->user_id && $customer->user_id !== $user->id) {
            return response()->json(['error' => 'This purchase email is linked to another account.'], 409);
        }
        $customer ??= new Customer(['email' => mb_strtolower($user->email)]);
        $customer->user_id = $user->id;
        if (! empty($input['fullName'])) {
            $customer->full_name = $input['fullName'];
        } else {
            $customer->full_name ??= $user->name;
        }
        if (array_key_exists('phone', $input) && $input['phone'] !== null) {
            $customer->phone = $input['phone'];
        }
        $customer->save();

        return response()->json(['customer' => $customer]);
    }

    public function updateProfile(Request $request)
    {
        $input = $request->validate(['name' => 'required|string|min:2|max:120', 'phone' => 'nullable|string|max:40']);
        $user = $request->user();
        $user->update($input);
        Customer::where('user_id', $user->id)->update(['full_name' => $input['name'], 'phone' => $input['phone'] ?? $user->phone]);

        return response()->json(['user' => ['id' => $user->id, 'email' => $user->email, 'name' => $user->name, 'full_name' => $user->name, 'phone' => $user->phone]]);
    }

    public function orders(Request $request)
    {
        $customer = Customer::where('user_id', $request->user()->id)->first();
        $orders = $customer ? Order::with('items')->where('customer_id', $customer->id)->orderByDesc('created_at')->paginate(50) : collect();
        $list = $orders instanceof LengthAwarePaginator ? $orders->getCollection() : $orders;

        return response()->json(['orders' => $list->map(fn (Order $order) => $this->orderPayload($order))]);
    }

    public function library(Request $request)
    {
        $customer = Customer::where('user_id', $request->user()->id)->first();
        $items = $customer ? Purchase::with('book')->where('customer_id', $customer->id)->orderByDesc('created_at')->limit(100)->get()->filter(fn ($p) => $p->book)->map(function ($p) {
            $path = $p->access_type === 'ebook' ? $p->book->ebook_storage_path : $p->book->audio_storage_path;
            $available = $p->access_type === 'program' || ($path ? Storage::disk('private')->exists($path) : false);

            return ['id' => $p->id, 'productId' => $p->book_id, 'accessType' => $p->access_type, 'title' => $p->book->title, 'format' => $p->book->format, 'created_at' => $p->created_at, 'available' => $available];
        }) : collect();

        return response()->json(['items' => $items->values()]);
    }

    public function records(Request $request)
    {
        $module = $request->query('module');
        abort_unless(in_array($module, self::RECORD_MODULES, true), 400, 'Choose a valid customer section.');
        $records = CustomerRecord::where('user_id', $request->user()->id)->where('module', $module)->orderByDesc('created_at')->limit(100)->get();

        return response()->json(['records' => $records]);
    }

    public function createRecord(Request $request)
    {
        $data = $request->validate(['module' => 'required|string|in:'.implode(',', self::RECORD_MODULES), 'title' => 'required|string|max:180', 'data' => 'nullable|array']);

        return DB::transaction(function () use ($request, $data) {
            if ($data['module'] === 'wishlist') {
                $slug = data_get($data, 'data.slug');
                if ($slug) {
                    CustomerRecord::where('user_id', $request->user()->id)->where('module', 'wishlist')->where('data->slug', $slug)->delete();
                }
            }
            if ($data['module'] === 'recently_viewed' || ($data['module'] === 'notifications' && $data['title'] === 'Notification preferences')) {
                CustomerRecord::where('user_id', $request->user()->id)->where('module', $data['module'])->where('title', $data['title'])->delete();
            }
            $record = CustomerRecord::create(['user_id' => $request->user()->id, ...$data, 'data' => $data['data'] ?? []]);
            if ($data['module'] === 'recently_viewed') {
                $keep = CustomerRecord::where('user_id', $request->user()->id)->where('module', 'recently_viewed')->orderByDesc('created_at')->skip(20)->take(1000)->pluck('id');
                if ($keep->isNotEmpty()) {
                    CustomerRecord::whereIn('id', $keep)->delete();
                }
            }

            return response()->json(['record' => $record], 201);
        }, 3);
    }

    public function updateRecord(Request $request)
    {
        $data = $request->validate(['id' => 'required|uuid', 'title' => 'sometimes|required|string|max:180', 'data' => 'sometimes|nullable|array']);
        $record = CustomerRecord::where('user_id', $request->user()->id)->findOrFail($data['id']);
        $record->fill(array_intersect_key($data, array_flip(['title', 'data'])))->save();

        return response()->json(['record' => $record]);
    }

    public function deleteRecord(Request $request)
    {
        $data = $request->validate(['id' => 'required|uuid']);
        CustomerRecord::where('user_id', $request->user()->id)->whereKey($data['id'])->firstOrFail()->delete();

        return response()->json(['success' => true]);
    }

    public function download(Request $request, string $productId)
    {
        $customer = Customer::where('user_id', $request->user()->id)->firstOrFail();
        $purchase = Purchase::with('book')->where('customer_id', $customer->id)->where('book_id', $productId)->firstOrFail();
        $book = $purchase->book;
        $path = $purchase->access_type === 'ebook' ? $book->ebook_storage_path : $book->audio_storage_path;
        abort_unless($path, 404, 'This digital book file is not available yet.');
        $limit = max(1, (int) config('bookstore.download_limit', 30));
        abort_if(DB::table('downloads')->where('purchase_id', $purchase->id)->count() >= $limit, 429, 'This purchase has reached its download limit. Contact support if you need help.');
        DB::table('downloads')->insert(['id' => (string) Str::uuid(), 'purchase_id' => $purchase->id, 'customer_id' => $customer->id, 'book_id' => $book->id, 'downloaded_at' => now(), 'ip_address' => $request->ip(), 'user_agent' => substr((string) $request->userAgent(), 0, 500)]);
        try {
            $url = Storage::disk('private')->temporaryUrl($path, now()->addMinutes(5));
        } catch (\Throwable $e) {
            report($e);

            return response()->json(['error' => 'Private file storage is not configured.'], 503);
        }

        return response()->json(['url' => $url, 'expiresIn' => 300]);
    }

    public function contact(Request $request)
    {
        $data = $request->validate(['name' => 'required|string|max:120', 'email' => 'required|email|max:254', 'topic' => 'required|string|max:180', 'message' => 'required|string|min:10|max:5000']);
        DB::table('contact_messages')->insert(['id' => (string) Str::uuid(), 'name' => $data['name'], 'email' => $data['email'], 'subject' => $data['topic'], 'message' => $data['message'], 'status' => 'received', 'created_at' => now(), 'updated_at' => now()]);

        return response()->json(['success' => true, 'message' => 'Your message has been received.']);
    }

    private function orderPayload(Order $order): array
    {
        $result = $order->toArray();
        $result['order_items'] = $order->items->map(fn ($item) => ['product_title' => $item->product_title, 'product_format' => $item->product_format, 'quantity' => $item->quantity, 'unit_price' => $item->unit_price]);

        return $result;
    }
}
