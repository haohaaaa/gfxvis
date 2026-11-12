import { expect, test } from "@playwright/test";

test.describe("微积分板块 (Calculus) E2E 冒烟测试", () => {
  test("微积分文章加载、KaTeX 渲染与向量场 Canvas 交互", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/posts/calculus/fields-and-operators");
    await page.waitForLoadState("domcontentloaded");

    // 1. 验证标题与 KaTeX 渲染
    await expect(page).toHaveTitle(/场论基础/);
    await expect(page.locator(".katex").first()).toBeVisible();
    await expect(page.locator(".katex-error")).toHaveCount(0);

    // 2. 验证 Canvas 画布挂载并执行预设切换
    const radialBtn = page
      .getByRole("tab", { name: /径向场/ })
      .or(page.getByRole("button", { name: /径向场/ }));
    await radialBtn.scrollIntoViewIfNeeded();
    await radialBtn.click({ force: true });
    await expect(page.locator("canvas").first()).toBeVisible();

    // 3. 验证无运行时未捕获异常
    expect(errors).toEqual([]);
  });

  test("微积分地基文章加载、KaTeX 渲染与三个交互组件运行正常", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto(
      "/posts/calculus/calculus-foundations-continuity-and-theorems",
    );
    await page.waitForLoadState("domcontentloaded");

    // 1. 验证标题与 KaTeX 渲染
    await expect(page).toHaveTitle(/微积分的分析学地基/);
    await expect(page.locator(".katex").first()).toBeVisible();
    await expect(page.locator(".katex-error")).toHaveCount(0);

    // 2. 验证 ε-δ 交互 Tab 切换与 Canvas 渲染
    const jumpTab = page.getByRole("tab", { name: /跳跃间断/ });
    await jumpTab.scrollIntoViewIfNeeded();
    await jumpTab.click();
    await expect(page.getByText("越界 (FAIL)")).toBeVisible();

    // 3. 验证光滑性放大镜 Tab 切换
    const cornerTab = page.getByRole("tab", { name: /C⁰ 尖角/ });
    await cornerTab.scrollIntoViewIfNeeded();
    await cornerTab.click();
    await expect(page.getByText(/-1\.00/)).toBeVisible();

    // 4. 验证介值定理与中值定理切换
    const mvtTab = page.getByRole("tab", { name: /拉格朗日中值定理/ });
    await mvtTab.scrollIntoViewIfNeeded();
    await mvtTab.click();
    await expect(page.getByText(/割线平均斜率/)).toBeVisible();

    // 5. 验证无运行时未捕获异常
    expect(errors).toEqual([]);
  });
});
