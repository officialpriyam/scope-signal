import { readProgress, Attempt, AttemptStatus } from "./progress";
import { useConfirmation } from "./confirm";
import { FileDownload } from "./download";
import { useSearchParams } from "next/navigation";
import samples from "../backend/samples.json";
import { useState } from "react";
import {
  LoaderCircle,
  BookOpen,
  Link2,
  Download,
  History,
  ShieldCheck,
  MessageSquareText,
  FileSearch,
  GitCompare,
  ClipboardCheck,
  ChevronRight,
  Copy,
} from "lucide-react";
import { Work, Item, Run, api, date, title } from "./model";

import { Comparison, ApprovalSelection } from "./comparison";
function Evidence({ x, w, through }: { x: Item; w: Work; through?: number }) {
  const proposal = w.proposals.find(
    (r) => r.id === x.source && r.state === "accepted",
  );
  const decision =
    proposal && w.events.find((e) => e.detail.proposal === proposal.id);
  const approvals = w.versions
    .filter(
      (v) =>
        (!through || v.number <= through) &&
        v.snapshot.items.some(
          (i) => i.id === x.id && i.approval === "CONFIRMED",
        ),
    )
    .reverse();

  const s = w.sources.find((s) => s.id === x.source);
  const chars = Array.from(s?.parts[x.part].text || x.quote);
  return (
    <details className="evidence">
      <summary>
        <ChevronRight />
        <span>{proposal ? "Decision trail" : "“" + x.quote + "”"}</span>
      </summary>
      {proposal ? (
        <ol className="trace">
          {proposal.before && (
            <li>
              <small>
                {proposal.link
                  ? "Original question"
                  : "Baseline · v" + proposal.version}
              </small>
              {proposal.before}
            </li>
          )}
          <li>
            <small>
              {x.location} · {date(proposal.created)}
            </small>
            <mark>{proposal.after}</mark>
          </li>
          {decision && (
            <li>
              <small>Accepted into draft · {date(decision.created)}</small>
              {decision.actor}
            </li>
          )}
        </ol>
      ) : (
        <>
          <code>
            {s?.name} · {x.location} · chars {x.start + 1}–{x.end}
          </code>
          <blockquote>
            {chars.slice(Math.max(0, x.start - 120), x.start).join("")}
            <mark>{x.quote}</mark>
            {chars.slice(x.end, x.end + 120).join("")}
          </blockquote>
          <p>{x.reason}</p>
        </>
      )}
      {!!approvals.length && (
        <ol className="trace">
          {approvals.map((v) => (
            <li key={v.number}>
              <small>
                Approved in v{v.number} · {date(v.created)}
              </small>
              {v.actor}
            </li>
          ))}
        </ol>
      )}
    </details>
  );
}
function Status({ x }: { x: Item }) {
  return (
    <small>
      <b className={x.status}>{title(x.status)}</b> · {title(x.approval)}
    </small>
  );
}
export default function Desk({
  providers,
  linkDays,
  w,
  run,
  reload,
}: {
  w: Work;
  run: Run;
  providers: string[];
  linkDays: number;
  reload: () => Promise<void>;
}) {
  const [ask, confirmation] = useConfirmation();
  const [attempt, setAttempt] = useState<Attempt>();
  const [comparing, compare] = useState(false);
  const view = useSearchParams().get("view");
  const sample = samples.find((s) => s.key === w.project.sample_key);
  const [tab, set] = useState(
      view === "versions" ? 2 : view === "review" ? 1 : 0,
    ),
    [filter, choose] = useState("All"),
    [link, share] = useState(""),
    [copied, copy] = useState(false);
  const p = w.project,
    d = p.draft,
    base = "/projects/" + p.id;
  const pending = w.proposals.filter((r) => r.state === "pending");
  const change = (path: string, data: object) =>
    run(async () => {
      await api(base + path, { ...data, revision: p.revision });
      await reload();
    });
  const tabs = [
    "Evidence Ledger",
    "Review & approve",
    "Versions",
    "Change Radar",
  ];
  const icons = [BookOpen, ClipboardCheck, History, GitCompare];
  function jump(id: string) {
    set(0);
    requestAnimationFrame(() => {
      const target = document.getElementById(id);
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: "start" });
    });
  }
  const lastAI = w.events.find(
    (e) => e.action === (tab === 3 ? "Compared message" : "Extracted draft"),
  );
  const active = d.items.filter((i) => i.approval !== "SUPERSEDED");
  return (
    <>
      {confirmation}
      <div className="workspaceTitle">
        <p className="eyebrow">
          {p.sample ? "Sample · " : ""}Software / web &nbsp; / &nbsp; Working
          draft
        </p>
        <h1>{p.name}</h1>
        <p>
          {p.version ? "Latest approval · v" + p.version + " · " : ""}Updated{" "}
          {date(p.updated)}
        </p>
        <div className="overview">
          <button
            onClick={() => {
              choose("All");
              jump("ledger");
            }}
          >
            <FileSearch />
            {active.length} active items
          </button>
          <button onClick={() => jump("questions")}>
            <MessageSquareText />
            {d.gaps.length} open questions
          </button>
          <button onClick={() => set(pending.length || !p.version ? 1 : 2)}>
            <ShieldCheck />
            {pending.length
              ? pending.length + " pending review"
              : p.version
                ? "Approved v" + p.version
                : "No approval yet"}
          </button>
        </div>
      </div>
      <nav className="projectViews" aria-label="Project views">
        {tabs.map((t, i) => {
          const Icon = icons[i];
          return (
            <button aria-pressed={tab === i} key={t} onClick={() => set(i)}>
              <Icon />
              {t}
              {i === 1 && pending.length ? " (" + pending.length + ")" : ""}
            </button>
          );
        })}
      </nav>
      {(tab === 0 || tab === 3) &&
        !comparing &&
        Array.isArray(lastAI?.detail.failures) &&
        lastAI.detail.failures.length > 0 && (
          <AttemptStatus
            attempt={{
              model: String(lastAI.detail.provider),
              failures: lastAI.detail.failures,
            }}
          />
        )}
      {tab === 0 && (
        <div className="columns">
          <div>
            <details className="box">
              <summary>Source · {d.file}</summary>
              {w.sources.map((s) => (
                <div key={s.id}>
                  <small>
                    {s.provider} · {s.size} bytes · {date(s.created)}
                  </small>
                  {s.parts.map((part) => (
                    <blockquote key={part.label}>
                      <code>{part.label}</code>
                      {part.text}
                    </blockquote>
                  ))}
                </div>
              ))}
            </details>
            <article>
              <header>
                <h2 id="ledger" tabIndex={-1}>
                  Evidence Ledger
                </h2>
                <select
                  className="ml-auto"
                  aria-label="Filter evidence"
                  value={filter}
                  onChange={(e) => choose(e.target.value)}
                >
                  {["All", ...new Set(d.items.map((x) => x.status))].map(
                    (t) => (
                      <option value={t} key={t}>
                        {title(t)}
                      </option>
                    ),
                  )}
                </select>
              </header>
              {d.items.map(
                (x, i) =>
                  (filter === "All" || x.status === filter) && (
                    <section key={x.id} id={"item" + x.id}>
                      <header>
                        <code>
                          R{String(i + 1).padStart(2, "0")} · {x.kind}
                        </code>
                        <Status x={x} />
                      </header>
                      <h3>{x.title}</h3>
                      <Evidence w={w} x={x} />
                    </section>
                  ),
              )}
            </article>
            <article>
              <h2>Missing details</h2>
              <p>
                {d.gaps.length
                  ? "Not found in the supplied material."
                  : "No open gaps recorded."}
              </p>
              {d.gaps.map((g) => (
                <section key={g.id}>
                  <h3>{g.decision}</h3>
                  <p>{g.impact}</p>
                  <a
                    className="link"
                    onClick={() => choose("All")}
                    href={"#item" + g.related}
                  >
                    Related requirement R
                    {String(g.related + 1).padStart(2, "0")}
                  </a>
                </section>
              ))}
            </article>
          </div>
          <div>
            <article>
              <p className="eyebrow">Client clarification</p>
              <h2 id="questions" tabIndex={-1}>
                Priority questions
              </h2>
              {!d.gaps.length && <p>No open questions.</p>}
              {d.gaps.slice(0, 3).map((g, i) => (
                <section key={g.id}>
                  <h3>
                    <code>0{i + 1} </code>
                    {g.question}
                  </h3>
                  <p>{g.impact}</p>
                  {g.option_a && g.option_b && (
                    <details>
                      <summary>Possible impact — not approved</summary>
                      <p>{g.option_a}</p>
                      <p>{g.option_b}</p>
                    </details>
                  )}
                </section>
              ))}
              {!!d.gaps.length && (
                <>
                  <p>
                    Share only these questions and reasons for {linkDays}{" "}
                    {linkDays === 1 ? "day" : "days"}. Check for private details
                    first.
                  </p>
                  <button
                    className="primary w-full"
                    onClick={() =>
                      run(async () => {
                        const r = await api<{ token: string }>(
                          base + "/links",
                          {},
                        );
                        share(location.origin + "/#review=" + r.token);
                        copy(false);
                        await reload();
                      })
                    }
                  >
                    <Link2 />
                    Create review link
                  </button>
                </>
              )}
              {link && (
                <>
                  <input
                    readOnly
                    aria-label="Client link"
                    value={link}
                    onFocus={(e) => e.target.select()}
                  />
                  <div className="actions">
                    <button
                      onClick={() =>
                        run(async () => {
                          await navigator.clipboard.writeText(link);
                          copy(true);
                        })
                      }
                    >
                      <Copy />
                      {copied ? "Copied" : "Copy"}
                    </button>
                    <a
                      className="link"
                      href={link}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open review
                    </a>
                  </div>
                </>
              )}
              {w.links.map((l) => (
                <div className="line" key={l.id}>
                  <small>
                    {l.revoked ? "Revoked" : "Expiry"} ·{" "}
                    {date(l.revoked || l.expires)}
                  </small>
                  {!l.revoked && (
                    <button
                      onClick={() =>
                        run(async () => {
                          await api(
                            base + "/links/" + l.id,
                            undefined,
                            "DELETE",
                          );
                          share("");
                          await reload();
                        })
                      }
                    >
                      Revoke
                    </button>
                  )}
                </div>
              ))}
            </article>
            <p>Refresh after the client responds, then review their answers.</p>
            <button onClick={() => set(1)}>
              Review draft <ChevronRight />
            </button>
          </div>
        </div>
      )}
      {(tab === 1 || tab === 3) && (
        <div className="intake">
          {tab === 3 && (
            <article>
              <h2>Scope Change Radar</h2>
              {w.events
                .filter(
                  (e) => e.action === "Compared message" && e.detail.provider,
                )
                .sort((a, b) => b.created - a.created)
                .slice(0, 1)
                .map((e) => (
                  <small key={e.id}>
                    Last AI comparison · {String(e.detail.provider)} ·{" "}
                    {date(e.created)}
                  </small>
                ))}
              {!p.version ? (
                <p>Approve a version to compare a later message.</p>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const message = new FormData(e.currentTarget).get(
                      "message",
                    );
                    run(async () => {
                      setAttempt(undefined);
                      compare(true);
                      try {
                        const response = await fetch(
                          "/api" + base + "/changes?stream=true",
                          {
                            method: "POST",
                            headers: {
                              "X-Scope": "1",
                              "Content-Type": "application/json",
                            },
                            credentials: "same-origin",
                            redirect: "error",
                            body: JSON.stringify({
                              message,
                              revision: p.revision,
                            }),
                          },
                        );
                        await readProgress(response, setAttempt);
                        await reload();
                      } finally {
                        compare(false);
                      }
                    });
                  }}
                >
                  <label>
                    Later client message
                    <textarea name="message" required maxLength={2000} />
                  </label>
                  {sample && (
                    <button
                      type="button"
                      onClick={(e) => {
                        const area =
                          e.currentTarget.form?.querySelector("textarea");
                        if (!area) return;
                        const replace = () => {
                          area.value = sample.later;
                          area.focus();
                        };
                        if (!area.value) replace();
                        else
                          ask({
                            title: "Replace your message?",
                            detail:
                              "The sample follow-up will replace the text you entered. Your approved scope will stay unchanged.",
                            action: "Replace message",
                            accept: replace,
                          });
                      }}
                    >
                      Use sample follow-up
                    </button>
                  )}
                  {providers.length ? (
                    <p>
                      AI compares this message with the confirmed item titles in
                      v{p.version}. Each retry can send the same text to another
                      enabled model. Provider order: {providers.join(" → ")}.
                      Review each suggestion before changing the draft.
                    </p>
                  ) : (
                    <p>
                      Enable an AI provider in account settings to compare
                      changes.
                    </p>
                  )}
                  {comparing && attempt && <AttemptStatus attempt={attempt} />}
                  <button disabled={!providers.length} className="primary">
                    {comparing ? (
                      <span className="actions" role="status">
                        <LoaderCircle className="spin" />
                        Comparing against v{p.version}…
                      </span>
                    ) : (
                      <>Compare with v{p.version}</>
                    )}
                  </button>
                </form>
              )}
            </article>
          )}
          <h2>
            {tab === 3 ? "Proposed changes" : "Client responses and changes"}
          </h2>
          {!w.proposals.filter((r) => tab === 1 || !r.link).length && (
            <p>No responses or changes yet.</p>
          )}
          {w.proposals
            .filter((r) => tab === 1 || !r.link)
            .map((r) => (
              <article key={r.id}>
                <small>
                  {r.kind} · {r.state} · {r.version ? "v" + r.version : "Draft"}{" "}
                  · {date(r.created)}
                </small>
                <div className="sideBySide">
                  <div>
                    <small>
                      {r.link ? "Question" : "Approved v" + r.version}
                    </small>
                    <h3>{r.before || "No matching baseline item"}</h3>
                  </div>
                  <div>
                    <small>
                      {r.link ? "Client response" : "Later message"}
                    </small>
                    <h3>{r.after}</h3>
                  </div>
                </div>
                {r.state === "pending" && (
                  <div className="actions">
                    <button
                      onClick={() =>
                        change("/decisions/" + r.id, { accept: true })
                      }
                    >
                      {["Modified", "Contradictory"].includes(r.kind)
                        ? "Replace item in draft"
                        : "Accept into draft"}
                    </button>
                    {["Modified", "Contradictory"].includes(r.kind) && (
                      <button
                        onClick={() =>
                          change("/decisions/" + r.id, {
                            accept: true,
                            as_addition: true,
                          })
                        }
                      >
                        Keep both as separate items
                      </button>
                    )}
                    <button
                      onClick={() =>
                        change("/decisions/" + r.id, { accept: false })
                      }
                    >
                      Reject
                    </button>
                  </div>
                )}
              </article>
            ))}
          {tab === 1 && (
            <article>
              <h2>Approve version {p.version + 1}</h2>
              <p>
                Only checked items become confirmed. Unchecked items and{" "}
                {d.gaps.length} open questions remain outside approval.
              </p>
              <ApprovalSelection
                key={p.revision}
                items={active}
                versions={w.versions}
                pending={!!pending.length}
                submit={(confirmed) =>
                  run(async () => {
                    await api(base + "/versions", {
                      confirmed,
                      revision: p.revision,
                      explicit: true,
                    });
                    await reload();
                    set(2);
                  })
                }
              >
                {active.map((x) => (
                  <section key={x.id}>
                    <Status x={x} />
                    <label className="check">
                      <input
                        type="checkbox"
                        name="item"
                        value={x.id}
                        disabled={x.status === "CONFLICTING"}
                        defaultChecked={
                          x.status !== "CONFLICTING" &&
                          w.versions[0]?.snapshot.items.some(
                            (y) => y.id === x.id && y.approval === "CONFIRMED",
                          )
                        }
                      />
                      {x.title}
                    </label>
                    <Evidence x={x} w={w} />
                  </section>
                ))}
              </ApprovalSelection>
            </article>
          )}
        </div>
      )}
      {tab === 2 && (
        <div className="intake">
          <h2>Approved versions</h2>
          {!w.versions.length && <p>No approvals yet.</p>}
          {w.versions.map((v, index) => (
            <article key={v.number}>
              <header>
                <h2>Version {v.number}</h2>
                <FileDownload
                  className="primary"
                  path={base + "/versions/" + v.number + "/pdf"}
                  filename={"ScopeSignal-v" + v.number + ".pdf"}
                >
                  <Download /> Export PDF
                </FileDownload>
              </header>
              <p>
                Approved by {v.actor} · {date(v.created)}
              </p>
              {w.versions[index + 1] && (
                <Comparison
                  previous={w.versions[index + 1]}
                  next={v.snapshot.items.filter(
                    (i) => i.approval === "CONFIRMED",
                  )}
                />
              )}
              {v.snapshot.items.map((x) => (
                <section key={x.id}>
                  <Status x={x} />
                  <h3>{x.title}</h3>
                  <Evidence x={x} w={w} through={v.number} />
                </section>
              ))}
              {v.snapshot.gaps.map((g) => (
                <p key={g.id}>Open · {g.question}</p>
              ))}
            </article>
          ))}
          <h2>Decision history</h2>
          {w.events.map((e) => (
            <details key={e.id} className="box">
              <summary>
                {e.action} · {date(e.created)}
              </summary>
              <p>{e.actor}</p>
              {Object.entries(e.detail).map(([k, v]) => (
                <p key={k}>
                  {k} · {String(v)}
                </p>
              ))}
            </details>
          ))}
        </div>
      )}
    </>
  );
}
