<?php

namespace Tests\Feature;

use App\Models\Book;
use App\Models\Customer;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Role;
use App\Models\User;
use App\Services\PaystackService;
use App\Services\PaymentProcessor;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class BookstoreApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    public function test_customer_can_register_login_and_read_only_their_own_account(): void
    {
        $register = $this->postJson('/api/v1/auth/register', ['name' => 'Reader One', 'email' => 'reader@example.com', 'password' => 'securePass123', 'password_confirmation' => 'securePass123']);
        $register->assertCreated()->assertJsonPath('user.email', 'reader@example.com');
        $token = $register->json('token');
        $this->getJson('/api/v1/account/orders')->assertUnauthorized();
        $this->withToken($token)->getJson('/api/v1/auth/me')->assertOk()->assertJsonPath('user.email', 'reader@example.com');
        $this->withToken($token)->getJson('/api/v1/account/orders')->assertOk()->assertJsonCount(0, 'orders');
    }

    public function test_admin_routes_require_a_server_side_role(): void
    {
        $reader = User::create(['name' => 'Reader', 'email' => 'reader@example.com', 'password' => Hash::make('secret1234')]);
        $token = $reader->createToken('test')->plainTextToken;
        $this->withToken($token)->getJson('/api/v1/admin/products')->assertForbidden();
        $reader->roles()->attach(Role::where('name', 'admin')->firstOrFail()->id);
        $this->withToken($token)->getJson('/api/v1/admin/products')->assertOk();
    }

    public function test_customer_can_change_password_after_authenticating(): void
    {
        $reader = User::create(['name' => 'Reader', 'email' => 'reader@example.com', 'password' => Hash::make('beforePass123')]);
        $token = $reader->createToken('test')->plainTextToken;
        $this->withToken($token)->patchJson('/api/v1/auth/password', ['currentPassword' => 'beforePass123', 'password' => 'afterPass123', 'password_confirmation' => 'afterPass123'])->assertOk();
        $this->postJson('/api/v1/auth/login', ['email' => 'reader@example.com', 'password' => 'beforePass123'])->assertUnprocessable();
        $this->postJson('/api/v1/auth/login', ['email' => 'reader@example.com', 'password' => 'afterPass123'])->assertOk();
    }

    public function test_catalog_and_checkout_use_database_prices_and_persist_orders(): void
    {
        Book::create(['slug' => 'pilgrim-ebook', 'title' => 'The Pilgrim Journey', 'format' => 'ebook', 'price' => 10.00, 'currency' => 'USD', 'is_active' => true, 'description' => 'A story.']);
        $this->getJson('/api/v1/catalog')->assertOk()->assertJsonPath('products.0.price', '10.00');
        $payment = $this->mock(PaystackService::class);
        $payment->shouldReceive('initialize')->once()->andReturnUsing(function (string $reference) {
            $this->assertDatabaseHas('orders', ['tx_ref' => $reference, 'status' => 'pending']);

            return 'https://checkout.paystack.com/example';
        });
        $this->postJson('/api/v1/checkout', ['email' => 'guest@example.com', 'fullName' => 'Guest Reader', 'items' => [['slug' => 'pilgrim-ebook', 'quantity' => 1]]])
            ->assertCreated()->assertJsonPath('checkoutUrl', 'https://checkout.paystack.com/example');
        $this->assertDatabaseHas('orders', ['status' => 'pending', 'total_amount' => '10.00']);
        $this->assertDatabaseHas('order_items', ['product_title' => 'The Pilgrim Journey', 'quantity' => 1]);
    }

    public function test_verified_payment_is_idempotent_and_grants_only_paid_digital_purchases(): void
    {
        Storage::fake('private');
        Storage::disk('private')->put('books/audio.mp3', 'audio test content');
        $user = User::create(['name' => 'Reader', 'email' => 'reader@example.com', 'password' => Hash::make('secret1234')]);
        $customer = Customer::create(['user_id' => $user->id, 'email' => $user->email, 'full_name' => $user->name]);
        $book = Book::create(['slug' => 'audio', 'title' => 'Audio Story', 'format' => 'audiobook', 'price' => 12, 'currency' => 'USD', 'is_active' => true, 'audio_storage_path' => 'books/audio.mp3']);
        $order = Order::create(['order_number' => 'GB-TEST-1', 'tx_ref' => 'GB-TX-1', 'customer_id' => $customer->id, 'status' => 'pending', 'currency' => 'USD', 'subtotal' => 12, 'shipping_amount' => 0, 'total_amount' => 12, 'shipping_status' => 'not_required']);
        OrderItem::create(['order_id' => $order->id, 'book_id' => $book->id, 'product_title' => $book->title, 'product_format' => $book->format, 'unit_price' => 12, 'quantity' => 1, 'line_total' => 12]);
        $verified = ['data' => ['status' => 'successful', 'tx_ref' => 'GB-TX-1', 'id' => 12345, 'amount' => 12, 'currency' => 'USD']];
        $processor = app(PaymentProcessor::class);
        $this->assertTrue($processor->settle($verified, ['id' => 'event-123', 'event' => 'charge.completed']));
        $this->assertTrue($processor->settle($verified, ['id' => 'event-123', 'event' => 'charge.completed']));
        $this->assertDatabaseHas('orders', ['id' => $order->id, 'status' => 'paid']);
        $this->assertDatabaseHas('purchases', ['order_id' => $order->id, 'customer_id' => $customer->id, 'book_id' => $book->id]);
        $this->assertDatabaseCount('purchases', 1);
        $this->assertDatabaseCount('payment_webhooks', 1);
        $token = $user->createToken('test')->plainTextToken;
        $this->withToken($token)->getJson('/api/v1/account/library')->assertOk()->assertJsonPath('items.0.available', true);
        $this->withToken($token)->getJson('/api/v1/library/'.$book->id)->assertOk()->assertJsonStructure(['url', 'expiresIn']);
    }

    public function test_paystack_webhook_rejects_invalid_signatures(): void
    {
        config(['services.paystack.secret_key' => 'expected-secret']);
        $this->postJson('/api/v1/webhooks/paystack', ['event' => 'charge.success'], ['x-paystack-signature' => 'invalid'])->assertUnauthorized();
    }

    public function test_consultation_requests_are_visible_and_trackable_by_admins(): void
    {
        $this->postJson('/api/v1/contact', ['name' => 'Writer One', 'email' => 'writer@example.com', 'topic' => 'Publishing consultation request', 'message' => 'Book title: A New Story'])->assertOk();
        $admin = User::create(['name' => 'Admin', 'email' => 'admin@example.com', 'password' => Hash::make('secret1234')]);
        $admin->roles()->attach(Role::where('name', 'admin')->firstOrFail()->id);
        $token = $admin->createToken('test')->plainTextToken;
        $response = $this->withToken($token)->getJson('/api/v1/admin/contact-requests')->assertOk()->assertJsonCount(1, 'requests');
        $requestId = $response->json('requests.0.id');
        $this->withToken($token)->patchJson('/api/v1/admin/contact-requests', ['id' => $requestId, 'status' => 'scheduled'])->assertOk();
        $this->assertDatabaseHas('contact_messages',['id' => $requestId, 'status' => 'scheduled']);
    }
}
