# Supabase source archive

This directory retains the original Supabase migrations for historical reference and for the one-time data export described in [the Laravel migration runbook](../backend/MIGRATION.md). The active application backend is Laravel/MySQL; Next.js no longer uses Supabase for requests, authentication, or storage.

Do not run these migrations against the live source project as part of the Laravel cutover. The export/import process is read-only on Supabase and does not delete source data.
