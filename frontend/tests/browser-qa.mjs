// Optional local QA: launch an isolated Chromium with debugging port 9222 and
// serve frontend/dist at 127.0.0.1:4173. No production services are contacted.
import fs from "node:fs/promises";
const origin = "http://127.0.0.1:4173";
const user = {
  id: "111111111111111111111111",
  displayName: "QA Fixture Developer",
  username: "qa-fixture",
  avatar: "",
  bio: "Development preview — synthetic test data. Building thoughtful tools for developers.",
  location: "Development preview",
  githubLogin: "qa-fixture",
  visibility: "public",
  discovery: true,
  onboarded: true,
  connected: true,
  views: 12,
  joinedAt: "2026-01-01T00:00:00Z",
};
const repositories = Array.from({ length: 15 }, (_, i) => ({
  _id: String(i + 1).padStart(24, "0"),
  githubId: i + 1,
  name: `fixture-project-${i + 1}`,
  fullName: `qa-fixture/fixture-project-${i + 1}`,
  description: "Synthetic test repository used only for isolated browser QA.",
  url: "https://github.com",
  language: "TypeScript",
  stars: i,
  forks: 0,
  featured: i < 3,
  pinned: i < 3,
  featuredOrder: i,
  eligible: true,
  status: "ready",
  loc: 1000,
  languages: { TypeScript: 800, CSS: 200 },
  tags: ["TypeScript", "CSS"],
  syncedAt: "2026-11-14T00:00:00Z",
}));
const stats = {
  totalLoc: 15000,
  languages: [
    { name: "TypeScript", loc: 12000, percentage: 80 },
    { name: "CSS", loc: 3000, percentage: 20 },
  ],
  tags: ["TypeScript", "CSS"],
  importedCount: 15,
  repositoryCount: 15,
  featuredCount: 3,
  analyzedCount: 15,
  skippedCount: 0,
  commits: 30,
  pullRequests: 15,
  mergedPullRequests: 10,
  issues: 4,
  closedIssues: 2,
  collaborativeRepositories: 5,
  externalContributionRepositories: 2,
  activityCoverage: {
    commits: 15,
    pullRequests: 15,
    mergedPullRequests: 15,
    issues: 15,
    closedIssues: 15,
    dailyCommits: 15,
  },
  dailyCommits: {},
  lastSync: "2026-11-14T00:00:00Z",
  badges: [
    {
      name: "First proof",
      reason: "Synthetic development preview achievement.",
    },
  ],
  sync: {
    state: "completed",
    discovered: 15,
    analyzed: 15,
    skipped: 0,
    pending: 0,
    repositories: [],
  },
};
function fixture(path) {
  if (path === "/me") return user;
  if (path === "/repositories") return repositories;
  if (path === "/analytics") return stats;
  if (path === "/discover") return [];
  if (path === "/featured") return repositories.filter((repo) => repo.featured);
  if (path === "/github/repositories") return { repositories, hasMore: false };
  if (path === "/profiles/qa-fixture")
    return {
      user,
      repositories: repositories.filter((repo) => repo.featured),
      analytics: stats,
      followers: 3,
      following: 2,
      kudos: 4,
      isFollowing: false,
      hasKudos: false,
    };
  return { ok: true };
}
const targets = await (await fetch("http://127.0.0.1:9222/json")).json();
const target = targets.find((item) => item.type === "page");
if (!target) throw new Error("No isolated browser tab found");
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener("open", resolve, { once: true });
  socket.addEventListener("error", reject, { once: true });
});
let id = 0;
const pending = new Map();
function command(method, params = {}) {
  return new Promise((resolve, reject) => {
    const key = ++id;
    const timeout = setTimeout(() => {
      pending.delete(key);
      reject(new Error(`CDP timeout: ${method}`));
    }, 15000);
    pending.set(key, {
      resolve: (value) => {
        clearTimeout(timeout);
        resolve(value);
      },
      reject,
    });
    socket.send(JSON.stringify({ id: key, method, params }));
  });
}
const errors = [];
socket.addEventListener("message", async (event) => {
  const data = JSON.parse(event.data);
  if (data.id) {
    const request = pending.get(data.id);
    if (request) {
      pending.delete(data.id);
      data.error
        ? request.reject(new Error(data.error.message))
        : request.resolve(data.result);
    }
    return;
  }
  if (data.method === "Runtime.exceptionThrown")
    errors.push(data.params.exceptionDetails.text);
  if (data.method === "Fetch.requestPaused") {
    const request = data.params;
    const url = new URL(request.request.url);
    if (
      !["Fetch", "XHR"].includes(request.resourceType) &&
      request.request.method !== "OPTIONS"
    ) {
      await command("Fetch.continueRequest", { requestId: request.requestId });
      return;
    }
    try {
      await command("Fetch.fulfillRequest", {
        requestId: request.requestId,
        responseCode: 200,
        responseHeaders: [
          { name: "Content-Type", value: "application/json" },
          { name: "Access-Control-Allow-Origin", value: origin },
          { name: "Access-Control-Allow-Credentials", value: "true" },
          { name: "Access-Control-Allow-Headers", value: "content-type" },
          {
            name: "Access-Control-Allow-Methods",
            value: "GET,POST,PUT,PATCH,DELETE,OPTIONS",
          },
        ],
        body: Buffer.from(
          JSON.stringify(fixture(url.pathname.replace(/^\/api/, ""))),
        ).toString("base64"),
      });
    } catch (error) {
      errors.push(error.message);
    }
  }
});
await command("Page.enable");
await command("Runtime.enable");
await command("Fetch.enable", { patterns: [{ urlPattern: "*" }] });
await fs.mkdir(".qa/screenshots", { recursive: true });
const results = [];
for (const [name, width, height] of [
  ["desktop", 1440, 1000],
  ["tablet", 900, 1100],
  ["mobile", 390, 844],
]) {
  await command("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: name === "mobile",
  });
  for (const [page, url] of [
    ["dashboard", "/dashboard"],
    ["repositories", "/repositories"],
    ["profile", "/u/qa-fixture"],
    ["settings", "/settings"],
    ["landing", "/"],
  ]) {
    await command("Page.navigate", { url: origin + url });
    await new Promise((resolve) => setTimeout(resolve, 1200));
    await command("Runtime.evaluate", {
      expression: `(()=>{const banner=document.createElement('div');banner.textContent='DEVELOPMENT QA FIXTURE — SYNTHETIC DATA';banner.style.cssText='position:fixed;bottom:0;right:0;z-index:99999;background:#124b33;color:white;padding:5px 12px;font:11px sans-serif';document.body.append(banner);})()`,
    });
    const layout = await command("Runtime.evaluate", {
      expression:
        "JSON.stringify({viewport:window.innerWidth,width:document.documentElement.scrollWidth,text:document.body.innerText})",
      returnByValue: true,
    });
    const detail = JSON.parse(layout.result.value);
    results.push({
      page,
      device: name,
      viewport: detail.viewport,
      contentWidth: detail.width,
      overflow: detail.width > detail.viewport,
    });
    const screenshot = await command("Page.captureScreenshot", {
      format: "png",
    });
    await fs.writeFile(
      `.qa/screenshots/${page}-${name}.png`,
      Buffer.from(screenshot.data, "base64"),
    );
    if (page === "dashboard" && !detail.text.includes("15"))
      throw new Error("Dashboard fixture did not load");
    if (page === "repositories") {
      await command("Runtime.evaluate", {
        expression: `[...document.querySelectorAll('button')].find(button=>button.textContent.includes('Add Featured Repository')).click()`,
      });
      await new Promise((resolve) => setTimeout(resolve, 700));
      await command("Runtime.evaluate", {
        expression: `[...document.querySelectorAll('[role="dialog"] input[type="checkbox"]:not(:disabled)')].slice(0,4).forEach(input=>input.click())`,
      });
      await new Promise((resolve) => setTimeout(resolve, 200));
      const dialog = await command("Runtime.evaluate", {
        expression: `(()=>{const modal=document.querySelector('[role="dialog"]');const items=modal.querySelectorAll('button:not(:disabled),input:not(:disabled),a[href]');items[0].focus();document.dispatchEvent(new KeyboardEvent('keydown',{key:'Tab',shiftKey:true,bubbles:true}));return JSON.stringify({selected:modal.textContent.includes('4 selected'),canSave:[...modal.querySelectorAll('button')].some(button=>button.textContent.includes('Add to Featured')&&!button.disabled),trapped:document.activeElement===items[items.length-1],viewport:window.innerWidth,width:modal.scrollWidth,overflow:modal.scrollWidth>modal.clientWidth+1});})()`,
        returnByValue: true,
      });
      const check = JSON.parse(dialog.result.value);
      if (!check.selected || !check.canSave || !check.trapped)
        throw new Error("Featured dialog selection or focus trap failed");
      results.push({ page: "featured-dialog", device: name, ...check });
      const shot = await command("Page.captureScreenshot", { format: "png" });
      await fs.writeFile(
        `.qa/screenshots/featured-dialog-${name}.png`,
        Buffer.from(shot.data, "base64"),
      );
      await command("Runtime.evaluate", {
        expression: `document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))`,
      });
    }
  }
}
await fs.writeFile(
  ".qa/browser-report.json",
  JSON.stringify({ results, errors }, null, 2),
);
console.log(
  JSON.stringify({
    pages: results.length,
    overflow: results.filter((item) => item.overflow),
    errors,
  }),
);
await command("Browser.close").catch(() => {});
socket.close();
if (results.some((item) => item.overflow) || errors.length)
  process.exitCode = 1;
