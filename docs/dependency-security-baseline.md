# Dependency security baseline

Last verified: 13 December 2026
Repository: `wancha1/Bakenyi`
Branch: `feat/learning-learner-experience`

## Remediation applied

- Removed the unused Firebase SDK dependency. The application is using Supabase for its backend; no Firebase SDK imports or Firebase configuration modules were found during repository inspection.
- Updated the locked dependency graph using non-forced npm remediation.
- Updated `tsx` to `4.23.15`, resolving its esbuild dependency to `0.28.2`.
- Added a targeted npm override for `qs` at `6.17.1`, resolving the vulnerable transitive version selected by Express.
- Updated compatible locked versions including Vite `6.4.6` and React Router `7.18.7`.
- No `npm audit fix --force` was used and no major Firebase upgrade was attempted.

## Verification

GitHub Actions run `49028642269` completed:
- dependency installation: passed
- TypeScript check: passed
- production build: passed
- npm audit summary: **0 info, 0 low, 0 moderate, 0 high, 0 critical**

The CI workflow now also runs `npm audit --audit-level=high` as a blocking check. A subsequent run on the final lockfile commit is required because GitHub does not automatically start a new workflow for commits pushed using the workflow's own token.

## Remaining limitations

- This audit verifies the npm dependency tree at the time of the run; it does not replace periodic dependency monitoring.
- Database migrations, RLS policies, RPC permissions, browser flows, and the safeguarding requirements have not been verified by this dependency audit.
- Do not merge or deploy based on the dependency result alone.
