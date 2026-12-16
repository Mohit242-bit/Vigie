"use client";

// Last-resort boundary: it replaces the root layout, so it brings its own <html>, <body> and styles.
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", background: "#fafaf9", color: "#1c1917", margin: 0 }}>
        <main role="alert" style={{ maxWidth: 520, margin: "80px auto", padding: 24, background: "#fff", border: "1px solid #e7e5e4", borderRadius: 8 }}>
          <h1 style={{ fontSize: 20, margin: 0 }}>Vigie hit an unexpected error</h1>
          <p style={{ fontSize: 14, color: "#44403c" }}>Your data is safe: it is stored in this browser. Reload to continue.</p>
          <button onClick={() => retry()} style={{ padding: "6px 12px", borderRadius: 4, border: "1px solid #a8a29e", background: "#1c1917", color: "#fff", cursor: "pointer" }}>Reload</button>
        </main>
      </body>
    </html>
  );
}
