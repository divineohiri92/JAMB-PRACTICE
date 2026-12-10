# Functional test checklist

## Automated

```bash
npm run typecheck
npm test
npm run build
```

CSV tests cover a valid example, quoted commas/doubled quotes, missing headers, invalid answer keys and provenance/verification rules. Progression tests cover weak-topic grouping, beginner vs advanced plan balance, exact daily-minute allocation and published-only lesson selection.

## Browser/local-mode smoke test

1. Start with no `.env.local` or blank Supabase values. Confirm the account dialog explicitly says local mode, not connected.
2. Complete onboarding. Confirm the default exam year is JAMB 2027 as of December 2026; name, course, institution, four subjects including Use of English, target score, daily minutes and beginner/advanced choice persist after reload.
3. Beginner: open the dashboard plan and confirm a foundation lesson appears before a practice step. Advanced: confirm the plan is practice-first and the CBT set ranks advanced/standard items first.
4. Start practice, answer correctly and incorrectly. Confirm explanations, next/finish flow, attempt count, accuracy and topic feedback.
5. Answer a topic twice with under 70% accuracy. Confirm it moves into “revisit next” and the plan surfaces a repair/review.
6. Open **Syllabus**. For JAMB 2027, mark one topic covered; switch to 2028 and confirm the check-off is separate, then return to 2027 and reload to confirm it persisted. Inspect the offline-pack inventory (selected subjects, outline/lesson/question counts, saved answers, attempts and progress). Save or refresh while online, then load the app offline and use **Syllabus**, **Learn** and **CBT practice**; confirm downloaded lesson notes, questions/explanations and local answers remain available. The syllabus screen must label its outline as general and not verified against a year-specific official JAMB syllabus.
7. Open a lesson, mark it complete, refresh, and verify local completion remains. When signed in, confirm attempts and lesson completions sync after reconnecting; syllabus check-offs remain local to that device.
8. In local authoring mode, add a topic, create/publish a lesson, create a question and import the CSV template. Confirm changes stay local, and drafts do not appear in Learn/CBT.
9. Use the browser application panel to verify the service worker caches app assets only; no Supabase/API response or auth token should appear in Cache Storage.

## Supabase integration test (requires a configured project)

1. Apply the migration, create a student account, complete onboarding and reload. The profile row should persist and stay owned by the authenticated UID.
2. Sign in as two students. Attempt to query/update the other profile, plans, attempts or lesson progress through the REST client; RLS must block access.
3. As a non-admin, open Content studio and attempt direct inserts into topics/questions/lessons/import batches; RLS must reject. As an admin, add a topic, import a question CSV, create/publish a lesson and verify they appear for students; drafts must remain invisible.
4. Answer a seeded question while online. Confirm an `attempts` row is owned by the current user. Disable network, answer a second question and complete a lesson, restore network and confirm the answer queue and lesson completion sync once without duplicates.
5. Use Supabase Storage with `<published-lesson-id>/file.webp`; anonymous read should be allowed only for a published lesson path and uploads should be admin-only.
6. Deploy `ai-tutor` with a rotated Gemini key, supported model and exact origin. Test unauthenticated 401, invalid payload 400, over-limit 800-character request, successful JSON structure, eight-request/minute rate limit, missing key fallback, provider quota 429 fallback, timeout fallback and denied origin.
7. Inspect Edge logs and provider request content. Confirm no auth email, password, profile or account ID is sent to Google and no key is logged.

Do not mark Supabase, Gemini or Vercel as connected/deployed until these checks have been performed with supplied credentials.
