# Bakenye learning engine contract (v0.1)

## Scope

This is the first backend foundation for the SoloLearn-inspired Lukenye learning experience. It is additive and does not replace the existing heritage archive, vocabulary dictionary, news, or community modules.

The confirmed primary target audience is ages 13–35. The product should remain usable by learners outside this range where appropriate. Experiences for users aged 13–17 must apply age-appropriate privacy, safeguarding, and community-interaction controls; do not assume those controls are complete until separately reviewed and tested.

## Content hierarchy

`learning_courses` → `learning_lessons` → `learning_exercises`

- Courses have a language code, level (beginner/intermediate/advanced), publication status, and display order.
- Lessons belong to one course and have a stable slug, sequence, estimated duration, XP reward, and ordered content blocks.
- Exercises belong to one lesson and support multiple choice, true/false, translation, and matching.
- Content is created and published by privileged platform editors (super_admin, admin, historian). Learners cannot publish course material.

## Lesson content block format

The `learning_lessons.content` JSONB value is an ordered array. Supported v0.1 blocks:

```json
[
  { "type": "heading", "text": "Greetings" },
  { "type": "paragraph", "text": "A short explanation authored and verified by the language team." },
  { "type": "example", "label": "Example", "text": "A verified Lukenye example." },
  { "type": "vocabulary", "term": "verified term", "translation": "English meaning", "audio_url": null },
  { "type": "image", "url": "https://...", "alt": "Description of the image" }
]
```

The sample is a format illustration only. It is not approved Lukenye teaching content. Do not seed lessons with invented vocabulary or unverified grammar.

## Exercise format

The public exercise row contains:
- `exercise_type`
- `prompt`
- `options` (array of objects such as `{ "id": "a", "label": "..." }`)
- `explanation`
- `points`

Correct answers are stored separately in `learning_answer_keys`. There is deliberately no learner SELECT policy for this table. The scoring RPC reads the answer keys server-side.

## Scoring and progress

- Learners submit a JSON object keyed by exercise UUID.
- `submit_learning_attempt(lesson_id, answers)` evaluates answers server-side for existing web clients.
- `submit_learning_attempt_idempotent(lesson_id, answers, request_id)` is the mobile retry-safe endpoint. Reusing the same authenticated user's request ID and identical payload returns the original result; reusing it with a different lesson or payload is rejected.
- Passing threshold is 70%.
- A lesson's XP reward is awarded only once, on the first passing attempt.
- Best score and attempt count are retained per learner and lesson.
- `get_my_learning_streak()` derives current and longest streaks from server-recorded attempt timestamps using the `Africa/Kampala` calendar. The client does not calculate or award streaks.
- Learners can read only their own progress and attempt history.
- Direct client writes to progress and attempts are not granted; the RPC owns these writes.

This is a basic anti-tampering measure, not a complete anti-cheat system. It does not prevent a determined user from inspecting client-visible prompts/options or automating submissions.

## Audio and cultural integrity

Pronunciation audio must be prepared during development from consenting speakers, then reviewed and approved before publication. Learners do not record or publish pronunciation clips in the app. A missing recording must display as unavailable; never substitute generic sound effects.

Language examples, translations, orthography, grammar, and cultural explanations require human verification by competent Bakenyi/Lukenye speakers or designated cultural reviewers. AI-generated material is not authoritative.

## Security boundaries

The migration:
- Enables RLS on all six learning tables.
- Makes only published courses, lessons, and exercises public.
- Restricts content management to super_admin, admin, and historian roles.
- Keeps answer keys inaccessible to ordinary learners.
- Restricts progress and attempts to the authenticated learner.
- Exposes a SECURITY INVOKER RPC wrapper in `public`; its scoring implementation is a SECURITY DEFINER function in the dedicated `bakenye_learning_private` schema, with an empty search path and explicit execute grants. Confirm that `bakenye_learning_private` is not listed in Supabase Dashboard → API → Exposed schemas before deployment.

The SQL has been reviewed statically in this change, including the private-schema scoring implementation, not executed against the connected Supabase project. Do not apply it to production until it has been replayed against a disposable database, policy-tested with anon/member/admin/historian accounts, and reviewed against the live schema.

## Current implementation boundary

Implemented in the current learning feature branch:
- Learner-facing course catalogue, course outline, lesson player, exercises, results, and basic progress display.
- Admin curriculum screens to create and edit courses, lessons, exercises, and answer keys, and publish/unpublish reviewed material.
- Editing an exercise in a published lesson first returns that lesson to draft; the changed prompt and answer key cannot remain live without review and republishing.
- Role-gated learning management navigation.
- Server-side scoring and learner progress persistence.

Not yet implemented or verified:
- Exercise content and its private answer key are now created or updated through one editor-only RPC transaction. Adding or editing an exercise in a published lesson returns the lesson to draft within that same transaction.
- A consolidated learner progress/reporting dashboard for administrators. Course-level reports are returned through a private-schema aggregate RPC; learner identifiers and individual attempts are never included, and all metrics are suppressed until a course has at least five participating learners.
- Formal cultural-review workflow and audit trail for lesson revisions.
- Durable offline attempt queuing and conflict-safe sync across app restarts.
- Placement assessment, leaderboards, badges, and social learning.
- Verified seed curriculum.
- Disposable-database migration replay, RLS/RPC integration tests, lint/build, and mobile/desktop browser QA.

## Release gates

1. Replay the migration in an isolated, disposable Supabase project; do not use production.
2. Verify `bakenye_learning_private` is not exposed by the Data API.
3. Test published content access, answer-key denial, and editor permissions across anon/member/admin/historian roles.
4. Test scoring, first-pass XP, retry behaviour, malformed matching answers, and incomplete answer-key handling.
5. Run `npm run lint` and `npm run build`.
6. Complete browser QA for mobile and desktop, including signed-out and signed-in learner states.
7. Obtain competent Lukenye language and cultural reviewer sign-off before publishing real curriculum.
8. Complete a separate privacy and safeguarding review for ages 13–17 before enabling any interactive community features for that age group.

No production database, live Supabase project, or deployment may be modified as part of these release checks without explicit approval.
