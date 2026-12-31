"use client";
export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="en">
      <body
        style={{ fontFamily: "system-ui", padding: "10vw", color: "#153a35" }}
      >
        <main>
          <h1>ScopeSignal couldn’t load</h1>
          <p>Try again or return to the home page.</p>
          <button onClick={reset}>Retry</button>{" "}
          <button onClick={() => location.replace("/")}>Home</button>
        </main>
      </body>
    </html>
  );
}
