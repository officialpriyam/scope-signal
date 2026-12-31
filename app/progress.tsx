import { failure, requestError } from "./model";
import { Check, LoaderCircle, ScanLine } from "lucide-react";
import { useEffect, useState } from "react";

const stages = [
  "preparing",
  "reading",
  "extracting",
  "checking",
  "saving",
  "done",
] as const;
export type Stage = (typeof stages)[number] | "sarvam";
export type Attempt = { model: string; failures: string[] };
export function AttemptStatus({ attempt }: { attempt: Attempt }) {
  return (
    <div className="aiRoute" role="status">
      {attempt.failures.length > 0 && (
        <small>Failed · {attempt.failures.join(" · ")}</small>
      )}
      <strong>
        {attempt.failures.length ? "Switched to" : "Using"} {attempt.model}
      </strong>
    </div>
  );
}
export async function analyse(
  id: string,
  file: File,
  onStage: (stage: Stage) => void,
  onAttempt: (attempt: Attempt) => void,
) {
  const res = await fetch("/api/projects/" + id + "/analysis?stream=true", {
    method: "POST",
    headers: {
      "X-Scope": "1",
      "Content-Type": file.type || "text/plain",
      "X-Filename": encodeURIComponent(file.name),
    },
    body: file,
  });
  return readProgress(res, onAttempt, onStage);
}

export async function readProgress(
  res: Response,
  onAttempt: (attempt: Attempt) => void,
  onStage?: (stage: Stage) => void,
) {
  if (!res.ok) throw await failure(res);
  if (!res.body) throw Error("Analysis could not start. Try again.");
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "",
    done = false;
  try {
    while (!done) {
      const chunk = await reader.read();
      if (chunk.done) break;
      const lines = (buffer + chunk.value).split("\n");
      buffer = lines.pop() || "";
      for (const line of lines) {
        if (!line.trim()) continue;
        const event = JSON.parse(line);
        if (event.stage === "error")
          throw requestError(event.status, event.detail);
        if (event.stage !== "sarvam" && !stages.includes(event.stage))
          throw Error("Unrecognized analysis update.");
        if (event.model)
          onAttempt({ model: event.model, failures: event.failures ?? [] });
        onStage?.(event.stage);
        done = event.stage === "done";
      }
    }
  } finally {
    reader.releaseLock();
  }
  if (!done)
    throw Error(
      "The connection closed before confirmation. Refresh the project to check its status.",
    );
}

export default function Progress({
  stage,
  attempt,
}: {
  stage: Stage;
  attempt?: Attempt;
}) {
  const [seconds, set] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const timer = setInterval(
      () => set(Math.floor((Date.now() - start) / 1000)),
      1000,
    );
    return () => clearInterval(timer);
  }, []);
  const provider = attempt?.model.split(" / ")[0] || "AI";
  const steps = [
    "Prepare project",
    "Read source",
    "Extract requirements with AI",
    "Verify quotes and rank questions",
    "Save draft",
  ];
  const detail = [
    "Preparing your project and uploading the request.",
    "Reading the document and mapping source locations.",
    `Waiting for ${provider} to return proposed requirements and missing details.`,
    "Matching each quote to its source and prioritising unresolved decisions.",
    "Saving verified evidence and questions to your private workspace.",
    "Your draft is ready. Opening the Evidence Ledger.",
  ];
  const index = stages.indexOf(stage === "sarvam" ? "extracting" : stage);
  return (
    <div className="scrim">
      <section className="progressPanel" role="status" aria-live="polite">
        <header>
          <span className="pulse">
            <ScanLine />
          </span>
          <code aria-hidden>{seconds}s</code>
        </header>
        <h2>{index === 5 ? "Draft saved" : steps[index]}</h2>
        <p>{detail[index]}</p>
        {attempt && <AttemptStatus attempt={attempt} />}
        <ol>
          {steps.map((s, i) => (
            <li
              key={s}
              className={i === index ? "current" : i < index ? "finished" : ""}
            >
              {i < index ? (
                <Check />
              ) : index === i ? (
                <LoaderCircle className="spin" />
              ) : (
                <span />
              )}
              {s}
            </li>
          ))}
        </ol>
        <small>
          {stage === "extracting" || stage === "sarvam"
            ? provider
            : "Live analysis"}{" "}
          · Owner approval required
        </small>
      </section>
    </div>
  );
}
