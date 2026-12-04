<?php

namespace Database\Seeders;

use App\Models\Book;
use Illuminate\Database\Seeder;

class PrintBooksSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        foreach ([
            ['slug' => 'pilgrims-journey-paperback', 'format' => 'paperback', 'price' => 19.99, 'stock' => 40, 'description' => 'Printed paperback edition of The Pilgrim’s Journey.'],
            ['slug' => 'pilgrims-journey-hardcover', 'format' => 'hardcover', 'price' => 29.99, 'stock' => 20, 'description' => 'Printed hardcover edition of The Pilgrim’s Journey.'],
        ] as $edition) {
            $book = Book::firstOrNew(['slug' => $edition['slug']]);
            $isNew = ! $book->exists;
            $book->fill([
                'title' => 'The Pilgrim’s Journey', 'format' => $edition['format'], 'description' => $edition['description'],
                'cover_image_url' => '/images/pilgrims-journey-cover.jpg', 'is_active' => true,
                ...($isNew ? ['price' => $edition['price'], 'currency' => 'USD', 'inventory_quantity' => $edition['stock']] : []),
            ])->save();
        }
    }
}
