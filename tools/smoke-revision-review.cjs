const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const site = process.env.PERSONAL_SITE || "http://127.0.0.1:4352";
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN,
    headless: true,
  });
  try {
    for (const reviewer of [true, false]) {
      const ctx = await browser.newContext({ viewport: { width: reviewer ? 1440 : 390, height: 900 } });
      await ctx.addCookies([
        { name: "__Host-wtf_session", httpOnly: true, secure: true, value: "fixture", domain: new URL(site).hostname, path: "/" },
      ]);
      let status = "pending";
      let conflict = true;
      const writes = [];
      const row = () => ({
        id: 17,
        course_id: 3,
        created_at: "2026-11-28",
        title: "Fixture",
        status,
        mine: !reviewer,
        reviewable: reviewer && status === "pending",
        revertible: reviewer && status === "approved",
      });
      await ctx.route("**/stub.png?preview=fixture", (route) =>
        route.fulfill({
          contentType: "image/png",
          body: Buffer.from(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jhb0AAAAASUVORK5CYII=",
            "base64"
          ),
        })
      );
      await ctx.route("**/api/academy/**", async (route) => {
        const path = new URL(route.request().url()).pathname;
        let data;
        if (path.endsWith("/user/profile"))
          data = { id: reviewer ? 1 : 2, username: "Tester" };
        else if (path.endsWith("/user/courses"))
          data = { ongoing: [], completed: [], sbt: [] };
        else if (path.endsWith("/workspace/revisions"))
          data = status === "reverted" ? [] : [row()];
        else if (path.endsWith("/workspace/revisions/17"))
          data = {
            revision: row(),
            submission: { chapters: [
              { path: "intro", bodies: { zh: { title: "入门", content: "## 第一讲" } } },
              { path: "circuit", bodies: {
                zh: { title: "电路", content: "## 第二讲" },
                en: { title: "Circuits", content: "## Second lesson" },
              } },
            ] },
            preview_images: [site + "/stub.png?preview=fixture"],
          };
        else if (
          path.startsWith("/api/academy/admin/course/3/revision/17/") &&
          route.request().method() === "POST"
        ) {
          const action = path.split("/").pop();
          writes.push(action);
          if (action === "approve" && conflict) {
            conflict = false;
            return route.fulfill({
              status: 409,
              json: { code: 409, msg: "Course changed" },
            });
          }
          status = action === "approve" ? "approved" : "reverted";
          data = { id: 17, status };
        } else return route.fulfill({ status: 404 });
        return route.fulfill({ json: { code: 0, data } });
      });
      const p = await ctx.newPage();
      await p.goto(site + "/zh/personal/studio/17", {
        waitUntil: "domcontentloaded",
      });
      const approve = p.getByRole("button", { name: "批准发布" });
      const revert = p.getByRole("button", { name: "撤回发布" });
      await p.getByRole("heading", { name: "Fixture" }).waitFor();
      await p.waitForFunction(
        () =>
          document.querySelector('img[src*="preview=fixture"]')?.naturalWidth >
          0
      );
      await p.getByRole("heading", { name: "第一讲" }).waitFor();
      await p.getByRole("button", { name: /电路/ }).click();
      await p.getByRole("heading", { name: "第二讲" }).waitFor();
      await p.getByLabel("正文语言").selectOption("en");
      await p.getByRole("heading", { name: "Second lesson" }).waitFor();
      await p.getByRole("button", { name: "查看原文" }).click();
      assert.equal(await p.locator(".ed-source").textContent(), "## Second lesson");
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      if (reviewer) {
        p.once("dialog", (d) => d.dismiss());
        await approve.click();
        assert.deepEqual(writes, []);
        p.once("dialog", (d) => d.accept());
        await approve.click();
        await p
          .getByRole("alert")
          .filter({ hasText: "Course changed" })
          .waitFor();
        p.once("dialog", (d) => d.accept());
        await approve.click();
        await revert.waitFor();
        await p.goto(site + "/zh/personal?tab=review", {
          waitUntil: "domcontentloaded",
        });
        await p.getByRole("button", { name: /待审核/ }).click();
        await p.getByText("没有匹配的投稿").waitFor();
        await p.getByRole("button", { name: /已发布/ }).click();
        await p.getByRole("link").filter({ hasText: "Fixture" }).click();
        p.once("dialog", (d) => d.accept());
        await revert.click();
        await p.waitForURL("**/personal?tab=review");
        await p.getByText("没有待处理的版本", { exact: true }).waitFor();
        assert.deepEqual(writes, ["approve", "approve", "revert"]);
      } else {
        assert.equal(await approve.count(), 0);
        assert.equal(await revert.count(), 0);
        assert.deepEqual(writes, []);
      }
      await ctx.close();
    }
    console.log(
      "PASS reviewer preview, cancellation, approval, reload and rollback; author read-only"
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
