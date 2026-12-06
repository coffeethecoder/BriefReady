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
  await expect(page.getByRole("status")).toHaveText("Copied");
  const copied = await page.evaluate(() => (window as unknown as { __copied: string[] }).__copied);
  expect(copied.at(-1)).toContain("Hi [client name],");
  expect(copied.at(-1)).toContain(`1. ${first}`);
});

test("4. rules-only mode shows the banner, items and questions", async ({ page }) => {
  await analyse(page);
  await expect(
    page.getByText(/Rules-based result: the AI step was off or unavailable/),
  ).toBeVisible();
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
