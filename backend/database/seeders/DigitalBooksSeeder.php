<?php

namespace Database\Seeders;

use App\Models\Book;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Storage;

class DigitalBooksSeeder extends Seeder
{
    public function run(): void
    {
        $assets = database_path('seeders/assets');
        $disk = Storage::disk('private');
        $files = [
            'pilgrims-journey-ebook.pdf' => 'books/pilgrims-journey/ebook.pdf',
            'pilgrims-journey-chapter-1.mp3' => 'books/pilgrims-journey/audio/chapter-1.mp3',
        ];
        foreach ($files as $source => $destination) {
            $stream = fopen($assets.'/'.$source, 'rb');
            if (! $stream) {
                throw new \RuntimeException("Required digital book asset is missing: {$source}");
            }
            try {
                if (! $disk->put($destination, $stream)) {
                    throw new \RuntimeException("Could not copy digital asset to private storage: {$destination}");
                }
            } finally {
                fclose($stream);
            }
        }

        $products = [
            ['slug' => 'pilgrims-journey-ebook', 'title' => 'The Pilgrim’s Journey', 'format' => 'ebook', 'description' => 'The complete digital edition of The Pilgrim’s Journey, ready to read on your device.', 'price' => 9.99, 'ebook_storage_path' => $files['pilgrims-journey-ebook.pdf'], 'audio_storage_path' => null],
            ['slug' => 'pilgrims-journey-audiobook', 'title' => 'The Pilgrim’s Journey', 'format' => 'audiobook', 'description' => 'Listen to the opening chapter of The Pilgrim’s Journey.', 'price' => 14.99, 'ebook_storage_path' => null, 'audio_storage_path' => $files['pilgrims-journey-chapter-1.mp3']],
        ];
        foreach ($products as $product) {
            $book = Book::firstOrNew(['slug' => $product['slug']]);
            $isNew = ! $book->exists;
            $book->fill([
                'title' => $product['title'], 'format' => $product['format'], 'description' => $product['description'],
                'ebook_storage_path' => $product['ebook_storage_path'], 'audio_storage_path' => $product['audio_storage_path'],
                'cover_image_url' => '/images/pilgrims-journey-cover.jpg', 'is_active' => true,
                ...($isNew ? ['price' => $product['price'], 'currency' => 'USD', 'inventory_quantity' => null] : []),
            ])->save();
        }
    }
}
