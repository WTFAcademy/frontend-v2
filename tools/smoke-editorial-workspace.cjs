// Exercise course editing with a local fixture. No Academy credentials or remote writes.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const site = new URL(process.env.PERSONAL_SITE || "http://127.0.0.1:4352");
if (site.hostname !== "127.0.0.1") throw Error("Use a loopback site");

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN,
  });
  try {
    for (const width of [1440, 390]) {
      const grants = [
        "course.list",
        "course.read",
        "chapter.list",
        "chapter.read",
        "chapter.update",
        "revision.approve",
      ];
      const course = {
        id: 3,
        path: "wtf-zk",
        status: "published",
        details: [{ lang: "zh", title: "WTF 零知识证明" }],
      };
      const chapters = ["约束系统", "多项式承诺"].map((title, i) => ({
        id: i + 1,
        path: "chapter-" + (i + 1),
        status: i ? "draft" : "published",
        sort: i + 1,
        study_time: 10,
        keywords: "",
        details: [{ lang: "zh", title, content: "## " + title }],
      }));
      const context = await browser.newContext({
        viewport: { width, height: 900 },
      });
      await context.addCookies([
        {
          name: "__Host-wtf_session",
          value: "fixture",
          secure: true,
          httpOnly: true,
          domain: site.hostname,
          path: "/",
        },
      ]);
      const writes = [];
      await context.route(site.origin + "/api/academy/**", async (route) => {
        const path = new URL(route.request().url()).pathname.replace(
          "/api/academy/",
          "",
        );
        let data;
        if (path === "user/profile")
          data = { id: 1, role_id: 1, username: "Editor", grants };
        else if (path === "admin/course/3") data = course;
        else if (path === "admin/course/3/chapters") data = { list: chapters };
        else if (/^admin\/course\/3\/chapter\/[12]$/.test(path)) {
          data = chapters[Number(path.slice(-1)) - 1];
          if (route.request().method() === "PUT") {
            const edit = route.request().postDataJSON();
            writes.push(edit);
            Object.assign(data.details[0], edit.details[0]);
          }
        } else return route.fulfill({ status: 404 });
        await route.fulfill({ json: { code: 0, data } });
      });
      const page = await context.newPage();
      await page.goto(site.origin + "/zh/personal/manage?course=3&chapter=1");
      const input = page.getByLabel("章节正文", { exact: true });
      await input.fill("## 未发布预览\n\n**编辑中的章节**");
      await page.getByRole("button", { name: "预览正文" }).click();
      await page.getByRole("heading", { name: "未发布预览" }).waitFor();
      assert.equal(writes.length, 0);
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
      );
      const sibling = page.getByRole("link", { name: /多项式承诺/ });
      page.once("dialog", (dialog) => dialog.dismiss());
      await sibling.click();
      assert.match(page.url(), /chapter=1$/);
      await page.getByRole("button", { name: "保存", exact: true }).click();
      await page.getByRole("status").filter({ hasText: "操作成功" }).waitFor();
      assert.deepEqual(writes, [
        {
          details: [
            { lang: "zh", content: "## 未发布预览\n\n**编辑中的章节**" },
          ],
        },
      ]);
      await sibling.click();
      await page
        .getByRole("heading", { name: "多项式承诺", exact: true })
        .waitFor();
      assert.equal(await input.inputValue(), "## 多项式承诺");
      await context.close();
    }
    console.log(
      "PASS chapter directory, unsaved navigation, preview and save at 1440px and 390px",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
