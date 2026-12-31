import { useState } from "react";
import { Check, GitCompare, Minus, Plus, ShieldCheck } from "lucide-react";
import type { Item, Work } from "./model";

type Version = Work["versions"][number];
const approved = (v?: Version) =>
  v?.snapshot.items.filter((x) => x.approval === "CONFIRMED") ?? [];

export function Comparison({
  previous,
  next,
  preview = false,
}: {
  previous?: Version;
  next: Item[];
  preview?: boolean;
}) {
  const before = approved(previous);
  const added = next.filter((n) => !before.some((b) => n.id === b.id));
  const removed = before.filter((b) => !next.some((n) => n.id === b.id));
  const kept = next.length - added.length;
  return (
    <div className="compare" aria-live="polite">
      <h3>
        <GitCompare />
        {previous
          ? (preview ? "Proposed changes from v" : "Changes from v") +
            previous.number
          : "Approval preview"}
      </h3>
      <p>
        {next.length} {preview ? "selected" : "confirmed"} · {kept} retained ·{" "}
        {added.length} added · {removed.length} removed
      </p>
      {added.map((x) => (
        <div className="added" key={x.id}>
          <Plus />
          <strong>Added</strong>
          <span>{x.title}</span>
        </div>
      ))}
      {removed.map((x) => (
        <div className="removed" key={x.id}>
          <Minus />
          <strong>Removed</strong>
          <span>{x.title}</span>
        </div>
      ))}
      {previous && (
        <small>
          <ShieldCheck />
          Version {previous.number} stays unchanged.
        </small>
      )}
    </div>
  );
}

export function ApprovalSelection({
  versions,
  items,
  children,
  pending,
  submit,
}: {
  versions: Version[];
  items: Item[];
  children: React.ReactNode;
  pending: boolean;
  submit: (ids: string[]) => void;
}) {
  const [ids, change] = useState(() =>
    approved(versions[0])
      .map((i) => i.id)
      .filter((id) =>
        items.some((x) => x.id === id && x.status !== "CONFLICTING"),
      ),
  );
  return (
    <form
      onChange={(event) =>
        change(new FormData(event.currentTarget).getAll("item").map(String))
      }
      onSubmit={(event) => {
        event.preventDefault();
        submit(new FormData(event.currentTarget).getAll("item").map(String));
      }}
    >
      {children}
      <Comparison
        previous={versions[0]}
        next={items.filter((i) => ids.includes(i.id))}
        preview
      />
      {pending ? (
        <p>Resolve all pending reviews before approval.</p>
      ) : (
        <>
          <label className="check">
            <input type="checkbox" key={JSON.stringify(ids)} required />I
            approve the selected scope as an immutable version.
          </label>
          <button className="primary" disabled={!ids.length}>
            <Check />
            Approve version {(versions[0]?.number ?? 0) + 1}
          </button>
        </>
      )}
    </form>
  );
}
