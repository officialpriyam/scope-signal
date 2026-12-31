export default function Loading() {
  return (
    <main className="opening" aria-busy="true">
      <div role="status">
        <div className="brand">
          <span aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          ScopeSignal
        </div>
        <div className="loadingTrack" aria-hidden="true" />
        <p>Opening ScopeSignal…</p>
      </div>
    </main>
  );
}
