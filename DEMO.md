# ScopeSignal demo and feature audit

## Lead with a decision

**“A café owner says ‘maybe customers can order online.’ Did we just promise a checkout?”**

Show this question on screen. Let the judge make the choice. The useful proof is the path from exact wording to a deliberate decision and the ability to inspect the change later.

## What the research suggests

| Observed product pattern | What to demonstrate in ScopeSignal |
| --- | --- |
| [Content Snare](https://contentsnare.com/features/approve-reject/) reviews individual client answers and sends questions back for changes. | Show why the question was asked in the first place. Open an actual source excerpt and its classification. |
| [Pastel](https://help.usepastel.com/en/articles/5899720-approvals-for-pastel-canvases-finish-review-button) records approvals and change requests on design canvases. | Show how a client response and the owner's explicit approval are separate actions. |
| [Agensi](https://www.agensi.io/skills/scope-creep-detector) compares a new request with approved scope. | Show an actual before/after selection and reopen the previous version after the new one is approved. |

These are positioning recommendations based on public product descriptions. They don't establish uniqueness or validate market demand. [Devpost’s demo guide](https://info.devpost.com/blog/6-tips-for-making-a-hackathon-demo-video) emphasizes proving the project works on screen. Check the specific competition's time limits, rules and rubric.

## A 90-second walkthrough

Open /?samples for six fictional requests, suggested checks, replies, follow-ups, and downloadable files. Try Studio booking and check whether the model caught the two opposing weekend policies. On a live run, show the activity panel while ScopeSignal waits for OpenRouter or Sarvam and verifies quotes. Open the gear in the top bar to show provider controls and review link expiry. Accept the terms on first workspace entry and before submitting a client response.

Before presenting, prepare a signed-in owner tab with an analysed café sample and an unexpired review link. Open the client link in a second browser profile. Keep a signed-out tab on the landing page. Use sample data only.

1. **0–12 seconds.** Ask the checkout question. Point to “Maybe customers can order online” in the public sample, then open the real AI analysis to inspect how it was classified.
2. **12–28 seconds.** Switch to the real workspace. Expand the phone quote to show the source and offset. Show the missing deadline. Open the ordering impact preview. Ask the judge whether checkout should launch.
3. **28–45 seconds.** In the client profile, submit the answer. Refresh the owner workspace and accept the response. Open Decision trail to show the question, exact response, and owner action. Point out that it is still draft scope.
4. **45–64 seconds.** Select website, phone support and the reviewed decision. Read the approval preview. Approve v1 and download the PDF. Show one question left open.
5. **64–90 seconds.** Paste “Please also add delivery tracking and a loyalty programme.” into Change Radar. Review the suggestion, accept it into the draft, then select it under Review & approve. Show what would change. Approve v2 and reopen v1. End with the original wording and the two saved versions.

The landing page provides fictional inputs only. The authenticated steps use PostgreSQL. If a free provider is slow, use a previously analysed sample and disclose that preparation. Show the stored source provider and timestamp. Allow extra time for live AI responses.

## Feature coverage

| Area | Coverage | Boundary |
| --- | --- | --- |
| Authentication and projects | Registration, sign-in, sign-out, project creation, seeded sample and deletion | Owner only. No collaborator invitation or archive. Owners can rename and pin. |
| Intake | Text and bounded PDF, DOCX, TXT, private storage, selectable source context | One initial source per project. No OCR or merging several intake files. |
| Grounding | Validated structured extraction, exact quote matching, source locators, tentative wording, gap ranking, conflict flags | A match cannot establish semantic correctness. Repeated excerpts can fail validation. Limited direct conflict handling. |
| Client review | Three scoped questions, expiring and revocable links, answers, skip and undecided, pending review | Owner refreshes to see new answers. A link establishes possession, not verified identity. |
| Impact preview | AI proposes two conditional outcomes per new gap | These are suggestions. Older records may lack branches. |
| Approval and history | Explicit selection, additions and removals, immutable snapshots, actor and time, decision history and PDF | Comparison uses stable item IDs between adjacent versions. A replacement appears as removal plus addition. |
| Change Radar | Added, modified, contradictory, clarifying and unrelated candidates with owner review | One sentence can bundle several requests. Review matches and use Keep both as separate items to correct a proposed replacement. |
| Presentation | Fictional sample selector, AI intake, mobile layouts, keyboard controls and reduced motion | No public production deployment or independent accessibility audit. |

## Next validation

Give a freelancer an unfamiliar client message containing a conditional feature and a contradictory follow-up. Without coaching, ask them to identify what was requested, what was actually approved, and what changed. Record the errors and time taken with permission. Use the result to improve the workflow and report only observations actually collected.
