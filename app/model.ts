export type Item = {
  id: string;
  title: string;
  status: string;
  approval: string;
  reason: string;
  location: string;
  part: number;
  source: string;
  start: number;
  end: number;
  quote: string;
  kind: string;
};
export type Question = {
  id: string;
  question: string;
  impact: string;
  option_a?: string | null;
  option_b?: string | null;
  related: number;
  decision: string;
};
export type Draft = { items: Item[]; gaps: Question[]; file: string };
export type Project = {
  id: string;
  sample: boolean;
  sample_key: string | null;
  pinned: boolean;
  name: string;
  version: number;
  updated: number;
  draft: Draft;
  revision: number;
};
export class ConsentRequired extends Error {}
export type Home = {
  owner_id: string;
  providers: string[];
  display_name: string;
  organization: string;
  link_days: number;
  projects: (Omit<Project, "draft" | "revision"> & {
    pending: number;
    questions: number;
    ready: boolean;
  })[];
  sample: string;
  email: string;
  live: boolean;
  limit: number;
  pages: number;
  length: number;
};
export type Work = {
  project: Project;
  sources: {
    name: string;
    provider: string;
    parts: { label: string; text: string }[];
    id: string;
    created: number;
    size: number;
  }[];
  links: { id: string; expires: number; revoked: number | null }[];
  proposals: {
    id: string;
    state: string;
    before: string;
    after: string;
    kind: string;
    version: number;
    link: string | null;
    created: number;
  }[];
  versions: {
    actor: string;
    created: number;
    number: number;
    snapshot: Draft;
  }[];
  events: {
    id: string;
    created: number;
    actor: string;
    action: string;
    detail: Record<string, unknown>;
  }[];
};
export type Run = (job: () => Promise<void>) => void;
export class RequestError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export function requestError(status: number, message: string) {
  if (status === 401) window.dispatchEvent(new Event("scope-session-ended"));
  return new RequestError(status, message);
}
export async function failure(response: Response, auth = false) {
  const status = response.status;
  const data = await response.json().catch(() => null);
  const retry = response.headers.get("retry-after");
  const message =
    status === 429 && retry
      ? "Too many requests. Retry in " + retry + " seconds."
      : typeof data?.detail === "string"
        ? data.detail
        : "Request failed. Please retry.";
  return auth
    ? new RequestError(status, message)
    : requestError(status, message);
}
export async function api<T = void>(
  path: string,
  data?: unknown,
  method = data === undefined ? "GET" : "POST",
): Promise<T> {
  const file = data instanceof File;
  const r = await fetch("/api" + path, {
    method,
    cache: "no-store",
    credentials: "same-origin",
    redirect: "error",
    headers: {
      "X-Scope": "1",
      ...(file
        ? {
            "X-Filename": encodeURIComponent(data.name),
            "Content-Type": data.type || "text/plain",
          }
        : { "Content-Type": "application/json" }),
    },
    body: file ? data : JSON.stringify(data),
  });
  if (r.status === 428 && path === "/projects") throw new ConsentRequired();
  if (r.status === 401 && path === "/projects") return null as T;
  if (!r.ok)
    throw await failure(r, path.startsWith("/auth/") || path === "/session");
  if (
    ["/logout", "/account/password", "/auth/login", "/auth/register"].includes(
      path,
    ) ||
    (path === "/account" && method === "DELETE")
  ) {
    try {
      const channel = new BroadcastChannel("scope-session");
      channel.postMessage("changed");
      channel.close();
    } catch {
      /* Focus and interval checks also detect session changes. */
    }
  }
  const value = await r.json().catch(() => null);
  return value;
}
export const date = (n: number) =>
  new Date(n * 1000).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  });
export const title = (s: string) => s[0] + s.slice(1).toLowerCase();
