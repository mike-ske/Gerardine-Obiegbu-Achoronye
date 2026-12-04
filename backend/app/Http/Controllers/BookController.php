<?php

namespace App\Http\Controllers;

use App\Models\Book;
use App\Models\StoreRecord;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

class BookController extends Controller
{
    public function show(string $slug)
    {
        $book = Book::where('slug', $slug)->where('is_active', true)->firstOrFail();

        return response()->json($book->only(['slug', 'title', 'format', 'description', 'price', 'currency', 'cover_image_url', 'inventory_quantity']));
    }

    public function index(Request $request)
    {
        if ($section = $request->query('section')) {
            abort_unless(in_array($section, ['categories', 'authors', 'publishers'], true), 400, 'Choose a valid catalogue section.');

            return response()->json(['records' => StoreRecord::where('module', $section)->where('status', 'active')->orderBy('title')->limit(200)->get()]);
        }
        if ($slug = $request->query('slug')) {
            $book = Book::where('slug', $slug)->where('is_active', true)->firstOrFail();

            return response()->json(['format' => $book->format, 'inventoryQuantity' => $book->inventory_quantity]);
        }
        $format = $request->query('format');
        abort_if($format && ! in_array($format, ['ebook', 'audiobook', 'paperback', 'hardcover', 'program'], true), 400, 'Choose a valid catalogue format.');
        $page = max(1, (int) $request->query('page', 1));
        $catalog = Cache::remember("catalog:v6:".($format ?: 'all').":{$page}", 60, function () use ($page, $format) {
            $query = Book::where('is_active', true);
            if ($format) {
                $query->where('format', $format);
            }
            $products = $query->orderBy('title')->paginate(100, ['id', 'slug', 'title', 'format', 'description', 'price', 'currency', 'cover_image_url', 'is_active'], 'page', $page);

            // Cache plain arrays rather than Eloquent model instances. Serialized models
            // can become __PHP_Incomplete_Class values when a cache is shared across
            // PHP workers or deployments, which breaks the storefront JSON proxy.
            $items = collect($products->items())->map(fn (Book $book) => $book->only([
                'id', 'slug', 'title', 'format', 'description', 'price', 'currency',
                'cover_image_url', 'is_active',
            ]))->all();

            return ['products' => $items, 'meta' => ['current_page' => $products->currentPage(), 'last_page' => $products->lastPage(), 'total' => $products->total()]];
        });

        return response()->json($catalog);
    }
}
