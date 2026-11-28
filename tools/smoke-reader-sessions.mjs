// Run next build (or dev) with NEXT_PUBLIC_API_URL=http://127.0.0.1:4499/v1,
// then start that site on 127.0.0.1:4399 before running this script.
import assert from "node:assert/strict";
import { createServer } from "node:http";
const markers = ["fixture-alice", "fixture-bob", "fixture-guest"];
const server = createServer((req, res) => {
  const name = req.headers.authorization?.slice(7) || "fixture-guest";
  assert.ok(markers.includes(name));
  const course = { path: "qa", title: "QA", status: "published" };
  const chapter = {
    path: "intro",
    id: 12,
    content: name + "-" + req.headers.language,
    title: "Intro",
    status: "published",
    quiz_questions: 0,
    study_time: 1,
    progress: 0,
  };
  const data = req.url.endsWith("/chapters")
    ? { list: [chapter] }
    : req.url.includes("/chapter/")
      ? chapter
      : course;
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify({ code: 0, data }));
});
await new Promise((ok, fail) =>
  server.once("error", fail).listen(4499, "127.0.0.1", ok),
);
try {
  await Promise.all(
    markers.map(async (name) => {
      const cookie =
        "NEXT_LOCALE=zh; fixture_private=not-a-client-prop" +
        (name === "fixture-guest" ? "" : "; wtf_token=" + name);
      const response = await fetch("http://127.0.0.1:4399/zh/course/qa/intro", {
        headers: { cookie },
      });
      assert.equal(response.status, 200);
      const html = await response.text();
      assert.ok(!html.includes("not-a-client-prop"), "unexpected private cookie in HTML");
      assert.ok(
        html.includes(name + "-zh"),
        "missing localized SSR marker for " + name,
      );
      for (const other of markers.filter((x) => x !== name))
        assert.ok(!html.includes(other + "-zh"));
    }),
  );
  console.log(
    "PASS two concurrent sessions and a guest render isolated HTML without forwarding unrelated cookies",
  );
} finally {
  server.close();
}
