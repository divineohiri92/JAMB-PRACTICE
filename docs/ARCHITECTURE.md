# Architecture notes

## Request and persistence paths

```text
React PWA (Vite; lazy-loaded screens)
  ├─ Supabase Auth ── session + account recovery
  ├─ Supabase PostgREST ── published curriculum + owner-scoped profile/attempts/plans
  ├─ Supabase Storage ── optional lesson attachments, private bucket + published-lesson read policy
  ├─ IndexedDB ── downloaded lessons/question sets, profile, answers, completion, outbox
  └─ supabase.functions.invoke('ai-tutor')
        ├─ validate request + user JWT
        ├─ atomic public.consume_ai_quota() via service role
        ├─ fetch one published lesson excerpt only
        └─ Google Gemini Developer API (server-side API key, bounded JSON response)
```

## App modules

- `src/App.tsx`: auth/session bootstrap, onboarding, network state, data hydration, attempt sync, route/page orchestration.
- `src/data/learning.ts`: local starter curriculum. All starter questions are classified `original_practice`; starter notes are a seed set, not the full JAMB syllabus.
- `src/lib/dataService.ts`: Supabase data access, mapping and sync. Supabase is optional at runtime; absent configuration selects local-only mode.
- `src/lib/offline.ts`: versioned IndexedDB schema and owner-scoped read/write helpers.
- `src/lib/progression.ts`: free deterministic study planning, difficulty selection and topic mastery. No model call is required.
- `src/lib/csv.ts`: quoted CSV parsing, required-header and row-level validation.
- `src/components/ContentStudio.tsx` + `LessonStudio.tsx`: admin question CRUD/import and topic/lesson authoring.
- `supabase/migrations/`: SQL schema, indexes, RLS, seed curriculum and quota function.
- `supabase/functions/ai-tutor/`: JWT/CORS/request checks, server-side Gemini call and fallback response.

## Offline boundaries

The service worker precaches static, versioned build output only. User progress, saved answers and downloaded content are placed in IndexedDB instead of a shared Cache Storage runtime cache. IndexedDB records have an `ownerId` and the application only reads the active account's records. The local `guest` key is separate from authenticated account IDs. This is a privacy boundary within the same browser origin, not encryption against a person with device/devtools access; use the platform's device lock and sign out on shared devices.

Sync is idempotent: answer UUIDs are generated once and upserted only for the signed-in `user_id`; lesson completions use the owner/lesson key and retain their original completion time. When connectivity returns the app drains that user's outbox; guest attempts are migrated into a signed-in user's queue once, and synced attempts are not re-queued. If a local question has never been published to Supabase, its attempt cannot satisfy the database question foreign key; publish/sync that content before expecting that attempt to reach the cloud.

A successful cloud content load is authoritative: it replaces stale bundled/cached content with rows permitted by RLS, and refreshes local offline sets from published rows. When offline, the app uses its last saved study pack and starter notes; revocation cannot be checked until it reconnects.

## Cost controls

AI is optional and limited to the tutor. CBT marking, offline question selection, mastery calculation, daily plan and progress views run on-device/Postgres without a paid external API. The Edge Function enforces 8 requests/user/minute, at most one 5,000-character published lesson excerpt, 600 output tokens and an 18-second timeout. Verify Google/Supabase/hosting free-tier limits at deployment; this project does not claim a guaranteed free quota.
