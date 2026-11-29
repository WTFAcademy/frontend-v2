"use client";
export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html>
      <body>
        <main role="alert">
          <p>WTF Academy · 页面暂时无法加载 / Page unavailable</p>
          <button onClick={reset}>重试 / Retry</button>
        </main>
      </body>
    </html>
  );
}
