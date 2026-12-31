"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useRef, useEffect, useState, useCallback } from "react";
import {
  ArrowRight,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  BookOpen,
  FolderOpen,
  Plus,
  LogOut,
  FileText,
  LockKeyhole,
  RefreshCw,
  Paperclip,
  Check,
  ScanLine,
} from "lucide-react";
import { api, Home, Work, Run, Question } from "./model";
import { Settings as Gear } from "lucide-react";
import { Agreement, Gate, Settings, Legal, termsVersion } from "./account";
import { ConsentRequired } from "./model";
import Loading from "./loading";
import { Skeleton } from "./skeleton";
import { Status } from "./status";
import { RequestError } from "./model";
import Desk from "./desk";

import { Brand, Landing } from "./landing";
import { Dashboard, Library } from "./dashboard";
import { Theme } from "./theme";
import { MotionToggle } from "./motion";
import samples from "../backend/samples.json";
import Progress, { analyse, Stage, Attempt } from "./progress";

function Access({ run }: { run: Run }) {
  const query = useSearchParams();
  const sampleKey = useSearchParams().get("sample");
  const [join, set] = useState(useSearchParams().get("auth") === "register");
  return (
    <div className="access">
      <section>
        <header>
          <Link href="/">
            <Brand />
          </Link>
          <Theme />
        </header>
        <div>
          <p className="eyebrow">Project workspace</p>
          <h1>{join ? "Create your account" : "Welcome back"}</h1>
          <p>
            {join
              ? "Start with a sample café brief or bring your own request."
              : "Sign in to review your project briefs."}
          </p>
          {query.has("changed") && (
            <p role="status">Password updated. Sign in again.</p>
          )}
          {query.has("deleted") && <p role="status">Account deleted.</p>}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const body = Object.fromEntries(new FormData(e.currentTarget));
              run(async () => {
                await api("/auth/" + (join ? "register" : "login"), body);
                location.replace(
                  location.origin +
                    (sampleKey
                      ? "/?project=new&sample=" + encodeURIComponent(sampleKey)
                      : query.has("new")
                        ? "/?project=new"
                        : "/?dashboard"),
                );
              });
            }}
          >
            <label>
              Email address
              <input
                name="email"
                type="email"
                placeholder="you@studio.com"
                required
                autoComplete="email"
              />
            </label>
            <label>
              Password
              <input
                name="password"
                type="password"
                minLength={12}
                maxLength={128}
                placeholder="At least 12 characters"
                required
                autoComplete={join ? "new-password" : "current-password"}
              />
            </label>

            <button className="primary w-full">
              {join ? "Create account" : "Sign in"}
              <ArrowRight />
            </button>
          </form>
          <p className="text-center">
            {join ? "Already registered?" : "New to ScopeSignal?"}{" "}
            <button className="link" onClick={() => set(!join)}>
              {join ? "Sign in" : "Create account"}
            </button>
          </p>
        </div>
        <small>
          <LockKeyhole /> Private workspace
        </small>
      </section>
      <section className="illustration">
        <div>
          <div className="eyebrow">Fictional request</div>
          <blockquote>
            “{(samples.find((s) => s.key === sampleKey) ?? samples[0]).request}”
          </blockquote>
          <p>
            AI finds candidate requirements. Check the exact quotes, ask the
            client and choose what to approve.
          </p>
        </div>
        <h2>From vague request to verified project scope.</h2>
      </section>
    </div>
  );
}
function Review({ token, run }: { token: string; run: Run }) {
  const [agreed, setAgreed] = useState(false);
  const [info, set] = useState<{
    name: string;
    questions: Question[];
  } | null>();
  const [done, save] = useState<Record<string, string>>({});
  useEffect(() => {
    run(async () => {
      try {
        set(await api("/review", { token }));
      } catch (error) {
        set(null);
        throw error;
      }
    });
  }, [token, run]);
  return (
    <main className="public">
      <header>
        <Brand />
        <Theme />
      </header>
      <p className="eyebrow">Client review</p>
      {info ? (
        <h1>{info.name}</h1>
      ) : info === null ? (
        <button onClick={() => location.reload()}>Retry review</button>
      ) : (
        <Skeleton view="review" />
      )}
      {info && (
        <p>
          {info.questions.length
            ? "Your responses go to the project owner for review. You can revise them until reviewed."
            : "No questions remain on this link."}
        </p>
      )}
      {info?.questions.length ? <Agreement onChange={setAgreed} /> : null}
      {info?.questions.map((q, i) => (
        <article key={q.id}>
          <small>
            Question {i + 1} of {info.questions.length}
          </small>
          <h3>{q.question}</h3>
          <p>{q.impact}</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const kind = (
                (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement
              ).value;
              const value = new FormData(e.currentTarget).get("value");
              run(async () => {
                await api("/review/replies", {
                  token,
                  terms: termsVersion,
                  target: q.id,
                  kind,
                  value,
                });
                save((d) => ({ ...d, [q.id]: kind }));
              });
            }}
          >
            <textarea
              name="value"
              aria-label={q.question}
              placeholder="Your answer"
              required
              maxLength={500}
            />
            <div className="actions">
              <button disabled={!agreed} value="Answer" className="primary">
                Send answer
              </button>
              <button disabled={!agreed} value="Not decided" formNoValidate>
                Not decided
              </button>
              <button disabled={!agreed} value="Skip" formNoValidate>
                Skip
              </button>
            </div>
            {done[q.id] && (
              <small role="status">
                <Check />
                {done[q.id]} recorded
              </small>
            )}
          </form>
        </article>
      ))}
    </main>
  );
}

function Intake({ home, w, run }: { home: Home; w?: Work; run: Run }) {
  const query = useSearchParams();
  const example = samples.find(
    (s) => s.key === (w ? w.project.sample_key : query.get("sample")),
  );

  const [attempt, setAttempt] = useState<Attempt>();
  const [stage, show] = useState<Stage | null>(null);
  const [draftText, write] = useState(example?.request || "");
  const created = useRef("");
  const [upload, set] = useState(false);
  return (
    <div className="intake">
      <p className="eyebrow">{example ? "Sample project" : "Project intake"}</p>
      {stage && <Progress stage={stage} attempt={attempt} />}
      <h1>{w?.project.name || "New project"}</h1>
      {example ? (
        <div className="hint">
          <BookOpen />
          <span>
            <strong>{example.topic} · Sample data</strong>
            <br />
            {example.check}
          </span>
        </div>
      ) : (
        !w && (
          <Link className="link libraryLink" href="/?samples">
            <BookOpen />
            Pick a sample request
          </Link>
        )
      )}
      <p>
        Start with the client’s original words. You’ll review each claim against
        its source.
      </p>
      <article>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const fields = new FormData(e.currentTarget);
            const file = upload
              ? (fields.get("file") as File)
              : new File([String(fields.get("text"))], "Request.txt", {
                  type: "text/plain",
                });
            run(async () => {
              if (file.size > home.limit || !file.size)
                throw Error("Check file size.");

              setAttempt(undefined);
              show("preparing");
              try {
                const id =
                  w?.project.id ||
                  created.current ||
                  (
                    await api<{ id: string }>("/projects", {
                      name: fields.get("name"),
                      brief: fields.get("brief"),
                      sample_key: example?.key,
                    })
                  ).id;
                created.current = id;
                await analyse(id, file, show, setAttempt);
                location.replace(location.origin + "/?project=" + id);
              } catch (err) {
                show(null);
                throw err;
              }
            });
          }}
        >
          {!w && (
            <div className="grid sm:grid-cols-2 gap-4">
              <label>
                Project name
                <input
                  name="name"
                  defaultValue={example?.name}
                  placeholder="e.g. Studio website"
                  required
                  maxLength={100}
                />
              </label>
              <label>
                Brief type
                <select name="brief">
                  <option>Software / web</option>
                </select>
              </label>
            </div>
          )}
          <div className="actions">
            <button
              type="button"
              aria-pressed={!upload}
              onClick={() => set(false)}
            >
              <FileText />
              Paste text
            </button>
            <button
              type="button"
              aria-pressed={upload}
              onClick={() => set(true)}
            >
              <Paperclip />
              Upload file
            </button>
          </div>
          <p>
            PDF (up to {home.pages} pages), DOCX or UTF-8 TXT ·{" "}
            {home.limit / 1048576} MB · {home.length.toLocaleString()}{" "}
            characters
          </p>
          {upload ? (
            <label>
              Source document
              <input
                name="file"
                type="file"
                accept=".txt,.pdf,.docx"
                required
              />
            </label>
          ) : (
            <label>
              Client request
              <textarea
                name="text"
                required
                rows={7}
                maxLength={home.length}
                value={draftText}
                onChange={(e) => write(e.target.value)}
                placeholder="Paste the original email, message or brief…"
              />
            </label>
          )}
          {home.live ? (
            <p>
              If a model fails, the next enabled model can receive the same
              extracted text. Provider order: {home.providers.join(" → ")}.{" "}
              <Link className="link" href="/?settings">
                Manage backups
              </Link>
            </p>
          ) : (
            <p role="status">
              Analysis requires a configured AI provider.{" "}
              <Link className="link" href="/?settings">
                Check provider settings
              </Link>
            </p>
          )}
          <button disabled={!home.live} className="primary">
            <ScanLine />
            Analyse request
          </button>
        </form>
      </article>
    </div>
  );
}

export default function App() {
  return (
    <Suspense fallback={<Loading />}>
      <Route />
    </Suspense>
  );
}
function Route() {
  const query = useSearchParams();
  return <Page key={query.toString()} />;
}
function Page() {
  const query = useSearchParams();
  const [compact, setCompact] = useState(false);
  const toggleLabel = compact ? "Expand sidebar" : "Collapse sidebar";
  const [landing, setLanding] = useState<boolean>();
  const [failureCode, fail] = useState(0);
  const [needsConsent, gate] = useState(false);
  const [home, setHome] = useState<Home | null>(),
    [work, setWork] = useState<Work>(),
    [route, setRoute] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const run = useCallback<Run>(async (job) => {
    setBusy(true);
    setError("");
    try {
      await job();
    } catch (e) {
      if (e instanceof RequestError && [404, 410].includes(e.status)) {
        fail(e.status);
        return;
      }
      setError(
        e instanceof TypeError
          ? "Connection interrupted. Check your connection and retry."
          : e instanceof Error
            ? e.message
            : "Try again.",
      );
    } finally {
      setBusy(false);
    }
  }, []);
  useEffect(() => {
    if (!home && !needsConsent) return;
    function expired() {
      fail(401);
      setHome(null);
      setWork(undefined);
    }
    async function check() {
      if (document.visibilityState !== "visible") return;
      try {
        const active = await api<{ owner_id: string }>("/session");
        if (home && active.owner_id !== home.owner_id) expired();
      } catch (e) {
        if (e instanceof RequestError && e.status === 401) expired();
      }
    }
    let channel: BroadcastChannel | undefined;
    try {
      channel = new BroadcastChannel("scope-session");
      channel.onmessage = expired;
    } catch {
      /* A session check also runs on focus. */
    }
    window.addEventListener("scope-session-ended", expired);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("pageshow", check);
    const timer = setInterval(check, 120000);
    return () => {
      window.removeEventListener("scope-session-ended", expired);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pageshow", check);
      channel?.close();
      clearInterval(timer);
    };
  }, [home, needsConsent]);
  const reload = useCallback(async () => {
    if (new URLSearchParams(location.search).has("legal")) return;
    const id = new URLSearchParams(location.search).get("project") || "";
    setRoute(id);
    if (location.hash.startsWith("#review=")) {
      setRoute(location.hash);
      return;
    }
    const params = new URLSearchParams(location.search);
    if (
      params.has("tour") ||
      !["auth", "settings", "samples", "projects", "dashboard", "project"].some(
        (key) => params.has(key),
      )
    ) {
      const session = await api<{ signed: boolean }>("/session").catch(
        () => null,
      );
      setLanding(!!session?.signed);
      return;
    }
    const h = await api<Home>("/projects").catch((error) => {
      if (error instanceof ConsentRequired) {
        gate(true);
        return null;
      }
      if (error instanceof RequestError && [403, 429].includes(error.status)) {
        fail(error.status);
        return null;
      }
      throw error;
    });
    try {
      if (h && id && id !== "new")
        setWork(await api("/projects/" + encodeURIComponent(id)));
    } finally {
      setHome(h);
    }
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        setCompact(window.localStorage.getItem("scope-sidebar") === "compact");
      } catch {
        // Keep the expanded default when the browser blocks storage.
      }
      void run(reload);
    }, 0);
    return () => clearTimeout(timer);
  }, [run, reload]);
  if (failureCode)
    return (
      <Status
        code={failureCode}
        retry={failureCode === 429 ? () => location.reload() : undefined}
      />
    );
  if (
    query.has("legal") &&
    !["terms", "privacy"].includes(query.get("legal") || "")
  )
    return <Status code={404} />;
  return (
    <>
      {error && !needsConsent && (
        <div role="alert">
          {error}
          {home !== undefined || route.startsWith("#review=") ? (
            <button onClick={() => setError("")}>Dismiss</button>
          ) : null}
        </div>
      )}
      {busy && home !== undefined && (
        <div role="status" className="busy">
          Working…
        </div>
      )}
      <fieldset disabled={busy}>
        {query.has("legal") ? (
          <Legal privacy={query.get("legal") === "privacy"} />
        ) : needsConsent ? (
          <Gate run={run} error={error} />
        ) : route.startsWith("#review=") ? (
          <Review token={route.slice(8)} run={run} />
        ) : landing !== undefined ? (
          <Landing signed={landing} />
        ) : home === undefined ? (
          error ? (
            <Status code={503} retry={() => run(reload)} />
          ) : (
            <Skeleton
              view={
                query.has("auth")
                  ? "auth"
                  : [
                        "dashboard",
                        "project",
                        "projects",
                        "settings",
                        "samples",
                      ].some((key) => query.has(key))
                    ? "workspace"
                    : "landing"
              }
            />
          )
        ) : !home && query.has("samples") ? (
          <main className="guestLibrary">
            <header>
              <Link href="/">
                <Brand />
              </Link>
              <Theme />
            </header>
            <Library signed={false} />
          </main>
        ) : !home ? (
          <Access run={run} />
        ) : (
          <div className="shell" data-compact={compact}>
            <aside id="workspace-sidebar" aria-label="Workspace navigation">
              <Link
                href="/"
                className="homeLogo"
                aria-label="ScopeSignal tour"
                title="ScopeSignal tour"
              >
                <Brand />
              </Link>
              <div className="sections">
                <Link
                  className={
                    !route &&
                    !query.has("projects") &&
                    !query.has("samples") &&
                    !query.has("settings")
                      ? "nav"
                      : ""
                  }
                  href="/?dashboard"
                >
                  <LayoutDashboard />
                  <span className="navLabel">Dashboard</span>
                </Link>
                <Link
                  className={
                    query.has("projects") || (route && route !== "new")
                      ? "nav"
                      : ""
                  }
                  href="/?projects"
                >
                  <FolderOpen />
                  <span className="navLabel">Projects</span>
                </Link>
                <Link
                  className={query.has("samples") ? "nav" : ""}
                  href="/?samples"
                >
                  <BookOpen />
                  <span className="navLabel">Samples</span>
                </Link>
                <Link
                  className={route === "new" ? "nav" : ""}
                  href="/?project=new"
                >
                  <Plus />
                  <span className="navLabel">New project</span>
                </Link>
              </div>
              <div className="account">
                <small>{home.display_name || home.email}</small>
                {home.organization && <small>{home.organization}</small>}
                <button
                  className="link"
                  onClick={() =>
                    run(async () => {
                      await api("/logout", {});
                      location.replace(location.origin);
                    })
                  }
                >
                  <LogOut />
                  <span className="navLabel">Sign out</span>
                </button>
              </div>
            </aside>
            <div className="min-w-0">
              <header className="bar">
                <button
                  className="sidebarToggle"
                  type="button"
                  aria-controls="workspace-sidebar"
                  aria-expanded={!compact}
                  aria-label={toggleLabel}
                  title={toggleLabel}
                  onClick={() => {
                    setCompact(!compact);
                    try {
                      localStorage.setItem(
                        "scope-sidebar",
                        compact ? "full" : "compact",
                      );
                    } catch {}
                  }}
                >
                  {compact ? <PanelLeftOpen /> : <PanelLeftClose />}
                </button>
                <Link href={route ? "/?projects" : "/?dashboard"}>
                  {route ? "Projects" : "Workspace"}
                </Link>
                {route && (
                  <>
                    {" "}
                    / <strong>{work?.project.name || "Intake"}</strong>
                  </>
                )}
                <button
                  className="ml-auto"
                  aria-label="Refresh"
                  onClick={() =>
                    query.has("settings") ? location.reload() : run(reload)
                  }
                >
                  <RefreshCw className={busy ? "refreshing" : undefined} />
                  {busy ? "Refreshing…" : "Refresh"}
                </button>
                <MotionToggle />
                <Theme />
                <Link
                  href="/?settings"
                  aria-label="Account settings"
                  title="Account settings"
                  className="gear"
                  aria-current={query.has("settings") ? "page" : undefined}
                >
                  <Gear />
                </Link>
              </header>
              <main>
                {query.has("settings") ? (
                  <Settings run={run} reload={reload} />
                ) : query.has("samples") ? (
                  <Library signed />
                ) : !route ? (
                  <Dashboard
                    all={query.has("projects")}
                    home={home}
                    run={run}
                    reload={reload}
                  />
                ) : route === "new" || (work && !work.project.draft.items) ? (
                  <Intake home={home} w={work} run={run} />
                ) : work ? (
                  <Desk
                    providers={home.providers}
                    linkDays={home.link_days}
                    w={work}
                    run={run}
                    reload={reload}
                  />
                ) : (
                  <p>Project unavailable. Return to Projects or refresh.</p>
                )}
              </main>
            </div>
          </div>
        )}
      </fieldset>
    </>
  );
}
