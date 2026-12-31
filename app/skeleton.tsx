type View = "landing" | "workspace" | "account" | "review" | "auth";

function Placeholder({ lines }: { lines: number }) {
  return (
    <div className="placeholder" aria-hidden="true">
      <i />
      <b />
      {Array.from({ length: lines }, (_, index) => (
        <span key={index} />
      ))}
      <strong />
    </div>
  );
}

export function Skeleton({ view = "landing" }: { view?: View }) {
  const inline = view === "account" || view === "review";
  const message =
    view === "account"
      ? "Loading your account…"
      : view === "review"
        ? "Loading questions…"
        : "Opening ScopeSignal…";
  return (
    <div
      className={inline ? "inlineSkeleton" : "opening"}
      data-view={view}
      aria-busy="true"
    >
      <div className="skeletonFrame">
        <div role="status" className="openingStatus">
          {!inline && (
            <div className="brand">
              <span aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              ScopeSignal
            </div>
          )}
          <p>{message}</p>
        </div>
        <div className="placeholders" aria-hidden="true">
          <Placeholder lines={view === "workspace" ? 5 : 3} />
          {view !== "auth" && <Placeholder lines={4} />}
        </div>
      </div>
    </div>
  );
}
