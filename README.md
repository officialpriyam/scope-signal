# ScopeSignal

From vague request to verified project scope. A Next.js workspace and FastAPI modular monolith with PostgreSQL. Owners inspect verbatim evidence, send a limited set of questions and deliberately select the items to approve. Each version freezes its complete brief.

[![Verify and publish](https://github.com/officialpriyam/scope-signal/actions/workflows/verify.yml/badge.svg)](https://github.com/officialpriyam/scope-signal/actions/workflows/verify.yml)

[Demo walkthrough](DEMO.md) · [Architecture decisions](DECISIONS.md) · [Verification and limitations](AUDIT.md) · [MIT license](LICENSE)

## Deploy to Vercel

Import this repository as **one project** at the repository root. [Vercel Services](https://vercel.com/docs/services) (beta) routes `/api/*` to FastAPI on Python 3.14 and everything else to Next.js. Keep the build, output and install overrides unset. Select Node.js 24. Leave Vercel system environment variables enabled.

1. Provision a managed PostgreSQL database with TLS. Use an independent database or branch for previews. Keep production secrets out of untrusted preview builds.
2. From a trusted checkout, install the root Python dependencies as described below. Set `DATABASE_URL` in that shell to the **direct** connection string for the target database. Run `python -m alembic upgrade head` and `python -m alembic current` before the first deployment and each schema change. Back up existing data first. Builds and requests never apply migrations.
3. With the Neon integration, use the prefix `SCOPE` and connect production only. Hosted services prefer `SCOPE_DATABASE_URL` when present. For migrations, supply `SCOPE_DATABASE_URL_UNPOOLED` as `DATABASE_URL` in a local shell. For a manual connection, in Vercel project settings set `DATABASE_URL` to the provider's **pooled** PostgreSQL URL with TLS, including any required query parameters. Both `postgresql://` and `postgresql+psycopg://` work. Configure `OPENROUTER_API_KEY` or `SARVAM_API_KEY` for analysis. Keep these server-side. Do not copy the local environment file or set `API_INTERNAL`, `TEST_DATABASE_URL` or `NEXT_PUBLIC_*` secrets.
4. Set production-only `APP_ORIGIN` to your canonical HTTPS origin without a trailing slash, for example `https://your-project.vercel.app`. If the domain is assigned after import, set it then and redeploy. Keep preview origins separate. Leave `ENABLE_API_DOCS` disabled.
5. Deploy and open `/api/health` on that domain. Expect `{"ok":true}` for connectivity. Verify registration, terms, a sample PDF intake, approval and PDF export with a test account before sharing. Check deployment protection settings before sending a client link.

Vercel uses secure session cookies, a 4 MiB file ceiling and a 300-second API duration setting. The parser and provider calls have their own shorter deadlines. Owner limits persist in PostgreSQL. Anonymous limits are per instance, so configure Vercel Firewall rate rules for public authentication and review endpoints before broad exposure. GitHub Actions validates the service independently of Vercel. Configure Vercel Git integration for automatic deployments on push.

## Quick start with Docker Compose

1. Clone the repository and enter its directory.
2. Copy `.env.example` to `.env`. Set `POSTGRES_PASSWORD` to a random hex string before the first start. Configure an OpenRouter or Sarvam key for analysis.
3. Run `docker compose build api web`, then `docker compose up -d --no-build web`. The migration service runs before the API starts.
4. Open [ScopeSignal](http://127.0.0.1:3000) or check [API health](http://127.0.0.1:3000/api/health).

Only the web port is published, bound to localhost. Compose uses its own PostgreSQL volume and internal database URL. Run `docker compose down` to stop the stack and retain the database. Keep the same password on restart. Back up your data before upgrades.

## Local development

Install Python 3.14, Node.js 24 and PostgreSQL 17. Run the following from the project root on Linux or macOS. On Windows, activate the environment with `.venv\Scripts\Activate.ps1` and use `Copy-Item` in place of `cp`.

```sh
python -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
npm ci
cp .env.example .env
createdb scopesignal
createdb scopesignal_checks
```

Configure the two distinct PostgreSQL URLs in `.env` using the correct role and URL-encoded password. Skip file creation if you already have a configuration. Start the API and web app in separate terminals.

```sh
alembic upgrade head
python -m uvicorn backend.api.main:app --no-access-log --no-proxy-headers
```

```sh
npm run dev -- -H 127.0.0.1
```

The browser connects to [the Next.js server](http://127.0.0.1:3000). For a production build, run `npm run build` followed by `npm start -- -H 127.0.0.1` instead of the development server.

## Continuous integration and delivery

The [workflow](.github/workflows/verify.yml) checks pull requests, pushes to main and version tags. It checks Python formatting, types, PostgreSQL migrations and backend tests. The browser job builds both images and exercises the stack with Chromium, including accessibility checks. The jobs need no provider secrets. Live model workflows are opt-in locally.

Pushing a release tag such as `v1.0.0` runs verification first. On success, GitHub Actions publishes versioned API and web images to `ghcr.io/officialpriyam/scope-signal/api` and `ghcr.io/officialpriyam/scope-signal/web` with the repository workflow token. To run a published pair, set `IMAGE_ROOT=ghcr.io/officialpriyam/scope-signal` and `IMAGE_TAG` to the published version, authenticate if the packages are private, run `docker compose pull api web db` and then `docker compose up -d --no-build web`.

## Configuration and privacy

- DATABASE_URL is the database connection. Default is postgresql+psycopg://localhost/scopesignal with local authentication.
- OPENROUTER_API_KEY is optional and server-only. Inject it into the API environment before starting Uvicorn. OPENROUTER_MODEL defaults to openai/gpt-4.1-mini. The example selects nvidia/nemotron-3.5-super-vl:free. Free endpoints may rate-limit requests. Use a model supporting strict structured output. SARVAM_API_KEY enables the optional second provider. SARVAM_MODEL defaults to sarvam-105b. At least one enabled key is required for extraction and Change Radar, including sample projects. Missing configuration returns HTTP 503 or a streaming error. Previously saved records are retained with their original source labels.
- For direct NVIDIA backups, set `NVIDIA_API_KEY` on the API server and run `alembic upgrade head` (revision `f615ae742ed2`). In Account settings, check **Allow NVIDIA processing** and save preferences. This permission defaults to off. Optional `OPENROUTER_FALLBACK_MODEL` selects a second distinct OpenRouter model.
- Intake and Change Radar try OpenRouter, the optional alternate, permitted Sarvam, then permitted NVIDIA Nemotron 3.5 Super and Lightning. Missing keys skip the provider. Authentication and quota denials skip remaining models on that provider. Each enabled model gets at most one attempt within a shared 102-second budget. Calls are capped at 35 seconds when backups are available and 70 seconds otherwise. Network, HTTP, response schema, source-grounding or comparison validation failures can trigger a fresh attempt. Invalid results are discarded. Only the validated winner is saved, after session and revision checks.
- Enabled services may each receive the same extracted text, location labels and request-local source alias. Change Radar sends confirmed item titles and the later message. Provider processing and retention policies apply even when the call times out. Keep keys server-side and submit only authorized content.
- Both endpoints accept `?stream=true` for newline-delimited JSON. AI attempt updates carry `stage`, `model` and sanitized `failures`. A final `done` indicates save success. An `error` carries `status` and `detail`. Audit events include the winning provider/model and prior failures.

- MAX_BYTES defaults to 5242880, MAX_PAGES to 30 for PDF and MAX_TEXT to 30000 Unicode characters. The parser uses a 15-second subprocess timeout, restricted environment, Linux resource limits, DOCX expansion limits and at most 2000 nonempty parts. Scans require selectable text. The service stores private original bytes and parsed text under generated IDs in PostgreSQL. User uploads have no public file endpoint. Bundled fictional examples are publicly downloadable.
- COOKIE_SECURE=true is required behind production HTTPS. API_INTERNAL sets the Next rewrite destination at build time and defaults to http://127.0.0.1:8000. Use the same origin for browser requests. HttpOnly SameSite=Strict sessions last 12 hours. Revocable review links expire after 1, 3, 7 (default) or 14 days. Changes affect new links only. Anyone holding a link can read the project name and scoped questions and submit responses. Check question wording before sharing.
- Retention lasts until project deletion. Deleting via Projects permanently cascades through sources, responses, links, versions and events. Project deletion keeps the owner account. Account deletion removes the owner, all owned projects and sessions. Backups, provider records and downloaded PDFs have separate lifecycles. Do not publish .env, .pg, databases or browser test artifacts.

## Demo

1. Create an account. Open the single labelled café sample and choose Analyse request. Alternatively create a Software / web project with pasted text or one PDF, DOCX or TXT.
2. Expand website and mobile quotes. Inspect the tentative ordering item, launch, content and speed gaps and the conditional impact preview.
3. Create a review link and open it in a private window. Answer the first question, skip another and mark the third undecided.
4. Refresh the owner workspace. Accept the answer under Review & approve. Check only the desired items, acknowledge approval and approve v1. Download its PDF under Versions.
5. Under Change Radar submit “Please also add delivery tracking and a loyalty programme.” Accept the suggestion into the working draft, then approve a separate v2. Inspect v1 and its audit trail.

## API

The documentation endpoints are off by default. Set ENABLE_API_DOCS=true locally to use the [interactive schema](http://127.0.0.1:8000/docs) and [OpenAPI](http://127.0.0.1:8000/openapi.json). Browser calls add /api before each path. Send X-Scope: 1 for all writes and file downloads, including public samples. JSON unless noted. Use the session cookie from registration or login. Timestamps are Unix seconds. Never send actor IDs.

| Method and path | Contract |
| --- | --- |
| GET /health | Checks the DB connection |
| POST /auth/register or /auth/login, POST /logout | Email and 12–128 character password for auth, the browser defers terms acceptance until dashboard entry, empty logout |
| GET /account, PATCH /account | Read profile, consent, provider availability and counts. Update display_name, organization, allow_sarvam, allow_nvidia and link_days together |
| POST /account/terms | Existing owners with HTTP 428 must accept the current terms with {"terms":"1.1"} |
| POST /account/password | password and new_password. Ends all sessions |
| DELETE /account/sessions or /account/links | Sign out other sessions or revoke all active review links |
| DELETE /account | Current password in password and confirm equal to DELETE. Permanently removes account and owned data from active PostgreSQL |
| GET /projects, POST /projects | Account, project counts and flags, or create with name, optional sample_key and brief "Software / web" |
| GET /samples/{key}/{ext} | Download only a bundled sample as txt, docx or pdf |
| PATCH /projects/{pid} | Owner can send one of name or pinned. Renames leave approved snapshots unchanged |
| GET or DELETE /projects/{pid} | Owner view including draft and history, or permanent deletion |
| POST /projects/{pid}/analysis | Raw bytes, matching Content-Type, percent-encoded X-Filename. Persists only after all grounding succeeds |
| POST /projects/{pid}/links, DELETE /projects/{pid}/links/{lid} | Return one-time display of the raw token or revoke |
| POST /review, POST /review/replies | Token in body. For replies include terms equal to "1.1", target question ID, kind Answer, Skip or Not decided, and value for answers |
| POST /projects/{pid}/decisions/{rid} | revision and accept boolean for a pending proposal |
| POST /projects/{pid}/versions | revision, explicit true and confirmed array of selected item IDs |
| GET /projects/{pid}/versions/{number}/pdf | Private version PDF |
| POST /projects/{pid}/changes | revision and message (up to 2,000 characters, 1 to 25 statements). Returns provider and failures. The server validates every AI classification against the exact input and confirmed title indices, then rechecks revision before saving |

For a proposed replacement, the decisions endpoint accepts as_addition=true with accept=true to retain the original draft item and add a separate one. The original suggestion remains in the audit event. On 409 reload the project and review again. Invalid links return 410. Validation failures return 422. Provider failures return 429, 502 or 504. Next allows up to 130 seconds for the proxy request. The rate limits below return 429 with a Retry-After header.

## Verification

    .venv\Scripts\python -m pytest -q
    .venv\Scripts\ruff check backend tests
    .venv\Scripts\ruff format --check backend tests
    .venv\Scripts\mypy backend
    npm.cmd run lint
    npm.cmd run typecheck
    npx.cmd prettier --check "app/**/*.{css,tsx,ts}" "tests/*.ts" proxy.ts next.config.mjs
    npm.cmd run build
    npm.cmd test

For pytest, run `createdb scopesignal_checks` once and set `TEST_DATABASE_URL` in .env to its postgresql+psycopg URL. The test database name must differ from the app database. Each run migrates a private schema and removes it at teardown. The test role needs CREATE on the test database. Playwright requires the running local servers on 127.0.0.1 with PostgreSQL. Set LIVE_TEST=1 to exercise the provider-dependent flows. They send fictional data to configured services and may incur charges. It uses Edge by default. To use bundled Chromium run npx playwright install chromium and set BROWSER_CHANNEL=chromium. Browser tests register unique accounts and save screenshots in test-results. Run them only against a development database.

## Deployment

Use a managed PostgreSQL URL and run alembic upgrade head once per release. On a Linux Python 3.14 host install requirements.txt, set COOKIE_SECURE=true, and start uvicorn backend.api.main:app --host 0.0.0.0 --port $PORT --no-access-log. For separate hosting outside Vercel Services, set API_INTERNAL to that HTTPS origin on the Next host before building. Use the standard Next build from the root. Configure proxy size and timeout limits, trusted client address forwarding, ingress throttling, TLS, database backups and restricted DB access. Check hosting payload caps against MAX_BYTES. Smoke-test cookie forwarding, links, uploads and provider deadlines there before accepting real client data. See DECISIONS.md for limits.

For the live café smoke test with a configured OpenRouter key, set LIVE_TEST=1 in the Playwright environment and run npm.cmd test -- --grep "sample approval" --timeout=160000. This submits the public sample to the configured model. Allow up to five minutes for two provider requests and browser checks.

## Landing page and version review

The root route always opens the landing page. Signed-in owners can choose Dashboard at /?dashboard. GET /session returns the sign-in status and an opaque owner ID without project data. New accounts see a compact terms dialog on first workspace entry. Acceptance is stored per account and policy version. Use [the tour](http://127.0.0.1:3000/?tour=1) from either state. The landing page cycles through fictional input documents and routes each to editable intake. Analysis starts only on explicit submission. Open /?auth=register or /?auth=login to enter the workspace. Existing client links continue using /#review= followed by the secret token.

Review & approve compares checked requirements with the latest approved version. A change to selected scope clears the acknowledgement. The Versions tab compares adjacent approved snapshots and shows an accepted proposal’s decision trail up to the version being inspected. Changes are matched by item ID.

See [the judge walkthrough and audit](DEMO.md) for the short demo and known gaps. For browser tests, TEST_APP_URL can select an isolated Next server connected to a separate test API. Pytest injects provider doubles only in the test process. The public landing page and axe scans run without model calls.

## Samples, dashboard and activity

Run alembic upgrade head before starting this build. Revision e41fb7cc2081 adds shared owner rate counters. Revision d307efbd680a adds account settings and versioned consent. Review /?legal=terms and /?legal=privacy for your deployment before public launch. Revision b02cf413c991 adds project pinning and sample identifiers. Keep `backend/samples.json` alongside the `backend/api/` package. The six fictional examples are available at /?samples without an account. Use sample opens a new editable intake after sign-in. Project creation occurs on submission. Only one café project is seeded automatically. All new analyses use a live provider. Source metadata records the provider and model. Questions and conditional impacts come from AI. The app validates references, deduplicates questions and sorts priorities.

The dashboard at /?dashboard shows real project, review, question and approval counts. /?projects includes all projects. Search by title or filter by stage, open questions or pinned status. Pins sort first. Review links in the queue open the relevant review tab. Export shortcuts download the latest approved version. On desktop, use the first top bar button to collapse the sidebar to icons. Hover or focus a link to see its name. This preference is saved in the browser and does not affect the mobile navigation. Theme follows system preference initially and saves an explicit choice in local browser storage.

POST /projects/{pid}/analysis still supports ordinary responses. Append ?stream=true for newline-delimited JSON with stage values reading, extracting and/or sarvam, checking, saving, done. HTTP validation may fail before streaming starts. Once streaming starts, a terminal error event includes status and detail. Never treat the stream as successful without done. Proxies must forward chunks promptly. The retired local=true option returns HTTP 422. The browser displays processing stages and elapsed time only.
See [the product audit](AUDIT.md) for verified flows, provider observations and accessibility coverage.

## Downloads and request protection

All browser downloads use a same-origin fetch, an expected MIME type and a temporary Blob URL. Object URLs are revoked after 30 seconds. The API request is still visible to the person using the browser. X-Scope discourages direct navigation and is not an access credential. Bundled samples are public. An approved PDF requires a valid session, current terms, the owning account and the requested saved version. Deletion cannot recall previously downloaded copies.

Run Alembic before starting the API. The new usage_limits table contains only an owner reference, a counter group, a window start and a count. There is one row per active group per account. Rows reset on next use after 60 seconds and are removed when the owner account is deleted. Failed requests can consume budget. PostgreSQL enforces shared fixed windows across workers.

| Owner action | Requests per 60 seconds |
| --- | ---: |
| AI intake and Change Radar combined | 12 |
| Private PDF requests | 30 |
| New review links | 12 |
| Password changes and account deletion combined | 6 |
| Other protected writes excluding logout and terms | 90 |

Each API worker additionally keeps a bounded, salted in-memory sliding window. Each client address has 300 requests per minute overall, 30 for authentication, 60 for public review and 60 for sample downloads. Login and registration also have separate limits of eight attempts per normalized email per minute. These anonymous counters reset after process restarts. On localhost with --no-proxy-headers, requests through Next share a loopback address. Before public launch, enforce independent edge limits per real client and ensure the ingress strips untrusted forwarding headers. Only trust forwarding headers from your controlled proxy.

Set APP_ORIGIN to the exact public browser origin including scheme and port, and COOKIE_SECURE=true on HTTPS. Keep FastAPI private. Enforce TLS, upload limits and encrypted storage and backups at deployment. JSON request bodies are capped at 64 KiB. The upload stream has its own MAX_BYTES limit. Keep private or nonce-bearing responses out of shared caches. API responses use private, no-store. The production Next proxy generates a fresh script nonce per page request.

Workspace tabs listen for authentication changes and check session validity when visibility changes, on page restoration and every two minutes while visible. The server validates private requests independently. AI saves recheck session validity after the provider responds.
