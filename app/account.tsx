import { useConfirmation } from "./confirm";
import Link from "next/link";
import { Skeleton } from "./skeleton";
import { useEffect, useState, useRef } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Monitor,
  Trash2,
  UserRound,
  Link2,
  Cloud,
  FileCheck2,
} from "lucide-react";
import { api, date, Run } from "./model";
import { Brand } from "./landing";
import { Theme } from "./theme";
import { MotionToggle } from "./motion";

export const termsVersion = "1.1";
export function Agreement({
  onChange,
}: {
  onChange?: (checked: boolean) => void;
}) {
  return (
    <label className="check agreement">
      <input
        type="checkbox"
        name="terms"
        value={termsVersion}
        required
        onChange={(e) => onChange?.(e.target.checked)}
      />
      <span>
        I accept the{" "}
        <Link href="/?legal=terms" target="_blank" rel="noreferrer">
          Terms of Use
        </Link>{" "}
        and acknowledge the{" "}
        <Link href="/?legal=privacy" target="_blank" rel="noreferrer">
          Privacy Notice
        </Link>
        .
      </span>
    </label>
  );
}
export function Legal({ privacy }: { privacy: boolean }) {
  return (
    <main className="policy">
      <header>
        <Link href="/">
          <Brand />
        </Link>
        <Theme />
      </header>
      <article>
        <p className="eyebrow">ScopeSignal · Version {termsVersion}</p>
        <h1>{privacy ? "Privacy Notice" : "Terms of Use"}</h1>
        {privacy ? (
          <>
            <h2>Information stored</h2>
            <p>
              We store your account email, password hash, profile, consent,
              preferences and sessions, along with uploaded files, parsed text,
              briefs, answers and decision history. This lets us run the
              workspace, restrict access and keep approval records. A session
              cookie keeps you signed in for up to 12 hours. Your theme
              preference is saved in this browser.
            </p>
            <h2>AI processing</h2>
            <p>
              Live analysis sends extracted text, source identifiers and
              location labels to the enabled models. OpenRouter and its model
              provider, Sarvam and NVIDIA can each receive the same text if
              earlier attempts time out, fail, or return unusable evidence. You
              control Sarvam and NVIDIA access in settings. NVIDIA is off by
              default. Change Radar sends the later message and confirmed item
              titles, which may include accepted answers, to the same providers.
              Browsing samples does not send them for analysis.
            </p>
            <p>
              Providers may process or retain requests under their own policies.
              See{" "}
              <a href="https://openrouter.ai/privacy" rel="noreferrer">
                OpenRouter
              </a>{" "}
              and{" "}
              <a href="https://www.sarvam.ai/privacy-policy" rel="noreferrer">
                Sarvam
              </a>{" "}
              and{" "}
              <a
                href="https://www.nvidia.com/en-us/about-nvidia/privacy-policy/"
                rel="noreferrer"
              >
                NVIDIA
              </a>
              . Do not include secrets or unnecessary personal information in
              requests.
            </p>
            <h2>Client reviews</h2>
            <p>
              Anyone holding a valid review link can see the project name and
              shared questions and reasons. Responses and acceptance records go
              to the project owner. Guests should contact the person who sent
              the link about corrections or deletion.
            </p>
            <h2>Retention and deletion</h2>
            <p>
              Project records remain until the owner deletes the project or
              account. Deleting an account removes the account, sessions,
              projects, original files, responses, links, versions and audit
              history from the active database. It cannot recall downloads or
              erase provider records or separate backups. Contact the workspace
              operator for questions about those copies.
            </p>
          </>
        ) : (
          <>
            <h2>Using the workspace</h2>
            <p>
              Use ScopeSignal only for projects you are authorised to manage.
              Keep your login and review links private. Do not access other
              people’s projects, disrupt the service, or submit unlawful content
              or sensitive credentials.
            </p>
            <h2>Your materials</h2>
            <p>
              You retain your rights in the material you provide. Only submit
              content you have permission to store, share and process with the
              providers described in the Privacy Notice. Use fictional data when
              testing. Review questions for confidential details before sharing.
            </p>
            <h2>Human review and approval</h2>
            <p>
              AI can miss information or make mistakes. Check excerpts against
              the original source and verify decisions with your client. Only
              the project owner approves a version. Replies do not create an
              approval. A brief is a project record and does not replace a
              contract or legal advice.
            </p>
            <h2>Service and closure</h2>
            <p>
              This is a demonstration service. Availability and model results
              vary. Keep copies of important approved briefs. You can stop using
              the service and delete your account in settings. A new version of
              these terms will require another acceptance before workspace
              access.
            </p>
          </>
        )}
        <Link
          className="link"
          href={privacy ? "/?legal=terms" : "/?legal=privacy"}
        >
          {privacy ? "Read Terms of Use" : "Read Privacy Notice"}
        </Link>
      </article>
      <Link className="link" href="/">
        <ArrowLeft />
        Back to ScopeSignal
      </Link>
    </main>
  );
}
export function Gate({ run, error }: { run: Run; error: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const panel = dialog.current;
    panel?.showModal();
    return () => panel?.close();
  }, []);
  return (
    <main className="consentDashboard">
      <header>
        <Brand />
        <Theme />
      </header>
      <div className="workspaceTitle">
        <h1>Dashboard</h1>
      </div>
      <dialog
        className="termsDialog"
        ref={dialog}
        aria-labelledby="terms-title"
        onCancel={(e) => {
          e.preventDefault();
          location.replace("/");
        }}
      >
        <div className="settingLine">
          <Brand />
          <Theme />
        </div>
        <h2 id="terms-title">Before you get started</h2>
        <p>
          Your workspace stores project files and decisions. AI analysis can
          send request text, later messages and approved item titles to
          OpenRouter and its model provider, Sarvam or NVIDIA. You control
          backup access in settings.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              await api("/account/terms", { terms: termsVersion });
              location.reload();
            });
          }}
        >
          <Agreement />
          <button className="primary w-full">Accept and continue</button>
        </form>
        <div className="consentLinks">
          <Link href="/" className="link">
            Back to home
          </Link>
          <button
            className="link"
            onClick={() =>
              run(async () => {
                await api("/logout", {});
                location.replace("/");
              })
            }
          >
            Sign out
          </button>
        </div>
        <details>
          <summary>Delete account without accepting</summary>
          <Removal run={run} />
        </details>
        {error && <p role="alert">{error}</p>}
      </dialog>
    </main>
  );
}

function Removal({ run }: { run: Run }) {
  const [open, set] = useState(false);
  return (
    <article className="danger">
      <h2>
        <Trash2 />
        Delete account
      </h2>
      <p>
        Permanently remove your account and every project, source file, client
        response, approval, review link, session and audit record from this
        workspace. Download any PDFs you want to keep first.
      </p>
      {!open ? (
        <button type="button" onClick={() => set(true)}>
          Delete account…
        </button>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const body = Object.fromEntries(new FormData(e.currentTarget));
            run(async () => {
              await api("/account", body, "DELETE");
              try {
                localStorage.removeItem("scope-theme");
              } catch {}
              location.replace("/?auth=login&deleted");
            });
          }}
        >
          <p>
            This cannot be undone. External backups, provider records and
            previously downloaded files are outside this deletion.
          </p>
          <label>
            Current password
            <input
              name="password"
              required
              type="password"
              autoComplete="current-password"
            />
          </label>
          <label>
            Type DELETE to confirm
            <input
              name="confirm"
              autoComplete="off"
              required
              pattern="DELETE"
            />
          </label>
          <div className="actions">
            <button className="erase">Permanently delete my account</button>
            <button type="button" onClick={() => set(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </article>
  );
}
type Account = {
  display_name: string;
  organization: string;
  email: string;
  created: number;
  terms_version: string;
  accepted_at: number;
  link_days: number;
  nvidia: boolean;
  allow_nvidia: boolean;
  allow_sarvam: boolean;
  openrouter: boolean;
  sarvam: boolean;
  sessions: number;
  active_links: number;
};
export function Settings({
  run,
  reload,
}: {
  run: Run;
  reload: () => Promise<void>;
}) {
  const [ask, confirmation] = useConfirmation();
  const [a, set] = useState<Account | null>(),
    [notice, say] = useState("");
  useEffect(() => {
    run(async () => {
      try {
        set(await api<Account>("/account"));
      } catch (error) {
        set(null);
        throw error;
      }
    });
  }, [run]);
  if (a === null)
    return <button onClick={() => location.reload()}>Retry account</button>;
  if (!a) return <Skeleton view="account" />;
  function refresh(message: string) {
    return async () => {
      set(await api<Account>("/account"));
      await reload();
      say(message);
    };
  }
  const revoke = (kind: "sessions" | "links") =>
    run(async () => {
      say("");
      await api("/account/" + kind, undefined, "DELETE");
      await refresh(
        kind === "sessions"
          ? "Other sessions signed out."
          : "All review links revoked.",
      )();
    });
  return (
    <div className="settings">
      {confirmation}
      <div className="workspaceTitle">
        <p className="eyebrow">Your workspace</p>
        <h1>Account settings</h1>
        <p>
          {a.email} · Joined {date(a.created)}
        </p>
      </div>
      {notice && (
        <div className="notice" role="status">
          <CheckCircle2 />
          {notice}
          <button className="link" onClick={() => say("")}>
            Dismiss
          </button>
        </div>
      )}
      <div className="settingsGrid">
        <div>
          <article>
            <h2>
              <UserRound />
              Profile & preferences
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                run(async () => {
                  say("");
                  await api(
                    "/account",
                    {
                      display_name: f.get("display_name"),
                      organization: f.get("organization"),
                      link_days: Number(f.get("link_days")),
                      allow_sarvam: f.has("allow_sarvam"),
                      allow_nvidia: f.has("allow_nvidia"),
                    },
                    "PATCH",
                  );
                  await refresh("Preferences saved.")();
                });
              }}
            >
              <label>
                Display name
                <input
                  name="display_name"
                  defaultValue={a.display_name}
                  maxLength={70}
                  autoComplete="name"
                  placeholder="Your name"
                />
              </label>
              <label>
                Organisation
                <input
                  name="organization"
                  defaultValue={a.organization}
                  maxLength={100}
                  autoComplete="organization"
                  placeholder="Studio or company"
                />
              </label>
              <label>
                New review links expire after
                <select name="link_days" defaultValue={a.link_days}>
                  {[1, 3, 7, 14].map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? "day" : "days"}
                    </option>
                  ))}
                </select>
              </label>
              <div>
                <h3>
                  <Cloud />
                  AI processing
                </h3>
                <small>
                  OpenRouter {a.openrouter ? "configured" : "not configured"} ·
                  Sarvam {a.sarvam ? "configured" : "not configured"} · NVIDIA{" "}
                  {a.nvidia ? "configured" : "not configured"}
                </small>
                <label className="check">
                  <input
                    type="checkbox"
                    name="allow_sarvam"
                    defaultChecked={a.allow_sarvam}
                  />
                  Allow Sarvam processing
                </label>
                <p>
                  Enabled providers can receive the same input if another model
                  fails or returns unverifiable evidence. Changes apply to
                  future requests.
                </p>
                <label className="check">
                  <input
                    type="checkbox"
                    name="allow_nvidia"
                    defaultChecked={a.allow_nvidia}
                  />
                  Allow NVIDIA processing
                </label>
                <p>
                  Allow Nemotron 3.5 Super and Lightning to process extracted
                  client text or follow-up messages and approved titles. NVIDIA
                  runs after other enabled providers.
                </p>
              </div>
              <button className="primary">Save preferences</button>
            </form>
          </article>
          <article>
            <h2>
              <KeyRound />
              Change password
            </h2>
            <p>Changing your password signs you out on every device.</p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                run(async () => {
                  if (f.get("repeat") !== f.get("new_password"))
                    throw Error("The new passwords don’t match.");
                  await api("/account/password", {
                    password: f.get("password"),
                    new_password: f.get("new_password"),
                  });
                  location.replace("/?auth=login&changed");
                });
              }}
            >
              <label>
                Current password
                <input
                  type="password"
                  name="password"
                  autoComplete="current-password"
                  required
                />
              </label>
              <label>
                New password
                <input
                  type="password"
                  name="new_password"
                  minLength={12}
                  maxLength={128}
                  placeholder="At least 12 characters"
                  required
                  autoComplete="new-password"
                />
              </label>
              <label>
                Repeat new password
                <input
                  type="password"
                  name="repeat"
                  required
                  autoComplete="new-password"
                />
              </label>
              <button>Update password</button>
            </form>
          </article>
        </div>
        <div>
          <article>
            <h2>
              <Monitor />
              Access & appearance
            </h2>
            <div className="settingLine">
              Motion <MotionToggle />
            </div>
            <div className="settingLine">
              Light or dark theme
              <Theme />
            </div>
            <p>
              {a.sessions} active {a.sessions === 1 ? "session" : "sessions"},
              including this one.
            </p>
            {a.sessions > 1 && (
              <button onClick={() => revoke("sessions")}>
                Sign out other sessions
              </button>
            )}
          </article>
          <article>
            <h2>
              <Link2 />
              Client access
            </h2>
            <p>
              {a.active_links} active review{" "}
              {a.active_links === 1 ? "link" : "links"} across your projects.
            </p>
            {a.active_links > 0 && (
              <button
                onClick={() =>
                  ask({
                    title: "Revoke all review links?",
                    detail:
                      "Clients will lose access to every active link across your projects. Existing answers will stay in your workspace.",
                    action: "Revoke links",
                    accept: () => revoke("links"),
                  })
                }
              >
                Revoke all review links
              </button>
            )}
          </article>
          <article>
            <h2>
              <FileCheck2 />
              Terms & privacy
            </h2>
            <p>
              Accepted version {a.terms_version} on {date(a.accepted_at)}.
            </p>
            <div className="actions">
              <Link className="link" href="/?legal=terms">
                Terms of Use
              </Link>
              <Link className="link" href="/?legal=privacy">
                Privacy Notice
              </Link>
            </div>
          </article>
          <Removal run={run} />
        </div>
      </div>
    </div>
  );
}
