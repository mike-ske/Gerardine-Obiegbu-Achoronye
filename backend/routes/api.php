<?php

use App\Http\Controllers\AdminController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\BookController;
use App\Http\Controllers\CheckoutController;
use App\Http\Controllers\CustomerController;
use App\Http\Controllers\PaystackController;
use Illuminate\Support\Facades\Route;

Route::middleware('throttle:api')->group(function () {
    Route::post('/auth/register', [AuthController::class, 'register']);
    Route::post('/auth/login', [AuthController::class, 'login']);
    Route::post('/auth/forgot-password', [AuthController::class, 'forgotPassword']);
    Route::post('/auth/reset-password', [AuthController::class, 'resetPassword']);
    Route::get('/catalog', [BookController::class, 'index']);
    Route::get('/books/{slug}', [BookController::class, 'show']);
    Route::get('/checkout', [CheckoutController::class, 'options']);
    Route::post('/checkout', [CheckoutController::class, 'create']);
    Route::post('/contact', [CustomerController::class, 'contact']);
    Route::get('/health', fn () => response()->json(['status' => 'ok', 'service' => 'bookstore-api']));
    Route::post('/webhooks/paystack', [PaystackController::class, 'webhook'])->name('paystack.webhook');
    Route::post('/payments/verify', [PaystackController::class, 'verifyReturn']);

    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/auth/me', [AuthController::class, 'me']);
        Route::post('/auth/logout', [AuthController::class, 'logout']);
        Route::patch('/auth/password', [AuthController::class, 'changePassword']);
        Route::patch('/account/profile', [CustomerController::class, 'updateProfile']);
        Route::post('/account/link', [CustomerController::class, 'link']);
        Route::get('/account/orders', [CustomerController::class, 'orders']);
        Route::get('/account/library', [CustomerController::class, 'library']);
        Route::get('/account/records', [CustomerController::class, 'records']);
        Route::post('/account/records', [CustomerController::class, 'createRecord']);
        Route::patch('/account/records', [CustomerController::class, 'updateRecord']);
        Route::delete('/account/records', [CustomerController::class, 'deleteRecord']);
        Route::get('/library/{productId}', [CustomerController::class, 'download']);
        Route::middleware('role:admin,manager')->prefix('admin')->group(function () {
            Route::get('/session', [AdminController::class, 'session']);
            Route::get('/orders', [AdminController::class, 'orders']);
            Route::patch('/orders', [AdminController::class, 'updateOrder']);
            Route::get('/products', [AdminController::class, 'products']);
            Route::post('/products', [AdminController::class, 'createProduct']);
            Route::patch('/products', [AdminController::class, 'updateProduct']);
            Route::delete('/products', [AdminController::class, 'deleteProduct']);
            Route::post('/products/upload', [AdminController::class, 'upload']);
            Route::get('/customers', [AdminController::class, 'customers']);
            Route::post('/customers', [AdminController::class, 'createCustomer']);
            Route::get('/contact-requests', [AdminController::class, 'contactRequests']);
            Route::patch('/contact-requests', [AdminController::class, 'updateContactRequest']);
            Route::get('/records', [AdminController::class, 'records']);
            Route::post('/records', [AdminController::class, 'createRecord']);
            Route::patch('/records', [AdminController::class, 'updateRecord']);
            Route::delete('/records', [AdminController::class, 'deleteRecord']);
        });
    });
});
