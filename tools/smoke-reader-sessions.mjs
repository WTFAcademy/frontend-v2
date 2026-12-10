// Run next build (or dev) with NEXT_PUBLIC_API_URL=http://127.0.0.1:4499/v1,
// then start that site on 127.0.0.1:4398 before running this script.
// The browser step needs Playwright on NODE_PATH; set CHROME_BIN to reuse a local Chrome.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createRequire } from "node:module";
const markers = ["fixture-alice", "fixture-bob", "fixture-guest"];
let withdrawn = false;
const slowCourse = "qa-slow-" + Date.now();
let releaseOutline;
const outlineGate = new Promise((resolve) => { releaseOutline = resolve; });
const server = createServer(async (req, res) => {
  // Guest readers call the public API straight from the browser.
  res.setHeader("access-control-allow-origin", "*");
  res.setHeader("access-control-allow-headers", "*");
  if (req.method === "OPTIONS") return res.end();
  const name = req.headers.authorization?.slice(7) || "fixture-guest";
  assert.ok(markers.includes(name));
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/v1/course/" + slowCourse + "/chapters")
    await outlineGate;
  const isPublic = url.pathname.includes("/public/");
  const requested = url.searchParams.get("lang") || req.headers.language;
  const lang = url.pathname.includes("/chapter/intro") ? "zh" : requested;
  if (url.pathname.includes("/public/")) {
    assert.equal(req.headers.authorization, undefined);
    assert.equal(req.headers.cookie, undefined);
  }
  const coursePath = url.pathname.split("/course/")[1]?.split("/")[0] || "qa";
  const course = { lang, path: coursePath, title: "QA", status: "published" };
  const chapter = {
    lang,
    path: "intro",
    id: 12,
    // A Markdown image renders inside <p>; its zoom wrapper once broke hydration there.
    content: name + "-" + req.headers.language + "\n\n![diagram](/images/fixture.png)",
    title: "Intro",
    status: "published",
    quiz_questions: 0,
    study_time: 1,
    progress: 0,
  };
  const data = url.pathname.endsWith("/courses")
    ? { published: [course], unpublished: [] }
    : url.pathname.endsWith("/chapters")
      ? {
          list: [
            { ...chapter, lang: "zh" },
            { ...chapter, path: "both" },
            { ...chapter, path: "draft", status: "draft" },
          ],
        }
      : url.pathname.endsWith("/chapter/missing") ||
          (withdrawn && url.pathname.endsWith("/chapter/intro"))
        ? null
        : url.pathname.includes("/chapter/")
          ? { ...chapter, path: url.pathname.split("/").pop() }
          : course;
  if (data && isPublic && url.pathname.includes("/chapter/"))
    data.content = "# Canonical chapter";
  res.setHeader("content-type", "application/json");
  res.end(
    JSON.stringify(
      data ? { code: 0, data } : { code: 10001, msg: "Chapter not found" },
    ),
  );
});
await new Promise((ok, fail) =>
  server.once("error", fail).listen(4499, "127.0.0.1", ok),
);
try {
  await Promise.all(
    markers.map(async (name) => {
      const cookie =
        "NEXT_LOCALE=en; fixture_private=not-a-client-prop" +
        (name === "fixture-guest" ? "" : "; __Host-wtf_session=" + name);
      const response = await fetch("http://127.0.0.1:4398/zh/course/qa/intro", {
        headers: { cookie },
      });
      assert.equal(response.status, 200);
      const html = await response.text();
      assert.ok(
        !html.includes("not-a-client-prop"),
        "unexpected private cookie in HTML",
      );
      assert.ok(
        html.includes(name + "-zh"),
        "missing localized SSR marker for " + name,
      );
      for (const other of markers.filter((x) => x !== name))
        assert.ok(!html.includes(other + "-zh"));
    }),
  );
  const site = "http://127.0.0.1:4398";
  // Hold only the reader outline. Require actual article HTML before releasing
  // it, independently of machine speed or the fallback skeleton.
  try {
    const response = await fetch(site + "/zh/course/" + slowCourse + "/intro", {
      headers: { "sec-fetch-dest": "document" },
      signal: AbortSignal.timeout(15000),
    });
    assert.equal(response.status, 200);
    const decoder = new TextDecoder();
    let html = "";
    for await (const chunk of response.body) {
      html += decoder.decode(chunk, { stream: true });
      if (html.includes("<p>fixture-guest-zh</p>")) releaseOutline();
    }
    assert.ok(html.includes("<p>fixture-guest-zh</p>"), "article missing");
  } finally {
    releaseOutline();
  }
  const get = (path, ua) =>
    fetch(site + path, { redirect: "manual", headers: { "user-agent": ua } });
  for (const ua of ["Mozilla/5.0", "Googlebot"]) {
    const page = await get("/zh/course/qa/intro", ua);
    const html = await page.text();
    assert.match(html, /<title>Intro – QA<\/title>/);
    assert.match(
      html,
      /rel="canonical" href="https:\/\/www.wtf.academy\/zh\/course\/qa\/intro"/,
    );
    assert.match(html, /hrefLang="zh"/i);
    assert.doesNotMatch(html, /hrefLang="en"/i);
    assert.match(html, /type="text\/markdown"/);
    const bilingual = await (await get("/en/course/qa/both", ua)).text();
    assert.match(bilingual, /hrefLang="en"/i);
    assert.match(bilingual, /hrefLang="zh"/i);
    const source = await get("/zh/course/qa/intro/source", ua);
    assert.equal(source.status, 200);
    assert.match(source.headers.get("content-type"), /^text\/markdown/);
    assert.equal(source.headers.get("content-language"), "zh");
    assert.equal(await source.text(), "# Canonical chapter");
    for (const suffix of ["", "/source"]) {
      const fallback = await get("/en/course/qa/intro" + suffix, ua);
      assert.equal(fallback.status, 307);
      assert.equal(
        new URL(fallback.headers.get("location"), site).pathname,
        "/zh/course/qa/intro" + suffix,
      );
      assert.equal(
        (await get("/zh/course/qa/missing" + suffix, ua)).status,
        404,
      );
    }
    const sitemap = await get("/sitemap.xml", ua);
    assert.equal(sitemap.status, 200);
    const xml = await sitemap.text();
    assert.match(
      xml,
      /<loc>https:\/\/www.wtf.academy\/zh\/course\/qa\/intro<\/loc>/,
    );
    assert.doesNotMatch(xml, /\/en\/course\/qa\/intro|\/draft/);
    assert.match(xml, /hreflang="en"/);
  }
  // The reader must hydrate in a real browser: a missing Suspense boundary still
  // renders correct SSR HTML but refetches forever and never becomes interactive.
  const { chromium } = createRequire(import.meta.url)("playwright");
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN,
  });
  try {
    const page = await browser.newPage();
    const duplicateReads = [];
    const reactErrors = [];
    const recordReactError = (text) => {
      if (/Minified React error|Hydration|did not match/i.test(text))
        reactErrors.push(text);
    };
    page.on("pageerror", (error) => recordReactError(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") recordReactError(message.text());
    });
    page.on("request", (request) => {
      const path = new URL(request.url()).pathname;
      if (/^\/(?:v1|api\/academy)\/course\/qa(?:\/chapters|\/chapter\/intro)?$/.test(path))
        duplicateReads.push(path);
    });
    await page.goto(site + "/zh/course/qa/intro", { waitUntil: "load" });
    const next = page.locator('a[href="/zh/course/qa/both"]:visible').first();
    await page
      .waitForFunction(
        (a) => Object.keys(a).some((key) => key.startsWith("__reactProps")),
        await next.elementHandle(),
        { timeout: 15000 },
      )
      .catch(() => assert.fail("chapter page never hydrated"));
    await page.waitForTimeout(3000);
    assert.deepEqual(duplicateReads, [], "guest hydration refetched reader data");
    assert.deepEqual(reactErrors, [], "the chapter page failed to hydrate cleanly");
    await page.evaluate(() => (window.__sameDocument = true));
    await next.click();
    await page.waitForURL("**/zh/course/qa/both");
    assert.equal(
      await page.evaluate(() => window.__sameDocument),
      true,
      "chapter link reloaded the whole page",
    );
  } finally {
    await browser.close();
  }
  withdrawn = true;
  assert.equal(
    (await get("/zh/course/qa/intro/source", "Mozilla/5.0")).status,
    404,
  );
  console.log(
    "PASS two concurrent sessions and a guest render isolated HTML in the URL locale; anonymous discovery, source, 404s and language alternates verified; the reader hydrates, stops fetching and navigates in place",
  );
} finally {
  server.close();
}
