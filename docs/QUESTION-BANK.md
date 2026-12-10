# Editorial workflow

## Provenance and review

Every record separates `source_classification`, `verification_status` and `status`:

- `verified_past`: question is identified as past material only when the team has appropriate rights and has checked the source/year. A published row must have `verification_status=verified`.
- `original_practice`: written for practice; never labelled or marketed as an official JAMB question.
- `ai_generated`: generated practice material; label it as such and have a human review the answer/explanation before publication.
- `pending`, `verified`, `rejected` are editorial states. `draft`/`published` are visibility states. Verification does not change provenance. Every published question, regardless of source, must be marked `verified`; the database enforces this as well as the editor/import UI.

Before publishing, check the stem is unambiguous, four options are distinct, the answer key is correct, the explanation teaches the underlying concept, the subject/topic mapping is valid, and year/source claims are supportable.

## CSV import

Start with [`../public/templates/question-import-template.csv`](../public/templates/question-import-template.csv). The import preview accepts UTF-8 CSV, quoted commas, doubled quote escapes and line breaks. Unknown subject IDs, unknown subject/topic pairs, malformed options, invalid provenance/status, and any unverified question marked published are rejected before insert. CSV topic IDs must already exist in the subject's topic catalog.

Allowed subject IDs are the stable IDs in `src/data/learning.ts` / `public.subjects`. Current seeded IDs include `english`, `mathematics`, `physics`, `chemistry`, `biology`, `economics`, `government`, `literature`, `accounting`, `geography` and `crs`. The template deliberately contains one original practice example; replace it or remove it before a production import.

Bulk inserts use batches of at most 100 rows. The admin-only `question_import_batches` record tracks partial imports; an error after a committed chunk reports how many rows were imported. Review and resolve the batch before retrying to avoid duplicates.

## Syllabus lessons

Create a topic first. Topic IDs are stable lower-case slugs (e.g. `uniform-acceleration`) shared by lessons/questions/mastery. Lesson body supports simple Markdown-style `##` headings and paragraph breaks. Add a concise summary, expected time, level and examples. Drafts are editor-only; only publish after syllabus and source review. Use the private `lesson-media` bucket for attachments with object paths beginning in the published lesson ID.
