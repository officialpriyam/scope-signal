import { FileDownload } from "./download";
import { Theme } from "./theme";
import { MotionToggle, useMotion } from "./motion";
import { type CSSProperties, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import samples from "../backend/samples.json";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  GitCompare,
  Snowflake,
  Pause,
  Play,
  GitBranch,
  Check,
  CalendarDays,
  MessagesSquare,
  Plus,
  FileText,
  Download,
  ChevronRight,
  ChevronLeft,
} from "lucide-react";
import valley from "./valley.png";

export function Brand() {
  return (
    <div className="brand">
      <span>
        <i />
        <i />
        <i />
      </span>
      ScopeSignal
    </div>
  );
}

const steps = [
  {
    name: "Evidence",
    icon: BookOpen,
    head: "Trace a claim to its source.",
    text: "Paste the original request or upload a PDF, DOCX or TXT. Inspect the exact words behind each claim and see which decisions are still missing.",
  },
  {
    name: "Clarification",
    icon: MessagesSquare,
    head: "Ask the questions that change the work.",
    text: "Share up to three questions through an expiring link. See how a decision could affect delivery before accepting an answer into the draft.",
  },
  {
    name: "Change Radar",
    icon: GitCompare,
    head: "Protect the approved brief.",
    text: "Select the scope you approve and export a versioned PDF. Compare later requests with that version and review each change before it enters a new draft.",
  },
];
const help = [
  [
    "What goes into the exported PDF?",
    "An approved version records the agreed scope at that point in time. Download its PDF from Versions. You can return to that same version after the draft changes.",
  ],
  [
    "Can I host ScopeSignal myself?",
    "Yes. The MIT-licensed GitHub repository includes Docker Compose, PostgreSQL migrations and setup instructions for your own AI provider keys.",
  ],
  [
    "Can I try it without an account?",
    "Read and download the fictional requests without signing in. A workspace account is required to run AI analysis, invite a client or approve a version.",
  ],
  [
    "What can my client see?",
    "Anyone with the review link can see the project name, shared questions and their reasons. Source files, internal history and other projects stay private. You can revoke the link, and it expires after the period chosen in settings (seven days by default).",
  ],
  [
    "Where does my request go?",
    "ScopeSignal stores original files and parsed text in PostgreSQL. Live analysis sends extracted text to OpenRouter and its model provider. When enabled, Sarvam and NVIDIA can process the same request if a previous model fails validation or is unavailable. Change Radar shares the follow-up message and confirmed scope titles with these providers. Their data policies apply. Only submit material you have permission to share.",
  ],
  [
    "Can AI approve a requirement?",
    "No. A matching quote establishes evidence. Approval requires the project owner to select the item and explicitly approve a version. Later decisions leave that version intact.",
  ],
];
function SampleDesk({ signed }: { signed: boolean }) {
  const [index, set] = useState(0);
  const sample = samples[index];
  return (
    <section
      className="sampleGlass requestDesk"
      aria-label="Fictional sample requests"
      id="requests"
    >
      <div className="samplePaper">
        <div className="requestHead">
          <span>
            <FileText />
            Sample request
          </span>
          <div>
            <button
              aria-label="Previous request"
              onClick={() => set((index + samples.length - 1) % samples.length)}
            >
              <ChevronLeft />
            </button>
            <code>
              {index + 1} / {samples.length}
            </code>
            <button
              aria-label="Next request"
              onClick={() => set((index + 1) % samples.length)}
            >
              <ChevronRight />
            </button>
          </div>
        </div>
        <div aria-live="polite" className="requestBody">
          <h2>{sample.name}</h2>
          <blockquote key={sample.key}>“{sample.request}”</blockquote>
          <small>Fictional input · {sample.topic}</small>
        </div>
        <div className="requestFoot">
          <Link
            className="solid"
            href={
              (signed ? "/?project=new" : "/?auth=register") +
              "&sample=" +
              sample.key
            }
          >
            Use this request <ArrowRight />
          </Link>
          <FileDownload
            path={"/samples/" + sample.key + "/pdf"}
            filename={sample.key + ".pdf"}
            label="Download sample PDF"
          >
            <Download />
            PDF
          </FileDownload>
        </div>
      </div>
    </section>
  );
}
const repo = "https://github.com/officialpriyam/scope-signal";

function Winter() {
  const [newYear, setNewYear] = useState(false);
  const active = useMotion();
  const [override, setOverride] = useState<{
    active: boolean;
    paused: boolean;
  }>();
  const paused = override?.active === active ? override.paused : !active;
  useEffect(() => {
    let timer: number;
    function sync() {
      clearTimeout(timer);
      const now = new Date();
      const january = now.getMonth() === 0 && now.getDate() <= 7;
      setNewYear(january && now.getFullYear() === 2027);
      const tomorrow = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
      );
      timer = window.setTimeout(
        sync,
        Math.max(1, tomorrow.getTime() - Date.now()),
      );
    }
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);
  return (
    <>
      <div aria-hidden="true" className="snowField" data-paused={paused}>
        {Array.from({ length: 76 }, (_, i) => (
          <span
            key={i}
            style={
              {
                left: ((i * 37.7) % 100) + "%",
                fontSize: 5 + ((i * 11) % 13),
                "--fall-time": 10 + ((i * 7) % 13) + "s",
                "--fall-offset": -((i * 5.17) % 22) + "s",
                opacity: 0.5 + (i % 6) * 0.09,
              } as CSSProperties
            }
          >
            {i % 3 === 0 ? <Snowflake /> : null}
          </span>
        ))}
      </div>
      <div className="winterTools">
        <div role="status">
          {newYear && (
            <span className="greeting">
              <Snowflake /> Happy New Year 2027!
            </span>
          )}
        </div>
        <div className="motionTools">
          <MotionToggle />
          <button
            className="snowToggle"
            aria-label={paused ? "Resume snowfall" : "Pause snowfall"}
            title={paused ? "Resume snowfall" : "Pause snowfall"}
            onClick={() => setOverride({ active, paused: !paused })}
          >
            {paused ? <Play /> : <Pause />}
            <Snowflake />
          </button>
        </div>
      </div>
    </>
  );
}

const moments = [
  {
    name: "What to clarify",
    icon: MessagesSquare,
    field: "check",
    hint: "Check each quote against the original request before you send questions.",
  },
  {
    name: "Client reply",
    icon: Check,
    field: "answer",
    hint: "Review the answer in your draft. Only the project owner can approve a new version.",
  },
  {
    name: "Later request",
    icon: CalendarDays,
    field: "later",
    hint: "Compare the follow-up with the approved brief in Change Radar. Choose what to bring into the next draft.",
  },
] as const;

function Walkthrough({ signed }: { signed: boolean }) {
  const [index, select] = useState(0);
  const [stage, show] = useState(0);
  const sample = samples[index],
    step = moments[stage];
  return (
    <section className="below walkthrough" id="examples">
      <div>
        <p className="eyebrow">Fictional case files</p>
        <h2>
          What happens <em>after the brief?</em>
        </h2>
        <p>
          Pick a project to see how a client’s reply and a later request raise
          different decisions.
        </p>
        <label>
          Sample project
          <select
            value={index}
            onChange={(e) => {
              select(Number(e.target.value));
              show(0);
            }}
          >
            {samples.map((s, i) => (
              <option key={s.key} value={i}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <Link
          href={
            (signed ? "/?project=new" : "/?auth=register") +
            "&sample=" +
            sample.key
          }
        >
          Start with this sample <ArrowRight />
        </Link>
      </div>
      <div className="caseFile">
        <div className="caseIntro">
          <small>Original request</small>
          <p>{sample.request}</p>
        </div>
        <div className="caseSteps">
          {moments.map(({ name, icon: Icon }, i) => (
            <button
              key={name}
              aria-pressed={stage === i}
              onClick={() => show(i)}
            >
              <Icon />
              {name}
            </button>
          ))}
        </div>
        <div aria-live="polite">
          <div key={sample.key + stage} className="caseDetail">
            <p>{sample[step.field]}</p>
            <small>{step.hint}</small>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Landing({ signed = false }: { signed?: boolean }) {
  const start = signed ? "/?project=new" : "/?auth=register&new";
  return (
    <div className="landing" id="top">
      <div className="hero">
        <div className="landscape">
          <Image
            src={valley}
            unoptimized
            alt=""
            fill
            priority
            sizes="100vw"
            placeholder="blur"
          />
        </div>
        <header className="mast">
          <a href="#top">
            <Brand />
          </a>
          <div className="anchors">
            <a href="#workflow">How it works</a>

            <Link href="/?samples">Sample library</Link>
            <a href="#examples">Examples</a>
            <a href="#faq">FAQ</a>
            <a href={repo} target="_blank" rel="noopener noreferrer">
              GitHub <ArrowUpRight />
            </a>
          </div>
          <div>
            <Theme />
            {!signed && <Link href="/?auth=login">Sign in</Link>}
            <Link
              className={signed ? "dashboardEntry" : "solid"}
              href={signed ? "/?dashboard" : start}
            >
              {signed ? "Dashboard" : "Get started"}
              <ArrowUpRight />
            </Link>
          </div>
        </header>
        <Winter />
        <div className="heroSpread">
          <div className="intro">
            <div className="eyebrow">
              Project briefs for freelancers &amp; studios
            </div>
            <h1>
              What did the client <em>actually ask for?</em>
            </h1>
            <p>
              Turn a messy request into a brief you can approve. AI finds
              requirements, links them to the client’s words and flags questions
              to ask before work begins.
            </p>
            <div className="actions">
              <Link className="solid" href={start}>
                Create a brief <ArrowRight />
              </Link>
              <Link href="/?samples" className="liquid">
                <BookOpen />
                Try a sample
              </Link>
            </div>
          </div>
          <SampleDesk signed={signed} />
        </div>
      </div>
      <section id="workflow" className="below">
        <p className="eyebrow">How it works</p>
        <h2>
          Follow a decision from <em>start to sign-off.</em>
        </h2>
        <div className="journey">
          {steps.map(({ head, text, icon: Icon, name }, i) => (
            <div key={name}>
              <div className="stepNumber">
                <Icon /> 0{i + 1} / {name}
              </div>
              <h3>{head}</h3>
              <p>{text}</p>
            </div>
          ))}
        </div>
      </section>
      <Walkthrough signed={signed} />
      <section id="faq" className="below faq">
        <div>
          <p className="eyebrow">FAQ</p>
          <h2>Good to know.</h2>
        </div>
        <div>
          {help.map(([q, a]) => (
            <details key={q}>
              <summary>
                {q}
                <Plus />
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
      <footer>
        <a href={repo} target="_blank" rel="noopener noreferrer">
          <GitBranch />
          GitHub <ArrowUpRight />
        </a>
        <Link href="/?legal=terms">Terms</Link>
        <Link href="/?legal=privacy">Privacy</Link>
        <Brand />
        <Link href={start} className="solid">
          {signed ? "Create a brief" : "Get started"}
          <ArrowRight />
        </Link>
      </footer>
    </div>
  );
}
