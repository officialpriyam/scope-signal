"use client";
import Link from "next/link";
import { Brand } from "./landing";
import { Theme } from "./theme";
import { ArrowRight, RefreshCw, ShieldAlert } from "lucide-react";

const messages: Record<number, [string, string]> = {
  401: [
    "Please sign in again",
    "Your session has ended or changed. Sign in to reopen your workspace.",
  ],
  403: [
    "Access denied",
    "This action is unavailable to your account. Check which account you’re using.",
  ],
  404: [
    "Page unavailable",
    "The address may be incorrect, or the project may be private or no longer available.",
  ],
  410: [
    "Review link unavailable",
    "This link has expired, was revoked or is incomplete. Ask the project owner for a new link.",
  ],
  429: [
    "Please slow down",
    "Too many requests arrived in a short time. Wait a minute before trying again.",
  ],
  500: [
    "Something went wrong",
    "We couldn’t open this page. Try again or return to the home page.",
  ],
  503: [
    "Unable to connect",
    "Check your connection and retry. Your workspace may be temporarily unavailable.",
  ],
};
export function Status({ code, retry }: { code: number; retry?: () => void }) {
  const [heading, description] = messages[code] ?? messages[500];
  return (
    <main className="statusPage">
      <header>
        <Link href="/">
          <Brand />
        </Link>
        <Theme />
      </header>
      <article>
        <p className="eyebrow">
          <ShieldAlert /> ScopeSignal · {code}
        </p>
        <h1>{heading}</h1>
        <p>{description}</p>
        <div className="actions">
          {retry ? (
            <button className="primary" onClick={retry}>
              <RefreshCw />
              Try again
            </button>
          ) : (
            code !== 410 && (
              <Link
                className="primary"
                href={
                  code === 401 || code === 403 ? "/?auth=login" : "/?dashboard"
                }
              >
                {code === 401 || code === 403 ? "Sign in" : "Dashboard"}{" "}
                <ArrowRight />
              </Link>
            )
          )}
          <Link className="link" href="/">
            Back to home
          </Link>
        </div>
      </article>
    </main>
  );
}
