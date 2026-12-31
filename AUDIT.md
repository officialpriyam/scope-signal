# ScopeSignal product audit

## Scope

Local Next production build, FastAPI, PostgreSQL, desktop Edge and narrow Edge viewports. The review focused on evidence, AI provenance, approval integrity, the public entry path and accessibility. It used fictional requests. It did not evaluate market demand, competition scoring, production infrastructure or legal compliance.

## Findings and changes

| Priority | Finding | Change and verification |
| --- | --- | --- |
| High | An absent API key could route intake to sentence rules. A sample switch also allowed that path. | Moved the substitute into pytest. The API rejects local mode and reports missing configuration. Tests verify no source or draft is created on failure. |
| High | Landing and registration pages showed authored results, and the public example simulated client and approval actions. | Replaced them with explicitly fictional input documents. The selector opens the chosen request in authenticated intake or downloads a real PDF. No customer metrics or endorsements appear. |
| High | Fixed questions and ordering consequences could look like model analysis. | Live extraction returns questions, related item indices, priority, impact and two conditional options. The server rejects invalid references before deduplicating questions and ordering them. Existing records are unchanged. |
| High | Change Radar previously compared keywords. A live model later suggested replacing a broad requirement for a new feature. | AI classifies indexed statements. Code rejects missing, repeated and out-of-range references. Owners can retain both items. The audit event records the original suggestion. A PostgreSQL test verifies the approval is unchanged. |
| High | AI change comparison expands what is shared. | Terms and privacy version 1.1 requires renewed acceptance. The form explains that later statements and confirmed item titles, including any approved client answers, may reach the selected providers. Provider settings and project permissions apply. |
| Medium | Desktop text overlapped a dark part of the landscape, affecting legibility under WCAG 1.4.3. | Added a light backdrop under the text. Inspected rendered desktop and mobile views. Automated contrast scans alone cannot evaluate every image pixel. |
| Medium | A project could appear unavailable during a pending fetch. | Wait for the project request before rendering the workspace. The branded status screen follows actual network state, respects reduced motion and offers retry on session errors. |

## AI checks

- The live café flow reached the Evidence Ledger, three client actions, owner review, v1 PDF download, a later AI comparison and a second immutable version.
- A direct Sarvam café run verified four excerpts and returned three questions. The optional ordering request remained tentative.
- A separate Sarvam comparison used an offline museum guide and saved exhibits as confirmed scope. Removing offline access returned Contradictory, adding a sculpture garden map returned Added, and asking about the saved exhibit limit returned Clarifying.
- These are individual observations. They do not establish an accuracy rate. Provider latency, quotas, invalid JSON, missing questions and incorrect interpretation remain possible. Exact quote validation cannot determine intent.

## Accessibility and presentation

The Playwright axe suite tested the landing page, registration and sample library at 1320 and 375 CSS pixels in light and dark themes against the selected WCAG A and AA rule tags. No automated violations appeared in those twelve states. Browser checks also exercised keyboard navigation, reduced motion, sidebar persistence, mobile reflow and loading status. Screen reader testing, physical devices, full keyboard coverage, independent contrast measurements and a complete WCAG audit remain outstanding.

## Before judging

Run the [walkthrough](DEMO.md). Start with an unedited request and ask whether optional ordering was promised. Show the actual quote, the client's answer and the owner's approval. Compare a follow-up and reopen the earlier PDF. If presenting a previously processed brief, show the recorded model and timestamp. Allow time for live calls.

Before public release, rotate any exposed credentials, review policies and retention with the operator, and validate TLS, rate limits, protected storage and backups on the target host.

## Download and authentication review

- All four download surfaces use the shared FileDownload component. It fetches bytes with same-origin credentials, rejects redirects and unexpected content types, then creates and revokes a temporary Blob URL. The browser network inspector can still show the API request. A copied endpoint URL alone does not authorize a private file.
- The API verifies the account, current policy acceptance, project ownership and version before PDF generation. Tests cover anonymous access, an expired cookie, another owner, missing request headers, a successful PDF and private cache headers. Original uploads are never exposed as public file paths.
- A signed-in browser sends session-change notifications to other tabs. The workspace rechecks the active account on return and while visible. The server rechecks active sessions before saving long-running AI work. Expired, replaced and revoked sessions were exercised with disposable accounts.
- Account-scoped request counters live in PostgreSQL. Verification covers blocked requests, retry timing, reset after 60 seconds and removal with account deletion. Anonymous traffic limits are bounded per worker. Use controlled proxy forwarding and independent edge limits in production.
- Document responses carry a nonce-based script policy, cross-origin restrictions and no-store caching. Tested nonce rotation and inspected the mobile 404 in dark mode. This was a targeted functional review, not an independent security certification or deployment assessment. Production hosting, encrypted disks and backups, HTTPS and ingress isolation remain operator responsibilities.

Implementation references include [OWASP authentication guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html), [OWASP CSRF guidance](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html), [MDN Blob URL lifecycle](https://developer.mozilla.org/en-US/docs/Web/URI/Reference/Schemes/blob) and [Next.js content security policy](https://nextjs.org/docs/app/guides/content-security-policy).
