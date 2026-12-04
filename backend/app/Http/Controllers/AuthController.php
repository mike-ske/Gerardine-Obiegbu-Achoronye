<?php

namespace App\Http\Controllers;

use App\Models\Customer;
use App\Models\Role;
use App\Models\User;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password as PasswordRule;

class AuthController extends Controller
{
    public function register(Request $request)
    {
        $data = $request->validate(['name' => 'required|string|min:2|max:120', 'email' => 'required|email:rfc|max:254', 'password' => ['required', 'confirmed', PasswordRule::min(8)->letters()->numbers()], 'phone' => 'nullable|string|max:40']);
        $user = DB::transaction(function () use ($data) {
            $user = User::create(['name' => $data['name'], 'email' => mb_strtolower($data['email']), 'password' => Hash::make($data['password']), 'phone' => $data['phone'] ?? null]);
            $customerRole = Role::firstOrCreate(['name' => 'customer'], ['label' => 'Customer']);
            $user->roles()->sync([$customerRole->id]);
            $customer = Customer::where('email', $user->email)->lockForUpdate()->first();
            if ($customer) {
                $customer->update(['user_id' => $user->id, 'full_name' => $user->name, 'phone' => $user->phone ?? $customer->phone]);
            } else {
                Customer::create(['user_id' => $user->id, 'email' => $user->email, 'full_name' => $user->name, 'phone' => $user->phone]);
            }

            return $user;
        });

        return response()->json(['token' => $user->createToken('bookstore-web', ['*'], now()->addDays(30))->plainTextToken, 'user' => $this->publicUser($user)], 201);
    }

    public function login(Request $request)
    {
        $data = $request->validate(['email' => 'required|email', 'password' => 'required|string']);
        $user = User::where('email', mb_strtolower($data['email']))->first();
        if (! $user || ! Hash::check($data['password'], $user->password)) {
            return response()->json(['message' => 'The email or password is incorrect.'], 422);
        }
        if ($user->password_reset_required) {
            return response()->json(['message' => 'Reset your password to continue using your migrated account.', 'code' => 'PASSWORD_RESET_REQUIRED'], 423);
        }

        return response()->json(['token' => $user->createToken('bookstore-web', ['*'], now()->addDays(30))->plainTextToken, 'user' => $this->publicUser($user)]);
    }

    public function me(Request $request)
    {
        return response()->json(['user' => $this->publicUser($request->user()->load('roles'))]);
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json(['success' => true]);
    }

    public function changePassword(Request $request)
    {
        $data = $request->validate(['currentPassword' => 'required|string', 'password' => ['required', 'confirmed', PasswordRule::min(8)->letters()->numbers()]]);
        if (! Hash::check($data['currentPassword'], $request->user()->password)) {
            return response()->json(['message' => 'The current password is incorrect.'], 422);
        }
        $request->user()->forceFill(['password' => Hash::make($data['password']), 'password_reset_required' => false])->save();

        return response()->json(['success' => true, 'message' => 'Your password has been changed.']);
    }

    public function forgotPassword(Request $request)
    {
        $request->validate(['email' => 'required|email']);
        $status = Password::sendResetLink(['email' => mb_strtolower($request->string('email')->toString())]);

        return response()->json(['message' => $status === Password::RESET_LINK_SENT ? 'If that account exists, a password reset email has been queued.' : 'Password reset could not be queued.'], $status === Password::RESET_LINK_SENT ? 200 : 503);
    }

    public function resetPassword(Request $request)
    {
        $request->validate(['token' => 'required', 'email' => 'required|email', 'password' => ['required', 'confirmed', PasswordRule::min(8)->letters()->numbers()]]);
        $status = Password::reset($request->only('email', 'password', 'password_confirmation', 'token'), function (User $user, string $password) {
            $user->forceFill(['password' => Hash::make($password), 'password_reset_required' => false, 'remember_token' => Str::random(60)])->save();
            $user->tokens()->delete();
            event(new PasswordReset($user));
        });

        return response()->json(['message' => $status === Password::PASSWORD_RESET ? 'Password updated. Please sign in.' : 'This password reset link is invalid or expired.'], $status === Password::PASSWORD_RESET ? 200 : 422);
    }

    private function publicUser(User $user): array
    {
        $user->loadMissing('roles');

        return ['id' => $user->id, 'email' => $user->email, 'name' => $user->name, 'full_name' => $user->name, 'phone' => $user->phone, 'roles' => $user->roles->pluck('name')->values(), 'password_reset_required' => $user->password_reset_required];
    }
}
