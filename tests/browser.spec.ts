import { test, expect, Page } from "@playwright/test";
async function fits(p: Page) {
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBeTruthy();
}
async function register(page: Page) {
  await page.goto("/?auth=register");

  await page
    .getByLabel("Email address")
    .fill("qa" + crypto.randomUUID() + "@example.org");
  await page.getByLabel("Password").fill(crypto.randomUUID());
  await page.getByText("Create account").click();
  await page.locator("dialog input[name=terms]").check();
  await page.getByText("Accept and continue").click();
  await expect(page.getByRole("link", { name: /Café website/ })).toBeVisible();
}
test("sample approval and change review", async ({ page: p, browser }) => {
  test.skip(!process.env.LIVE_TEST, "Requires live AI");
  test.setTimeout(300000);
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("/");
  await expect(p.getByText("Try a sample")).toBeVisible({ timeout: 20000 });
  await p.screenshot({
    animations: "disabled",
    path: "test-results/access.png",
  });
  await register(p);
  await p.getByRole("link", { name: /Café website/ }).click();
  await p.getByText("Analyse request").click();
  if (process.env.LIVE_TEST) {
    await expect(
      p.getByText("Extract requirements with AI", { exact: true }).first(),
    ).toBeVisible({ timeout: 20000 });
    await expect(p.getByText(/Waiting for (OpenRouter|Sarvam)/)).toBeVisible({
      timeout: 20000,
    });
    await p.screenshot({
      path: "test-results/progress.png",
      animations: "disabled",
    });
  }
  await expect(
    p
      .getByText("Create review link")
      .or(p.locator('div[role="alert"]:has(button)')),
  ).toBeVisible({
    timeout: 125000,
  });
  await expect(p.locator('div[role="alert"]:has(button)')).toHaveCount(0);
  const quote = p.locator(".evidence summary").first();
  await quote.click();
  await expect(p.locator(".evidence mark").first()).toHaveText(
    /website for my cafe/i,
  );
  await p.screenshot({ animations: "disabled", path: "test-results/desk.png" });
  await quote.click();
  for (const width of [768, 375]) {
    await p.setViewportSize({ width, height: 844 });
    await fits(p);
  }
  await p.screenshot({
    animations: "disabled",
    path: "test-results/mobile.png",
  });
  await p.getByText("Create review link").click();
  const client = await browser.newPage({
    viewport: { width: 375, height: 812 },
  });
  await client.goto(await p.getByLabel("Client link").inputValue());
  await client.locator("input[name=terms]").check();
  await client.locator("textarea").first().fill("No, launch without checkout.");
  await client.screenshot({ path: "test-results/client.png" });
  await fits(client);
  for (const [i, action] of ["Send answer", "Skip", "Not decided"].entries()) {
    await client.getByRole("button", { name: action }).nth(i).click();
    await expect(client.locator("article").nth(i)).toContainText("recorded");
  }
  await client.close();
  await p.getByRole("button", { name: "Refresh" }).click();
  await p.getByText("Review & approve").click();
  await p.getByText("Accept into draft").click();
  await expect(p.getByText("I approve", { exact: false })).toBeVisible();
  await p
    .locator("summary")
    .filter({ hasText: "Decision trail" })
    .first()
    .click();
  await expect(p.locator(".trace").first()).toContainText(
    "No, launch without checkout.",
  );
  await expect(p.locator(".trace").first()).toContainText(
    "Accepted into draft",
  );
  await p.getByRole("checkbox").first().check();
  await p.getByRole("checkbox").last().check();
  await p.getByRole("button", { name: "Approve version 1" }).click();
  const downloaded = p.waitForEvent("download");
  await p.getByText("Export PDF").click();
  expect((await downloaded).url()).toMatch(/^blob:/);
  expect((await downloaded).suggestedFilename()).toContain("v1.pdf");
  const pid = new URL(p.url()).searchParams.get("project");
  expect(
    (await p.request.get("/api/projects/" + pid + "/versions/1/pdf")).status(),
  ).toBe(403);
  await p.getByRole("button", { name: "Change Radar" }).click();
  await p.getByText("Use sample follow-up").click();
  await expect(p.locator("textarea")).toHaveValue(/delivery tracking/);
  await p.getByText("Compare with v1").click();
  await expect(p.getByText(/Last AI comparison/)).toBeVisible({
    timeout: 125000,
  });
  const keep = p.getByRole("button", { name: "Keep both as separate items" });
  if (await keep.isVisible()) await keep.click();
  else await p.getByText("Accept into draft").click();
  await expect(p.getByText("Added · accepted", { exact: false })).toBeVisible();
  await fits(p);
  await p.getByText("Review & approve").click();
  const tracking = p.getByRole("checkbox", { name: /delivery tracking/ });
  await tracking.check();
  await expect(p.locator(".compare")).toContainText("1 retained · 1 added");
  await p.getByRole("checkbox").last().check();
  await p.getByRole("checkbox").first().uncheck();
  await expect(p.getByRole("checkbox").last()).not.toBeChecked();
  await expect(p.locator(".compare")).toContainText("1 removed");
  await p.getByRole("checkbox").last().check();
  await p.getByRole("button", { name: "Approve version 2" }).click();
  await expect(p.getByText("Changes from v1")).toBeVisible();
  await expect(p.locator(".compare")).toContainText("1 added · 1 removed");
  await fits(p);
  await p.goto("/?dashboard");
  const dashboardDownload = p.waitForEvent("download");
  await p.getByRole("button", { name: /Export .* PDF/ }).click();
  expect((await dashboardDownload).url()).toMatch(/^blob:/);
  expect((await dashboardDownload).suggestedFilename()).toContain("v2.pdf");
  expect(errors).toEqual([]);
});
test("new intake, retry and safe rendering", async ({ page: p }) => {
  await register(p);
  await p.getByText("New project").last().click();
  await p.getByLabel("Project name").fill("<script>alert(1)</script>");
  if (
    !process.env.LIVE_TEST &&
    (await p.getByRole("button", { name: "Analyse request" }).isDisabled())
  ) {
    await expect(
      p.getByText(/Analysis requires a configured AI provider/),
    ).toBeVisible();
    await p.getByRole("link", { name: "Check provider settings" }).click();
    await expect(
      p.getByRole("heading", { name: "Account settings" }),
    ).toBeVisible();
    return;
  }
  await p.locator("textarea").fill("   ");
  await p.getByText("Analyse request").click();
  await expect(p.locator('div[role="alert"]:has(button)')).toBeVisible();
  if (!process.env.LIVE_TEST) return;
  await p.locator("textarea").fill("Build a mobile site.");
  await p.getByText("Analyse request").click();
  await expect(p.getByText("Priority questions")).toBeVisible({
    timeout: 125000,
  });
  await p.goto("/?dashboard");
  await expect(p.getByText("<script>alert(1)</script>")).toHaveCount(1);
});

test("public landing, navigation and reduced motion", async ({ page: p }) => {
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.goto("/");
  for (const width of [1440, 768, 390, 320]) {
    await p.setViewportSize({ width, height: 840 });
    await fits(p);
  }
  await p.getByRole("button", { name: "Next request" }).press("Enter");
  await expect(p.locator(".requestBody")).toContainText("weekend bookings");
  await p.getByRole("link", { name: "Use this request" }).click();
  await expect(p).toHaveURL(/sample=studio/);
  await p.goto("/");
  await p.getByText("Can AI approve a requirement?").click();
  await expect(p.getByText(/Approval requires/)).toBeVisible();
  await p.getByText("Sign in", { exact: true }).click();
  await expect(p.getByText("Welcome back")).toBeVisible();
});

test("sample library, project controls, progress and persistent theme", async ({
  page: p,
}) => {
  test.skip(!process.env.LIVE_TEST, "Requires live AI");
  await p.goto("/?samples");
  await p.getByRole("button", { name: /Studio booking/ }).click();
  const downloading = p.waitForEvent("download");
  await p.getByLabel("Download TXT").click();
  expect((await downloading).suggestedFilename()).toBe("studio.txt");
  await p.getByRole("link", { name: "Use sample" }).click();
  await expect(p.getByText("Create your account")).toBeVisible();
  await register(p);
  await p.getByRole("button", { name: "Pin Café website" }).click();
  await expect(
    p.getByRole("button", { name: "Unpin Café website" }),
  ).toHaveAttribute("aria-pressed", "true");
  await p.getByRole("button", { name: "Rename Café website" }).click();
  await p.getByLabel("Project name").fill("Northwind");
  await p.getByRole("button", { name: "Save", exact: true }).click();
  await expect(p.getByRole("link", { name: /Northwind/ })).toBeVisible();
  await p.getByRole("link", { name: "Samples" }).click();
  await p.getByRole("button", { name: /Studio booking/ }).click();
  await p.getByRole("link", { name: "Use sample" }).click();
  await expect(p.getByLabel("Project name")).toHaveValue("Studio booking");
  await expect(p.locator("textarea")).toHaveValue(/weekend bookings/);
  await p.getByText("Analyse request").click();
  await expect(p.getByText("Priority questions")).toBeVisible({
    timeout: 125000,
  });
  await expect(p.locator("b.CONFLICTING")).toHaveCount(2);
  await p.getByRole("link", { name: "Dashboard" }).click();
  await expect(p.getByRole("link", { name: /Northwind/ })).toBeVisible();
  await p.getByRole("searchbox").fill("Studio");
  await expect(p.locator(".projectRow")).toHaveCount(1);
  await p.getByRole("searchbox").clear();
  await p.getByRole("button", { name: "Pinned", exact: true }).click();
  await expect(p.locator(".projectRow")).toHaveCount(1);
  await p.getByRole("button", { name: "All", exact: true }).click();
  await p.screenshot({
    animations: "disabled",
    path: "test-results/dashboard.png",
  });
  await p.getByLabel("Toggle light and dark mode").click();
  await p.reload();
  await expect(p.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(p.getByRole("link", { name: /Northwind/ })).toBeVisible();
  await p.screenshot({
    animations: "disabled",
    path: "test-results/dashboard-dark.png",
  });
  for (const width of [768, 390, 320]) {
    await p.setViewportSize({ width, height: 844 });
    await fits(p);
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.screenshot({
    animations: "disabled",
    path: "test-results/dashboard-mobile.png",
  });
  await p.getByRole("link", { name: "Samples" }).click();
  await expect(
    p.getByRole("heading", { name: "Sample library" }),
  ).toBeVisible();
  await fits(p);
  await p.screenshot({
    animations: "disabled",
    path: "test-results/library.png",
  });
});

test("account consent, preferences, password and permanent deletion", async ({
  page: p,
}) => {
  const email = "qa" + crypto.randomUUID() + "@example.org",
    password = crypto.randomUUID(),
    next = crypto.randomUUID();
  await p.goto("/?legal=privacy");
  await expect(
    p.getByRole("heading", { name: "Privacy Notice" }),
  ).toBeVisible();
  await p.goto("/?auth=register");
  await p.getByLabel("Email address").fill(email);
  await p.getByLabel("Password").fill(password);
  await expect(p.locator("input[name=terms]")).toHaveCount(0);
  await p.getByText("Create account").click();
  const consent = p.getByRole("dialog");
  await expect(consent).toBeVisible();
  await expect(p).toHaveURL(/dashboard/);
  await p.setViewportSize({ width: 360, height: 740 });
  await fits(p);
  await p.screenshot({ path: "test-results/consent.png" });
  await p.goto("/");
  await expect(p.getByText("Try a sample")).toBeVisible();
  await expect(consent).toHaveCount(0);
  await p.getByRole("link", { name: "Dashboard" }).click();
  await p.getByText("Accept and continue").click();
  await expect(p.locator("input[name=terms]:invalid")).toHaveCount(1);
  await p.locator("input[name=terms]").check();
  await p.getByText("Accept and continue").click();
  await expect(p.getByRole("link", { name: "Account settings" })).toBeVisible();
  await p.goto("/");
  await expect(p.getByText("Try a sample")).toBeVisible();
  await p.getByRole("link", { name: "Dashboard" }).click();
  await expect(p.getByRole("link", { name: "Account settings" })).toBeVisible();
  await expect(consent).toHaveCount(0);
  await p.setViewportSize({ width: 1280, height: 800 });
  const gear = p.getByRole("link", { name: "Account settings" });
  await gear.click();
  await p.getByLabel("Display name").fill("Alex River");
  await p.getByLabel("Organisation").fill("River Studio");
  await p.locator("select[name=link_days]").selectOption("3");
  await p.locator("input[name=allow_sarvam]").uncheck();
  const nvidia = p.getByLabel("Allow NVIDIA processing");
  await expect(nvidia).not.toBeChecked();
  await nvidia.check();
  await p.getByText("Save preferences").click();
  await expect(
    p.getByText("Preferences saved.", { exact: false }),
  ).toBeVisible();
  await p.reload();
  await expect(p.getByLabel("Display name")).toHaveValue("Alex River");
  await expect(p.locator("input[name=allow_sarvam]")).not.toBeChecked();
  await expect(nvidia).toBeChecked();
  await expect(p.locator("select[name=link_days]")).toHaveValue("3");
  await p.screenshot({
    animations: "disabled",
    path: "test-results/settings.png",
  });
  await p.setViewportSize({ width: 360, height: 780 });
  await p.locator(".bar .themeSwitch").click();
  await fits(p);
  await p.screenshot({
    animations: "disabled",
    path: "test-results/settings-phone.png",
  });
  await p.getByLabel("Current password").fill(password);
  await p.getByLabel("New password", { exact: true }).fill(next);
  await p.getByLabel("Repeat new password").fill(next);
  await p.getByText("Update password").click();
  await expect(p.getByText(/Password updated/)).toBeVisible();
  await p.getByLabel("Email address").fill(email);
  await p.getByLabel("Password").fill(next);
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await gear.click();
  await p.getByRole("button", { name: /Delete account/ }).click();
  await p.locator(".danger input[name=password]").fill(next);
  await p.getByLabel("Type DELETE").fill("DELETE");
  await p.getByText("Permanently delete my account").click();
  await expect(p.getByText("Account deleted.")).toBeVisible();
  expect((await p.request.get("/api/account")).status()).toBe(401);
});

test("sidebar still works when browser storage is blocked", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("Storage blocked", "SecurityError");
      },
    });
  });
  await register(page);
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await expect(
    page.getByRole("button", { name: "Expand sidebar" }),
  ).toBeVisible();
});

test("sidebar collapses, remembers navigation and keeps mobile labels", async ({
  page: p,
}) => {
  await register(p);
  const aside = p.locator("#workspace-sidebar");
  const toggle = p.getByRole("button", { name: "Collapse sidebar" });
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await p.locator(".shell").evaluate((shell) => {
    shell.addEventListener("transitionrun", (event) => {
      if ((event as TransitionEvent).propertyName === "grid-template-columns") {
        shell.setAttribute("data-animated", "true");
      }
    });
  });
  await toggle.press("Enter");
  await expect(p.locator(".shell")).toHaveAttribute("data-animated", "true");
  await expect(aside).toHaveCSS("width", "76px");
  const projects = aside.getByRole("link", { name: "Projects" });
  await projects.hover();
  await expect(projects.locator("span")).toHaveCSS("opacity", "1");
  await p.screenshot({
    path: "test-results/sidebar.png",
    animations: "disabled",
  });
  await projects.click();
  await p.waitForURL("**/?projects");
  await p.reload();
  const expand = p.getByRole("button", { name: "Expand sidebar" });
  await expect(expand).toHaveAttribute("aria-expanded", "false");
  await expect(aside).toHaveCSS("width", "76px");
  await p.setViewportSize({ width: 375, height: 820 });
  await expect(expand).toBeHidden();
  await expect(projects.locator("span")).toHaveCSS("opacity", "1");
  await fits(p);
  await p.setViewportSize({ width: 1024, height: 760 });
  await expand.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(aside).not.toHaveCSS("width", "76px");
  await fits(p);
});

test("loading state follows the session request", async ({ page: p }) => {
  let release!: () => void;
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  await p.route("**/api/session", async (route) => {
    await ready;
    await route.continue();
  });
  await p.goto("/");
  try {
    await expect(p.getByText("Opening ScopeSignal…")).toBeVisible();
    await expect(p.locator(".opening .placeholder")).toHaveCount(2);
  } finally {
    release();
  }
  await expect(p.getByText("Create a brief")).toBeVisible();
  await expect(p.locator(".opening")).toHaveCount(0);
});

test("Blob downloads and unavailable pages", async ({ page: p }) => {
  const pageErrors: string[] = [];
  p.on("pageerror", (e) => pageErrors.push(e.message));
  const response = await p.goto("/");
  expect(response?.headers()["content-security-policy"]).toContain("nonce-");
  await expect(p.locator('link[rel="icon"][href*="icon.svg"]')).toHaveCount(1);
  const checkFile = async (name: string, filename: string) => {
    const event = p.waitForEvent("download");
    await p.getByRole("button", { name, exact: true }).click();
    const file = await event;
    expect(file.url()).toMatch(/^blob:/);
    expect(file.suggestedFilename()).toBe(filename);
    expect(await file.failure()).toBeNull();
  };
  await checkFile("Download sample PDF", "cafe.pdf");
  await p.getByText("Try a sample").click();
  await expect(p.locator("a[download]")).toHaveCount(0);
  for (const ext of ["txt", "docx", "pdf"])
    await checkFile("Download " + ext.toUpperCase(), "cafe." + ext);
  await p.goto("/page-that-is-missing");
  await expect(
    p.getByRole("heading", { name: "Page unavailable" }),
  ).toBeVisible();
  await p.goto("/#review=invalid-link");
  await expect(
    p.getByRole("heading", { name: "Review link unavailable" }),
  ).toBeVisible();
  expect(pageErrors).toEqual([]);
});

test("expired session clears the workspace", async ({ page: p }) => {
  await register(p);
  await p.goto("/?project=missing");
  await expect(
    p.getByRole("heading", { name: "Page unavailable" }),
  ).toBeVisible();
  await p.goto("/?dashboard");
  await expect(p.getByRole("link", { name: /Café website/ })).toBeVisible();
  await p.context().clearCookies();
  await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(
    p.getByRole("heading", { name: "Please sign in again" }),
  ).toBeVisible();
  await expect(p.locator(".shell")).toHaveCount(0);
});

test("logout in another tab hides project data", async ({ page: p }) => {
  await register(p);
  const second = await p.context().newPage();
  await second.goto("/?dashboard");
  await second.getByRole("button", { name: "Sign out" }).click();
  await expect(
    p.getByRole("heading", { name: "Please sign in again" }),
  ).toBeVisible();
  await expect(p.locator(".shell")).toHaveCount(0);
});

test("winter greeting follows local midnight and samples explain later requests", async ({
  page: p,
}) => {
  await p.clock.install({ time: new Date(2026, 11, 31, 23, 58) });
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await p.goto("/");
  const greeting = p.getByText("Happy New Year 2027!");
  await p.getByRole("button", { name: "Pause snowfall" }).click();
  await expect(p.locator(".snowField span").first()).toHaveCSS(
    "animation-play-state",
    "paused",
  );
  await expect(greeting).toHaveCount(0);
  await p.clock.fastForward(121000);
  await expect(greeting).toBeVisible();
  await p.getByRole("button", { name: "Resume snowfall" }).click();
  await p.emulateMedia({ reducedMotion: "reduce" });
  await expect(p.locator(".snowField")).toBeHidden();
  await expect(p.locator("footer a", { hasText: "GitHub" })).toHaveAttribute(
    "href",
    "https://github.com/officialpriyam/scope-signal",
  );
  await p.getByRole("button", { name: "Later request" }).click();
  await expect(p.locator(".caseDetail")).toContainText("loyalty programme");
  await p.getByRole("combobox", { name: "Sample project" }).selectOption("1");
  await expect(p.locator(".caseIntro")).toContainText("weekend bookings");
  await p.clock.fastForward(7 * 86400000);
  await expect(greeting).toHaveCount(0);
  await p.getByRole("button", { name: "Resume snowfall" }).click();
  await expect(p.locator(".snowField")).toBeVisible();
  await expect(p.locator(".snowField span").first()).toHaveCSS(
    "animation-name",
    "driftDown",
  );
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await p.clock.fastForward(120 * 86400000);
  await expect(p.locator(".snowField")).toBeVisible();
});

test("project shortcuts open the right panel and focus the requested section", async ({
  page: p,
}) => {
  await register(p);
  // Only the project detail response is a fixture. No model request or database edits.
  await p.route("**/api/projects/*", async (route) => {
    const response = await route.fetch();
    const work: import("../app/model").Work = await response.json();
    work.project.draft = { file: "sample.txt", items: [], gaps: [] };
    await route.fulfill({ response, json: work });
  });
  await p.getByRole("link", { name: /Café website/ }).click();
  await p.getByRole("button", { name: "No approval yet" }).click();
  await expect(
    p.getByRole("heading", { name: "Approve version 1" }),
  ).toBeVisible();
  await p.getByRole("button", { name: /open questions/ }).click();
  await expect(p.locator("#questions")).toBeFocused();
  await p.getByRole("button", { name: /active items/ }).click();
  await expect(p.locator("#ledger")).toBeFocused();

  await p.getByRole("button", { name: "Versions", exact: true }).click();
  await expect(
    p.getByRole("heading", { name: "Approved versions" }),
  ).toBeVisible();
  await p.getByRole("button", { name: "Change Radar", exact: true }).click();
  await expect(
    p.getByRole("heading", { name: "Scope Change Radar" }),
  ).toBeVisible();
  await p.setViewportSize({ width: 375, height: 840 });
  await fits(p);
});

test("hero decodes and visitor motion choice survives a reload", async ({
  page: p,
}) => {
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.goto("/");
  const image = p.locator(".landscape img");
  await image.evaluate((el: HTMLImageElement) => el.decode());
  expect(
    await image.evaluate((el: HTMLImageElement) => el.naturalWidth),
  ).toBeGreaterThan(0);
  await p.getByRole("button", { name: "Enable animations" }).click();
  await expect(p.locator(".intro h1")).toHaveCSS(
    "animation-name",
    "textArrival",
  );
  await expect(p.locator(".snowField span").first()).toHaveCSS(
    "animation-name",
    "driftDown",
  );
  await p.reload();
  await expect(
    p.getByRole("button", { name: "Pause animations" }),
  ).toBeVisible();
  await p.getByRole("button", { name: "Pause animations" }).click();
  await expect(p.locator(".intro h1")).toHaveCSS("animation-name", "none");
});

test("project deletion uses an in-app dialog with cancellation and confirmation", async ({
  page: p,
}) => {
  await register(p);
  await p.goto("/?projects");
  const remove = p.getByRole("button", { name: "Delete Café website" });
  const dialog = p.getByRole("dialog", { name: "Delete project?" });
  await remove.click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await p.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(remove).toBeFocused();
  await remove.click();
  await dialog.getByRole("button", { name: "Delete project" }).click();
  await expect(remove).toHaveCount(0);
  await p.reload();
  await expect(
    p.getByRole("heading", { name: "Projects", exact: true }),
  ).toBeVisible();
  await expect(remove).toHaveCount(0);
});
