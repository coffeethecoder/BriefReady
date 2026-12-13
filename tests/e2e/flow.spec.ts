import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const BAKERY =
  "Hi! I run a small bakery in Pune. Need a website with 5 pages - Home, Menu, About, Gallery, Contact. Should have online ordering if possible and look clean and modern. I'll send the photos, can you write the text? Need it before Diwali. Budget around 25k.";

test.use({ viewport: { width: 1440, height: 900 } });

test.beforeEach(async ({ page }) => {
  // Clipboard mock: record what the app copies.
  await page.addInitScript(() => {
    const w = window as unknown as { __copied: string[] };
    w.__copied = [];
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async (t: string) => void w.__copied.push(t) },
    });
  });
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

async function analyse(page: Page, text = BAKERY) {
  await page.getByRole("button", { name: "Paste your own request" }).click();
  await page.getByLabel("Paste one project request").fill(text);
  await page.getByRole("button", { name: "Analyse request" }).click();
  await expect(page.getByRole("heading", { name: "Review" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit request" })).toBeVisible();
}

test("1. paste → analyse → labels → hovering an item highlights its mark", async ({ page }) => {
  await analyse(page);
  await expect(page.getByText("Confirmed", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Unclear", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Missing", { exact: true }).first()).toBeVisible();

  const card = page.locator("li", { hasText: '"25k"' }).first();
  const id = (await card.getAttribute("id"))!.replace(/^item-/, "");
  const mark = page.locator(`[data-mark="${id}"]`);
  await expect(mark).toHaveText(/25k/);
  await card.hover();
  await expect(mark).toHaveClass(/outline-2/);
});

test("2. confirm with a note → brief field fills → edited by you", async ({ page }) => {
  await analyse(page);
  const id = await page.locator("li", { hasText: '"25k"' }).first().getAttribute("id");
  const card = page.locator(`[id="${id}"]`);
  await card.getByRole("button", { name: /Actions for/ }).click();
  await page.getByRole("menuitem", { name: "Mark as Confirmed" }).click();
  await card.getByLabel("What was confirmed?").fill("Budget ₹25,000, fixed");
  await card.getByLabel(/How was this confirmed/).fill("Client confirmed on call");
  await card.getByRole("button", { name: "Mark as confirmed" }).click();

  await expect(card.getByText("edited by you")).toBeVisible();
  await expect(card.getByText("Note: Client confirmed on call")).toBeVisible();
  await expect(page.getByLabel("Budget", { exact: true })).toHaveValue("Budget ₹25,000, fixed");
});

test("3. copy questions as email", async ({ page }) => {
  await analyse(page);
  await page.getByRole("tab", { name: /Questions/ }).click();
  const first = await page.getByLabel("Question 1", { exact: true }).inputValue();
  await page.getByRole("button", { name: "Copy as email" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Copied" })).toBeVisible();
  const copied = await page.evaluate(() => (window as unknown as { __copied: string[] }).__copied);
  expect(copied.at(-1)).toContain("Hi [client name],");
  expect(copied.at(-1)).toContain(`1. ${first}`);
});

test("4. rules-only mode shows a quiet note, items and questions", async ({ page }) => {
  await analyse(page);
  await expect(page.getByText(/Checked by rules\. Some requirements may need/)).toBeVisible();
  await expect(page.locator("[id^=item-]").first()).toBeVisible();
  await page.getByRole("tab", { name: /Questions/ }).click();
  await expect(page.getByLabel("Question 1", { exact: true })).toBeVisible();
});

test("5. reload restores the draft; Clear empties it", async ({ page }) => {
  await analyse(page);
  await page.waitForTimeout(700); // draft save is debounced 500 ms
  await page.reload();
  await expect(page.getByRole("button", { name: "Edit request" })).toBeVisible();
  await expect(page.locator("[data-mark]").first()).toBeVisible();

  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Clear" }).click();
  await expect(page.getByLabel("Paste one project request")).toHaveValue("");
  await page.reload();
  await page.getByRole("button", { name: "Paste your own request" }).click(); // no draft: info screen
  await expect(page.getByLabel("Paste one project request")).toHaveValue("");
});

test("6. holds up: bad draft, Back button, too-long paste", async ({ page }) => {
  // A corrupt draft (e.g. from an older version) is dropped with a notice, not a crash.
  await page.evaluate(() =>
    localStorage.setItem(
      "briefready:draft:v1",
      JSON.stringify({ text: "old", result: { items: 1 } }),
    ),
  );
  await page.reload();
  await page.getByRole("button", { name: "Paste your own request" }).click();
  await expect(page.getByText("Your saved draft couldn't be restored")).toBeVisible();

  // Back returns to the info screen instead of leaving the site; Forward returns to the desk.
  await page.goBack();
  await expect(page.getByRole("button", { name: "Try the bakery example" })).toBeVisible();
  await page.goForward();
  const box = page.getByLabel("Paste one project request");
  await expect(box).toBeVisible();

  // A paste over 10,000 characters is kept whole and blocked with a clear count.
  await box.fill("Need a website with 5 pages. ".repeat(400));
  await expect(page.getByText(/too long: shorten by 1,600/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Analyse request" })).toBeDisabled();
});

test("7. client reply confirms the answered point, quoting the reply", async ({ page }) => {
  await analyse(page);
  await page.getByRole("tab", { name: /Questions/ }).click();
  const questions = await page
    .locator('textarea[aria-label^="Question "]')
    .evaluateAll((ts) => ts.map((t) => (t as HTMLTextAreaElement).value));
  const n = questions.findIndex((q) => /budget/i.test(q)) + 1;
  expect(n).toBeGreaterThan(0);

  await page.getByLabel(/Paste their answers/).fill(`Hi!\n${n}. Budget is ₹30,000, fixed.`);
  await page.getByRole("button", { name: "Update from reply" }).click();
  await expect(page.getByText(/^1 point confirmed/)).toBeVisible();
  await expect(page.getByText("from client reply")).toBeVisible();
  await expect(page.getByText("Client replied: “Budget is ₹30,000, fixed.”")).toBeVisible();

  await page.getByRole("tab", { name: "Brief" }).click();
  await expect(page.getByLabel("Budget", { exact: true })).toHaveValue("Budget is ₹30,000, fixed.");
});

test("8. accessibility: no serious or critical axe violations (info, results, mobile)", async ({
  page,
}) => {
  const scan = async (where: string) => {
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    const bad = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(bad.map((v) => `${where}: ${v.id} (${v.nodes.length})`)).toEqual([]);
  };
  await scan("info screen");
  await analyse(page);
  await scan("results");
  await page.getByRole("tab", { name: /Questions/ }).click();
  await scan("questions");
  await page.setViewportSize({ width: 375, height: 812 });
  await scan("mobile");
});
