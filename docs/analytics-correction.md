# Account analytics and Featured Repositories

The existing application is extended in place. **All eligible public repositories power account analytics. Only user-selected repositories appear in the profile showcase.** No repository selection is required to start analytics, and featuring has no analytics minimum or three-item requirement.

## Causes and changes

Previously, `/analytics` aggregated only manually imported database records, the selector capped a request at three repositories, the backend capped an account at twenty, and DELETE removed a repository's evidence. Those gates and destructive presentation behavior have been removed.

Login/reconnect queues synchronization automatically. Existing connected accounts get their initial job on `/me`. Refresh explicitly queues a new run; opening a dashboard reads persisted analytics rather than reanalyzing GitHub. The worker follows GitHub `Link` pagination until there is no next page, upserts repositories by the existing unique owner/GitHub ID constraint, analyzes eligible source, and refreshes measurable personal activity. It is not limited to the first 30, 50, or 100 repositories.

Source analysis excludes supported dependency/build/generated/binary/minified paths and contents. Unsupported or over-limit repositories have explicit skip reasons. Empty repositories have zero LOC; forks and archives remain eligible and are labeled. Account totals distinguish codebase size from the person's contributions. Progress reports discovered/analyzed/pending/skipped counts; in-progress totals are explicitly partial. Private/removed/inaccessible repositories are excluded once detected during synchronization.

Jobs persist discovery page, phase, run ID, repository checkpoints, retry time and renewable worker lease. Finished source analysis is saved before slower activity requests. Retries reuse unchanged source results and do not add activity counts onto old counts. GitHub reset/retry headers govern rate-limit waiting; transient failures use bounded exponential retry. Terminal failures remain visible and can be manually refreshed. UI polling stops when a job reaches a terminal state.

## Featured repositories

`GET /featured`, `POST /featured`, and `PUT /featured/order` independently manage the profile showcase. Search in the selection dialog covers all discovered metadata with database pagination. The all-repositories tab shows the entire eligible account inventory; the featured tab provides ordering controls. Profile responses return only featured repository cards alongside account-wide analytics. No featured repositories produces an empty state and **Add Featured Repository**, while analytics still work.

Legacy `/repositories/import`, pin and DELETE endpoints remain compatible in shape, but now affect presentation only. DELETE unfeatures the record and does not delete analytics. Only explicit disconnect-with-delete-data and account deletion remove stored evidence.

## Database compatibility

Changes are additive: repository fields `featured`, `featuredOrder`, `eligible`, synchronization markers, source-cache metadata and activity; user `analyticsVersion`; a new `SyncJob` collection with a unique owner index and scheduling index. Existing unique repository identities remain unchanged.

An idempotent owner-scoped migration marks pre-existing manually imported records with no `featured` field as featured, preserving the user's original showcase and all analytics. New automatically discovered repositories explicitly start unfeatured. Existing accounts and GitHub tokens continue working. No database reset or bulk analytics deletion is required. Migration runs on first relevant authenticated request; no production database migration was executed during automated tests.

## Files changed

- Backend: `src/app.ts`, `models.ts`, `github.ts`, `analytics.ts`, `server.ts`; new `sync.ts`, `sync-core.ts`, `activity.ts`, `repository-routes.ts`, and `sync.test.ts`.
- Frontend: existing dashboard, profile, repository, discovery, landing and settings pages; repository cards, selection dialog, shared UI, palette, API types, CSS; new `useAnalytics.ts`, `AnalyticsProgress.tsx`, `ContributionActivity.tsx`, and frontend acceptance tests.
- Root/frontend test scripts, README, and this guide. No additional runtime dependency is required.

## Verification

`npm run build` type-checks both applications and produces the Vite production bundle. `npm test` runs backend tests plus server-rendered UI/contrast checks.

Automated cases use fixture GitHub responses and an in-memory persistence adapter for the same synchronization coordinator used by the MongoDB worker:

1. Automatically discover/analyze 15 repositories with no manual selection.
2. Analyze one repository without a minimum.
3. Follow multiple pages for 50 and 100 repositories.
4. Feature three of fifteen while aggregating all fifteen.
5. Remove/reorder featured repositories without changing LOC, language distribution, or contributions.
6. Refresh stable identities, reuse source cache, and replace activity without duplication.
7. Check primary/secondary/muted/brand/tag colors meet 4.5:1 contrast on supported light surfaces and enforce a 12px minimum for explicit text sizes. Desktop/tablet/mobile responsive rules are retained and strengthened. This is not a substitute for visual browser testing.
8. Render the empty featured state with the add action and the independent dashboard refresh action.

Additional cases cover rate-limit resume, source-cache recovery after activity limits, default-branch cache invalidation, explicit skip reasons and exclusion of repositories becoming private. The full suite passes **23 tests** (20 backend and 3 frontend). Existing OAuth readiness, encryption, source exclusion, evidence and similarity tests continue running.

An isolated headless Chrome pass verified **18 page/dialog layouts** at desktop (1440px), tablet (900px), and mobile (390px) widths with no horizontal overflow or JavaScript exceptions. Dashboard, repository management, profile, settings, landing page, and the featured selector were checked. The selector allowed four new selections, enabled confirmation, trapped keyboard focus, and closed with Escape. Screenshots use a visible synthetic-fixture label; no account data or production database is used. Reports and screenshots are stored in ignored `.qa/`; the repeatable helper is `frontend/tests/browser-qa.mjs`.

Live end-to-end OAuth and production MongoDB worker processing still require separate verification. No production data or mocked analytics is injected into the application.

## Remaining limits

- Public repositories only. Private access still requires separate future authorization.
- Per-repository source safety bounds remain 350 eligible files, 500 KB per file and 8 MB total. Over-limit/truncated/unsupported analyses publish no partial LOC and show a reason. There is no account repository-count cap.
- Personal commit counts are author-filtered on the default branch. Daily activity covers 90 days in UTC. Commit counts are per repository; forks can repeat the same commit. PR/issue search may be unavailable or incomplete; coverage is visible. Individual author additions/deletions and exact authored LOC are not calculated.
- One active account job is processed at a time; GitHub rate limits can make a large initial sync take a while. Progress survives restart; source is cached and retry waits are persisted. Run one API/worker process until transactional stale-worker fencing and fair multi-worker scheduling are added.
- Pagination reflects GitHub's listing at fetch time; repositories created or access changes during a run are reconciled by the next refresh. Recommendations retain the existing bounded public-profile search.
