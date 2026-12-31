import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

for (const [name, url, selector] of [
  ["landing", "/", ".heroSpread"],
  ["registration", "/?auth=register", "input[name=email]"],
  ["library", "/?samples", ".library"],
]) {
  test("accessibility scan of " + name, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(url);
    await page.locator(selector).waitFor();
    for (const width of [1320, 375]) {
      await page.setViewportSize({ width, height: 818 });
      for (const scheme of ["light", "dark"]) {
        await page.evaluate(
          (theme) => (document.documentElement.dataset.theme = theme),
          scheme,
        );
        await page.screenshot({
          path: "test-results/" + name + "-" + width + "-" + scheme + ".png",
        });
        const { violations } = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();
        expect
          .soft(
            violations.map((v) => [
              v.id,
              v.nodes.map((n) => [n.target, n.failureSummary]),
            ]),
            name + " " + width + " " + scheme,
          )
          .toEqual([]);
      }
    }
  });
}
