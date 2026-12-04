<?php

namespace Database\Seeders;

use App\Models\Book;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Cache;

class IntegratedLearningProgramSeeder extends Seeder
{
    public function run(): void
    {
        $programs = [
            ['slug' => 'christian-family', 'title' => 'The Christian Family', 'description' => 'Explore faith, communication, parenting and shared values that can help build a supportive home. Reflect on everyday choices and develop practical ways to nurture stronger family relationships.', 'usd' => 35, 'image' => '/images/campaign/author-profile.jpeg'],
            ['slug' => 'integral-wellness', 'title' => 'Good Habits for Integral Wellness', 'description' => 'Consider sustainable habits for spiritual, emotional and physical wellbeing. Learn to notice the routines that shape your days and make thoughtful choices around rest, health and personal growth.', 'usd' => 29, 'image' => '/images/campaign/heart-of-journey.jpeg'],
            ['slug' => 'striking-life-balance', 'title' => 'Striking Life Balance', 'description' => 'Explore priorities, boundaries, time and energy as you balance professional responsibilities, self-health and family life. Build a more intentional approach that fits your season of life.', 'usd' => 29, 'image' => '/images/campaign/simple-spiritual-relatable.jpeg'],
            ['slug' => 'questions-and-answers', 'title' => 'Most Asked Questions and Answers', 'description' => 'Make space for honest questions about faith, relationships, personal growth, hardship and purpose. Find thoughtful perspectives to support reflection and everyday decisions.', 'usd' => 19, 'image' => '/images/campaign/book-poster.jpeg'],
            ['slug' => 'christian-mentoring', 'title' => 'Christian Mentoring for Successful Life', 'description' => 'Reflect on your goals, values and next steps through faith-centered guidance. Mentoring offers a supportive space for personal reflection, encouragement and accountability as you move forward.', 'usd' => 99, 'image' => '/images/campaign/author-profile.jpeg'],
            ['slug' => 'life-purpose-coaching', 'title' => 'Life Purpose Coaching', 'description' => 'Explore your gifts, values and experiences, then connect them with meaningful goals. Coaching helps you reflect on possibilities and identify practical next steps toward a purposeful life.', 'usd' => 49, 'image' => '/images/gerardine-author.jpg'],
        ];

        foreach ($programs as $program) {
            Book::updateOrCreate(['slug' => $program['slug'].'-usd'], [
                'title' => $program['title'], 'format' => 'program', 'description' => $program['description'],
                'price' => $program['usd'], 'currency' => 'USD', 'inventory_quantity' => null,
                'cover_image_url' => $program['image'], 'is_active' => true,
            ]);
        }

        // Keep historical order references intact while removing old local-currency offers.
        Book::where('format', 'program')->where('currency', 'NGN')->update(['is_active' => false]);

        foreach (range(1, 10) as $page) {
            Cache::forget("catalog:v4:{$page}");
        }
    }
}
