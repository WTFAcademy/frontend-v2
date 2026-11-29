// Run against the loopback reader and its disposable Go API. Each fixture account
// must start with no active wallet. No third-party login or chain RPC is used.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { generatePrivateKey, privateKeyToAccount } = require("viem/accounts");
const { SiweMessage } = require("siwe");
const site = "http://127.0.0.1:4398";
const cookieName = "__Host-wtf_session";

async function api(page, path, body, extra) {
  return page.evaluate(async ({ path, body, extra }) => {
    const res = await fetch("/api/academy/" + path, {
      method: body === undefined ? "GET" : "POST",
      headers: { "X-Academy-Browser": "1", "Content-Type": "application/json", ...extra },
      body: JSON.stringify(body),
    });
    if (!res.ok || res.status === 204) return { status: res.status };
    const data = await res.json();
    if (data.code !== 0) throw Error(data.msg || "API failed");
    return data.data;
  }, { path, body, extra });
}

async function sign(page, wallet, path) {
  const { nonce } = await api(page, "login/nonce", { address: wallet.address, provider: "eth" });
  const message = new SiweMessage({ domain: new URL(site).host, uri: site, address: wallet.address,
    statement: "Sign in with Ethereum to the app.", version: "1", chainId: 1, nonce,
    expirationTime: new Date(Date.now() + 60000).toISOString() });
  const signature = await wallet.signMessage({ message: message.prepareMessage() });
  return api(page, path, { message, signature });
}

(async () => {
  const fixtures = [process.env.ACADEMY_FIXTURE_A, process.env.ACADEMY_FIXTURE_B];
  assert.ok(fixtures.every(Boolean), "Two disposable local sessions are required");
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
  try {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    const wallets = [];
    for (const token of fixtures) {
      await ctx.addCookies([{ name: cookieName, value: token, domain: new URL(site).hostname, path: "/", httpOnly: true, secure: true }]);
      await page.goto(site + "/en/settings", { waitUntil: "domcontentloaded" });
      const user = await api(page, "user/profile");
      const wallet = privateKeyToAccount(generatePrivateKey());
      await sign(page, wallet, "user/wallet/bind");
      wallets.push({ wallet, id: user.id });
    }
    assert.notEqual(wallets[0].id, wallets[1].id);
    await ctx.clearCookies();
    let session;
    for (const { wallet, id } of wallets) {
      const login = await sign(page, wallet, "login/wallet");
      assert.deepEqual(Object.keys(login), ["session"]);
      const cookie = (await ctx.cookies()).find(c => c.name === cookieName);
      assert.ok(cookie?.httpOnly && cookie.secure && cookie.sameSite === "Lax");
      assert.ok(!(await page.evaluate(() => document.cookie)).includes(cookieName));
      assert.ok(!JSON.stringify(login).includes(cookie.value));
      assert.equal((await api(page, "user/profile")).id, id);
      if (session) assert.equal((await api(page, "session/logout", {}, { "X-Academy-Session": session })).status, 409);
      session = login.session;
      const html = await (await page.goto(site + "/en/settings", { waitUntil: "domcontentloaded" })).text();
      assert.ok(!html.includes(cookie.value));
      assert.equal(await page.locator("html").getAttribute("data-academy-session"), session);
    }
    assert.equal((await api(page, "session/logout", {}, { "X-Academy-Session": session })).status, 204);
    assert.ok(!(await ctx.cookies()).some(c => c.name === cookieName));
    assert.equal((await api(page, "user/profile")).status, 401);
    console.log("PASS HttpOnly wallet sign-in, bind, account switch, SSR, stale logout, logout and guest");
  } finally { await browser.close(); }
})().catch(e => { console.error(e.message); process.exitCode = 1; });
