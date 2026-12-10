# Security model and deployment checklist

## Secrets

- Browser bundle: only Supabase URL + anon/publishable key. RLS is the access control; the anon key is not a secret.
- Edge Function only: Gemini API key and Supabase service-role key (the latter is supplied in the Supabase Edge runtime). Never prefix these values with `VITE_`.
- Auth: Supabase Auth handles passwords and session lifecycle. Passwords are not added to student profile tables, IndexedDB answer records, AI prompts or logs.
- Gemini: called only from the Edge Function with `x-goog-api-key`. The provider receives the student question, selected subject/topic and one bounded published lesson excerpt; it does not receive an email, password, profile, user ID or attempt history.

## Database access

- RLS is enabled on every student/content table.
- Student profiles, plans, attempts and lesson progress have `user_id = auth.uid()` policies. The attempts table has owner-only SELECT/INSERT; students cannot change a stored result or read another student's answers.
- Published subjects/topics/lessons/questions are readable to anonymous/authenticated users. Drafts are not. Admin write policies call a `SECURITY DEFINER` `is_admin()` function; the student role column is not user-updatable.
- `ai_request_usage` denies browser roles and can only be touched by service role. `consume_ai_quota` is atomic and service-role-only.
- `lesson-media` is a private Storage bucket. Anonymous/student reads require a published lesson whose ID is the first object path segment; admins can inspect unpublished lesson media. Mutations require admin status.
- Question IDs and attempt foreign keys prevent silent orphaned cloud attempts. Unpublish content rather than deleting items used in attempts.

## Browser cache / offline data

- Workbox caches build assets; there is no runtime cache rule for API calls.
- User records and downloaded study content live in IndexedDB and are partitioned by `ownerId`. IndexedDB is not encrypted; do not use shared/untrusted devices for private study data, and sign out when done.
- The normal Supabase Auth SDK persists the session according to its browser storage setting; the service worker does not cache auth tokens. Do not add auth headers, attempt payloads or personal information to URLs.

## Before production

1. Rotate any credential that was pasted into chat, a ticket or a commit; add only the replacement to the provider's secret manager.
2. Apply migrations and verify RLS as anon, student A, student B and admin. Attempt cross-user SELECT/INSERT/UPDATE and draft reads; they must fail/return no rows.
3. Confirm `APP_ORIGIN` is an exact allow-listed origin. Do not use `*` or echo arbitrary Origin values.
4. Confirm Edge Function JWT verification and quota RPC are active. Test Gemini key absent, provider 429, timeout, malformed response and normal structured response.
5. Review admin-created lessons/questions for licensing, syllabus alignment, correct answer and explanation before publishing. The bundled examples are original practice, not a licensed JAMB past-question collection.
6. Review current Supabase, Vercel and Google AI free-tier quotas. Add a budget alert outside this app if the provider supports it; never silently depend on a paid tier.
