# JAMB 350+

A web-first JAMB study companion built for low-bandwidth use: personalised onboarding, selectable annual UTME cycles, a syllabus checklist for the 11 currently supported subjects, lesson → practice → revisit progression, CBT marking, detailed offline packs, local-first progress, an editorial content studio, a persistent light/dark theme and an optional secure Gemini tutor. The theme follows the device preference until the learner chooses a mode.

> **Content note:** the syllabus planner is a structured study outline, not a copy of JAMB's official or year-specific syllabus. The repository also includes a small, reviewed *starter* set of original practice questions and concept notes; they are not official JAMB past questions or a complete content bank. Confirm annual changes and prescribed reading texts with JAMB, then add and editorially verify authorised material in the content studio.

## Stack and architecture

- **Web app:** React 18, TypeScript, Vite, Tailwind CSS, responsive CSS components, Vite PWA / Workbox.
- **Persistent cloud services (optional until configured):** Supabase Auth, PostgreSQL, Storage and Edge Functions. The browser uses only the Supabase project URL and public anon/publishable key.
- **Local-first/offline:** IndexedDB stores the student profile and JAMB exam year, syllabus check-offs partitioned by exam year, downloaded published lessons/question sets, saved answers, lesson completion, locally authored content and an attempt outbox. On reconnect, authenticated attempts and lesson completions are upserted to the student's account. The service worker precaches the static app shell and build assets only; it does **not** cache authenticated API responses, auth tokens or student records.
- **AI:** the browser invokes only `supabase/functions/ai-tutor`. The function verifies the user, checks an atomic per-user quota, retrieves at most one published lesson, and sends the question plus a bounded lesson excerpt to Gemini. It never sends a student's email, password, profile, attempt history or account ID to Google. When the function, network, model or free quota is unavailable, it returns a structured offline-style teaching scaffold. CBT, marking, progress and planning do not depend on AI.

The first visit works in **local mode** without Supabase. Onboarding captures name, course, institution, the target JAMB year, four UTME subjects (Use of English required), target score, daily study time, and beginner/advanced track. The learner can change exam year later in the syllabus planner; syllabus check-offs are saved separately per year on that device. These inputs drive a local deterministic plan. Configure Supabase to enable accounts and cloud persistence; do not describe a project as connected until its URL/key and deployed function have been tested.

## Run locally

Requirements: Node.js 20.19+ or 22.12+ and npm (Vite 8 runtime requirement).

```bash
npm install
cp .env.example .env.local
# Leave the VITE_* values blank for local-only mode, or fill in your Supabase URL + anon key.
npm run dev
```

The Vite server binds to `0.0.0.0` for preview environments. Production output is `dist/`.

## Supabase setup

1. Create a Supabase project on a plan that fits your expected usage. For a fresh database, apply the initial-schema SQL followed by the exam-year migration in the Supabase SQL editor. If using `supabase db push`, first confirm the local migration history matches the project's recorded migration history. For an existing database with the initial schema, apply only the exam-year migration. The initial migration creates the schema, RLS policies, private lesson-media bucket, indexes, quota RPC, sample content and original-practice bank; the follow-up adds the learner's exam-year field.
2. In **Project Settings → API**, copy the project URL and public anon/publishable key into a local `.env.local` or the frontend host's environment settings:

   ```dotenv
   VITE_SUPABASE_URL=https://<project-ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=<public-anon-or-publishable-key>
   ```

   These `VITE_*` values are browser-visible by design. **Never** use a service-role key or Gemini key here.
3. In Supabase Auth, configure the production site URL and allowed redirect URLs. Email/password signup is implemented. Cloud profile/progress sync requires a signed-in student; local guest mode remains available.
4. Give a trusted editor the admin role using the SQL editor after that account exists:

   ```sql
   update public.profiles p
   set role = 'admin'
   from auth.users u
   where p.id = u.id and u.email = 'editor@example.com';
   ```

   Admin status is not user-editable. The content studio is only a UI convenience; Postgres RLS independently protects question, lesson, topic, batch and Storage writes.
5. The private `lesson-media` Storage bucket is for editorial lesson attachments. Put files under `<lesson-id>/<filename>`; anonymous/student reads are limited to published lesson paths, while admins can inspect and manage media. Student answers and profile data do not belong in this bucket.

### Database tables

| Table | Purpose / access |
|---|---|
| `profiles` | Auth user role; students can read their own role, cannot self-promote. |
| `student_profiles` | Course, institution, four subjects, target JAMB year, target score, daily minutes and learner level; owner-only RLS. |
| `subjects`, `topics` | Published syllabus catalog; public reads, admin writes. |
| `lessons` | Markdown-style learning material, level, status, estimated minutes; students can read published rows only. |
| `questions` | Four-option item, answer, explanation, subject/topic, difficulty, year, provenance, verification and publication; students can read published rows only. |
| `attempts` | Student-owned CBT answers, correctness and timestamp; owner-only read/insert. |
| `lesson_progress`, `study_plans` | Student-owned completion and deterministic daily plans. |
| `question_import_batches` | Admin-only import history and partial-import errors. |
| `ai_request_usage` | Private service-role-only rate counter; never exposed to the browser. |

Indexes cover published subject/difficulty/topic lookups, student attempts by user/date/topic, lesson progress, plans, imports and question tags. Admins should unpublish rather than delete questions that have attempt references.

## Environment variables and secrets

### Frontend (public only)

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Do not add `VITE_GEMINI_API_KEY`, `VITE_SUPABASE_SERVICE_ROLE_KEY` or any other secret. Vite embeds every `VITE_*` value in browser assets.

### Supabase Edge Function (server-side only)

The function reads Supabase's Edge runtime `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`, plus:

- `GEMINI_API_KEY` — secret from Google AI Studio.
- `GEMINI_MODEL` — optional model override; default `gemini-2.5-flash`. Check that the selected model is currently offered to your project and that its free-tier/quota policy still fits before deployment; model names and free quotas can change.
- `APP_ORIGIN` — comma-separated exact origins allowed by CORS, e.g. `https://your-app.example,http://localhost:5173`.

Set secrets in Supabase, not the repository or frontend host:

```bash
supabase secrets set --project-ref <project-ref> \
  GEMINI_API_KEY='<your-rotated-key>' \
  GEMINI_MODEL='gemini-2.5-flash' \
  APP_ORIGIN='https://your-app.example,http://localhost:5173'
```

Do not paste keys into Git, issue trackers, logs, SQL, URL query strings or frontend environment variables. The Gemini request uses an `x-goog-api-key` header only from the Edge Function. The function also caps the prompt/context/output, limits requests to eight per user per minute using an atomic SQL RPC, applies an 18-second request timeout and gracefully falls back on provider errors/quota exhaustion.

## Gemini function deployment

With Supabase CLI linked to the project:

```bash
supabase functions deploy ai-tutor
```

JWT verification stays enabled in `supabase/config.toml`. Sign in through the app before calling the tutor. The Edge Function validates the bearer token again, checks the account quota, uses only published lesson content, and returns a fixed JSON shape (`answer`, `steps`, `checkQuestion`, `sources`, `mode`). The client never calls Google directly. No Gemini key is needed for CBT, offline marking, revision analytics or the study planner.

## Question and lesson management

- The **Content studio → Questions** editor supports create/edit, draft/publish status, source classification (`verified_past`, `original_practice`, `ai_generated`), verification state, difficulty and optional exam year.
- CSV import uses `public/templates/question-import-template.csv`. Required headers are:

  `subject_id,topic_id,question_text,option_a,option_b,option_c,option_d,correct_answer,explanation,difficulty,exam_year,source_classification,verification_status,status`

  Use `A`, `B`, `C` or `D` for `correct_answer`; `exam_year` may be blank. Values are checked before import. Every question must reference a subject and existing topic. Create a topic first in **Lessons & topics**. All published questions must be marked `verified`, regardless of provenance; the database constraint backs up the import/editor checks. Imports are chunked at 100 rows and report partial failures in `question_import_batches`.
- **Content studio → Lessons & topics** lets admins create/edit lessons, preview the body, add stable topic IDs and publish/unpublish. Use `## Heading` lines for lesson headings. Students only receive published lessons. Add authorised syllabus content and have a human editor check accuracy, source, answer key and explanation before publishing.
- In local mode, authoring changes remain in that browser's IndexedDB and are visibly labelled local-only. They are not uploaded or shared.

## Personalisation and learning progression

The onboarding profile determines the user's target JAMB year, subject set, score goal, daily time and experience track. The default cycle advances as the calendar moves on; learners can select another exam year. The syllabus page provides a checklist and coverage tracker for each selected subject, with syllabus check-offs stored separately by year. Beginner plans prioritise a concept lesson before practice; advanced plans use a timed/denser practice-first pattern. Answers are grouped by topic. After at least two attempts, topics below 70% accuracy move into revision priorities and the deterministic planner surfaces a repair/review step. Lesson completion, profile and authenticated question attempts are stored persistently; local attempts are queued for sync when connectivity returns. The score estimate is explicitly labelled directional—not a predicted JAMB score.

## PWA and low-bandwidth notes

- The installable manifest, icons, auto-updating service worker and static asset precache are generated by Vite PWA.
- The detailed download panel shows the selected JAMB year, four-subject mix, general topic-outline counts, published lesson/question counts, what is cached by subject, saved answers and local progress. Load the app online once, save/refresh the pack, then use **Syllabus**, **Learn** and **CBT practice** offline. Published lessons and question sets are saved into IndexedDB; answers, attempts, lesson completions and syllabus check-offs are also stored locally. Signed-in attempts and lesson completions sync online; syllabus check-offs stay on that device and are partitioned by exam year. Data is partitioned by authenticated user ID (or the local `guest` workspace).
- The service worker only precaches versioned app files. Do not add a runtime cache for Supabase Auth, student profile, attempts, AI responses or other private API routes.
- Student records are not sent to analytics vendors. There is no paid question-bank API, paid AI dependency for exam practice, or external analytics integration.
- The app uses small vector icons, responsive layouts, lazy-loaded screens, bounded data queries and indexed database access. Confirm Supabase/host free-tier quotas for your traffic; do not silently upgrade to a paid tier.

## Deployment (Vercel or any static host)

1. Build: `npm run build` (runs TypeScript project checks, then Vite).
2. Deploy the `dist/` directory as a static SPA. For Vercel, use build command `npm run build`, output directory `dist`, and add only the two public Supabase `VITE_*` variables if enabling cloud mode.
3. Configure the host's SPA rewrite to serve `/index.html` for app routes if your host requires it. The current app uses in-app page navigation and does not need route rewrites.
4. Set `APP_ORIGIN` to the exact HTTPS production origin in Supabase function secrets; include a separate local origin only while developing.
5. Deploy the database migration and Edge Function, then test signup, profile save/reload, RLS denials, admin import, question attempts, offline replay, and tutor fallback in that order.

Free tiers and quotas vary by provider and may change. This code does not assert that any external project is connected, deployed or tested; supply and validate your own Supabase and Google configuration before enabling those integrations.

## Tests

```bash
npm run typecheck
npm test
npm run build
```

The unit suite checks CSV quoting/validation, weak-topic mastery, published-only lesson selection, exact daily study-plan time allocation, rolling JAMB year defaults and syllabus-outline coverage for every supported subject. Before production, also run the manual Supabase/RLS and offline test checklist in [`docs/TESTING.md`](docs/TESTING.md).
