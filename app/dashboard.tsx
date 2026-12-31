import { useConfirmation } from "./confirm";
import { FileDownload } from "./download";
import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChevronRight,
  Check,
  Copy,
  Download,
  FileText,
  FolderOpen,
  Inbox,
  Layers3,
  MessagesSquare,
  PenLine,
  Pin,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  X,
  Coffee,
  ShoppingBag,
  Landmark,
  ChartNoAxesColumn,
  Ticket,
  CalendarDays,
  ClipboardCheck,
} from "lucide-react";
import { Home, Run, api, date } from "./model";
import samples from "../backend/samples.json";

const icons = [
  Coffee,
  CalendarDays,
  ShoppingBag,
  Landmark,
  ChartNoAxesColumn,
  Ticket,
];
const path = (id: string) => "/?project=" + id;
export function Library({ signed }: { signed: boolean }) {
  const [active, select] = useState(0);
  const [copied, copy] = useState("");
  const item = samples[active];
  return (
    <div className="library">
      <div className="workspaceTitle">
        <p className="eyebrow">Practice workspace</p>
        <h1>Sample library</h1>
        <p>
          Choose a fictional client request. Try intake, a client reply and a
          later change.
        </p>
      </div>
      <div className="libraryGrid">
        <div className="scenarios" role="group" aria-label="Sample requests">
          {samples.map((sample, i) => {
            const Icon = icons[i];
            return (
              <button
                key={sample.key}
                aria-pressed={active === i}
                onClick={() => {
                  select(i);
                  copy("");
                }}
              >
                <span className="rowIcon">
                  <Icon />
                </span>
                <span>
                  {sample.name}
                  <small>{sample.topic}</small>
                </span>
                <ChevronRight />
              </button>
            );
          })}
        </div>
        <article key={item.key}>
          <header>
            <span className="eyebrow">
              Sample {active + 1} of {samples.length}
            </span>
            <div className="downloads">
              <Download />
              {["txt", "pdf", "docx"].map((ext) => (
                <FileDownload
                  key={ext}
                  path={"/samples/" + item.key + "/" + ext}
                  label={"Download " + ext.toUpperCase()}
                  filename={item.key + "." + ext}
                >
                  {ext.toUpperCase()}
                </FileDownload>
              ))}
            </div>
          </header>
          <h2>{item.name}</h2>
          <blockquote>{item.request}</blockquote>
          <div className="actions">
            <Link
              className="primary"
              href={
                "/?project=new&sample=" +
                item.key +
                (signed ? "" : "&auth=register")
              }
            >
              Use sample
              <ArrowRight />
            </Link>
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(item.request);
                  copy("Copied");
                } catch {
                  copy("Select the request to copy manually");
                }
              }}
            >
              {copied === "Copied" ? <Check /> : <Copy />}
              {copied || "Copy text"}
            </button>
          </div>
          <p>
            {signed
              ? "Edit before analysis. Each run starts as a separate sample project."
              : "Create an account or sign in to edit and analyse the sample."}
          </p>
          <section>
            <h3>
              <ClipboardCheck />
              What to check
            </h3>
            <p>{item.check}</p>
          </section>
          <section>
            <h3>
              <MessagesSquare />
              Example client reply
            </h3>
            <p>{item.answer}</p>
            <h3>
              <Layers3 />
              Later request for Change Radar
            </h3>
            <p>{item.later}</p>
          </section>
        </article>
      </div>
    </div>
  );
}

type Row = Home["projects"][number];
type Props = {
  home: Home;
  run: Run;
  reload: () => Promise<void>;
  all: boolean;
};
const phase = (p: Row) =>
  p.pending ? "Review" : p.version ? "Versioned" : p.ready ? "Draft" : "Intake";
const groups = [
  "All",
  "Intake",
  "Draft",
  "Review",
  "Approved",
  "Questions",
  "Pinned",
];
export function Dashboard({ home, run, reload, all }: Props) {
  const [ask, confirmation] = useConfirmation();
  const rows = home.projects;
  const [search, find] = useState(""),
    [filter, choose] = useState("All"),
    [sort, order] = useState("Recent");
  const [edit, rename] = useState("");
  const queue = rows.filter((x) => x.pending);
  const open = rows.reduce((sum, p) => sum + p.questions, 0);
  const shown = rows
    .filter(
      (x) =>
        (filter === "All" ||
          phase(x) === filter ||
          (filter === "Approved" && x.version > 0) ||
          (filter === "Questions" && x.questions > 0) ||
          (filter === "Pinned" && x.pinned)) &&
        x.name.toLowerCase().includes(search.trim().toLowerCase()),
    )
    .sort(
      (a, b) =>
        Number(b.pinned) - Number(a.pinned) ||
        (sort === "Name"
          ? a.name.localeCompare(b.name)
          : sort === "Most questions"
            ? b.questions - a.questions
            : b.updated - a.updated),
    );
  const patch = (id: string, data: object) =>
    run(async () => {
      await api("/projects/" + id, data, "PATCH");
      rename("");
      await reload();
    });
  const totals = [
    { label: "Projects", total: rows.length, icon: FolderOpen, action: "All" },
    {
      label: "Awaiting review",
      total: queue.length,
      icon: Inbox,
      action: "Review",
    },
    {
      label: "Open questions",
      total: open,
      icon: MessagesSquare,
      action: "Questions",
    },
    {
      label: "With approvals",
      total: rows.filter((p) => p.version).length,
      icon: ShieldCheck,
      action: "Approved",
    },
  ];
  return (
    <div className="hub">
      {confirmation}
      <div className="workspaceTitle">
        <p className="eyebrow">Private workspace</p>
        <h1>{all ? "Projects" : "Dashboard"}</h1>
        <p>
          {all
            ? "Find a brief, review decisions or download an approved version."
            : queue.length
              ? queue.length +
                " " +
                (queue.length === 1 ? "project needs" : "projects need") +
                " your review."
              : "You’re up to date on client responses and changes."}
        </p>
        <div className="actions">
          <Link className="primary" href="/?project=new">
            <Plus />
            New project
          </Link>
          <Link className="secondary" href="/?samples">
            <BookOpen />
            Try sample data
          </Link>
        </div>
      </div>
      {!all && (
        <div className="totals">
          {totals.map(({ icon: Icon, label, total, action }) => (
            <button
              key={label}
              aria-pressed={filter === action}
              onClick={() => {
                find("");
                choose(filter === action ? "All" : action);
                order(action === "Questions" ? "Most questions" : "Recent");
              }}
            >
              <Icon />
              <span>{label}</span>
              <strong>{total}</strong>
            </button>
          ))}
        </div>
      )}
      {!all && queue.length > 0 && (
        <article className="queue">
          <header>
            <h2>Review queue</h2>
            <Inbox />
          </header>
          {queue.slice(0, 3).map((p) => (
            <Link key={p.id} href={path(p.id) + "&view=review"}>
              {p.name}
              <span>{p.pending} pending</span>
              <ArrowRight />
            </Link>
          ))}
        </article>
      )}
      <article className="projectList">
        <header>
          <h2>
            {all ? "All projects" : "My projects"} <small>{shown.length}</small>
          </h2>
          <div className="actions">
            <label className="search">
              <Search />
              <input
                type="search"
                placeholder="Search projects"
                aria-label="Search projects"
                value={search}
                onChange={(e) => find(e.target.value)}
              />
            </label>
            <select
              aria-label="Sort projects"
              value={sort}
              onChange={(e) => order(e.target.value)}
            >
              <option>Recent</option>
              <option>Name</option>
              <option>Most questions</option>
            </select>
          </div>
        </header>
        <div className="filters">
          {groups.map((key) => (
            <button
              key={key}
              aria-pressed={filter === key}
              onClick={() => choose(key)}
            >
              {key}
            </button>
          ))}
        </div>
        {!shown.length && (
          <div className="emptyBox">
            <FolderOpen />
            <h3>
              {rows.length
                ? "No projects match"
                : "Your first brief starts here"}
            </h3>
            {rows.length ? (
              <button
                onClick={() => {
                  find("");
                  choose("All");
                }}
              >
                Clear filters
              </button>
            ) : (
              <Link className="link" href="/?samples">
                Explore sample data
                <ArrowRight />
              </Link>
            )}
          </div>
        )}
        {shown.map((p) => (
          <div key={p.id} className="projectRow">
            {edit === p.id ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  patch(p.id, {
                    name: new FormData(e.currentTarget).get("name"),
                  });
                }}
              >
                <input
                  aria-label="Project name"
                  name="name"
                  defaultValue={p.name}
                  maxLength={100}
                  required
                />
                <button className="primary">Save</button>
                <button
                  type="button"
                  aria-label="Cancel rename"
                  onClick={() => rename("")}
                >
                  <X />
                </button>
              </form>
            ) : (
              <>
                <Link className="projectLink" href={path(p.id)}>
                  <span className="rowIcon">
                    <FileText />
                  </span>
                  <span>
                    {p.name}
                    <small>
                      {p.sample ? "Sample · " : ""}
                      {date(p.updated)}
                    </small>
                  </span>
                </Link>
                <div className="rowStatus">
                  <Link
                    className={"phase " + phase(p)}
                    href={
                      path(p.id) +
                      (p.pending
                        ? "&view=review"
                        : p.version
                          ? "&view=versions"
                          : "")
                    }
                  >
                    {p.pending
                      ? p.pending + " to review"
                      : p.version
                        ? "Approved v" + p.version
                        : p.ready
                          ? "Draft"
                          : "Add source"}
                  </Link>
                  {p.ready && <small>{p.questions} open</small>}
                </div>
                <div className="tools">
                  {!!p.version && (
                    <FileDownload
                      filename={"ScopeSignal-v" + p.version + ".pdf"}
                      path={
                        "/projects/" + p.id + "/versions/" + p.version + "/pdf"
                      }
                      label={"Export " + p.name + " PDF"}
                      title="Download latest approved brief"
                    >
                      <Download />
                    </FileDownload>
                  )}
                  <button
                    aria-pressed={p.pinned}
                    aria-label={(p.pinned ? "Unpin " : "Pin ") + p.name}
                    title={p.pinned ? "Unpin" : "Pin to top"}
                    onClick={() => patch(p.id, { pinned: !p.pinned })}
                  >
                    <Pin />
                  </button>
                  <button
                    aria-label={"Rename " + p.name}
                    title="Rename"
                    onClick={() => rename(p.id)}
                  >
                    <PenLine />
                  </button>
                  <button
                    aria-label={"Delete " + p.name}
                    title="Delete"
                    onClick={() =>
                      ask({
                        title: "Delete project?",
                        detail:
                          "Deleting “" +
                          p.name +
                          "” permanently removes its sources, review links and approved versions. This cannot be undone.",
                        action: "Delete project",
                        accept: () =>
                          run(async () => {
                            await api("/projects/" + p.id, undefined, "DELETE");
                            await reload();
                          }),
                      })
                    }
                  >
                    <Trash2 />
                  </button>
                  <Link
                    aria-label={"Open project " + p.id.slice(0, 4)}
                    title="Open project"
                    href={path(p.id)}
                  >
                    <ArrowUpRight />
                  </Link>
                </div>
              </>
            )}
          </div>
        ))}
      </article>
    </div>
  );
}
