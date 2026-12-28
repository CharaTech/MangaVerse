/**
 * Visual smoke-check: scrolls through a page section-by-section using
 * native Playwright scrolls (so whileInView animations complete),
 * screenshots both themes, and reports console errors, failed requests,
 * and computed-style probes.
 *
 * Usage: node scripts/screenshot.mjs <url> <outfilePrefix> [viewportWidth]
 * Outputs: <prefix>-light.png and <prefix>-dark.png
 */
import { chromium } from 'playwright';

const [url, prefix, widthArg] = process.argv.slice(2);
const width = Number(widthArg ?? 1440);

const browser = await chromium.launch();

/**
 * Scrolls to every section and the footer with native scrolls so
 * IntersectionObserver-based animations complete, then returns to top.
 *
 * @param {import('playwright').Page} page - Page to scroll.
 * @returns {Promise<void>}
 */
async function scrollThrough(page) {
  const targets = await page.locator('section, footer').all();
  for (const target of targets) {
    await target.scrollIntoViewIfNeeded().catch(() => {});
    await page.waitForTimeout(800);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(600);
}

/**
 * Captures one theme variant.
 *
 * @param {'light'|'dark'} theme - Theme to capture.
 * @returns {Promise<{probes: object, consoleErrors: string[], failedRequests: string[]}>}
 */
async function capture(theme) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  const consoleErrors = [];
  const failedRequests = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('response', (response) => {
    if (response.status() >= 400) failedRequests.push(`${response.status()} ${response.url()}`);
  });

  await page.addInitScript((themeValue) => {
    window.localStorage.setItem('mv-theme', themeValue);
  }, theme);

  await page.goto(url, { waitUntil: 'networkidle', timeout: 45000 }).catch((error) => {
    console.error(`NAV ERROR: ${error.message}`);
  });
  await page.waitForTimeout(2500);
  await scrollThrough(page);

  const outfile = `${prefix}-${theme}.png`;
  await page.screenshot({ path: outfile, fullPage: true });

  const probes = await page.evaluate(() => {
    const bodyStyle = getComputedStyle(document.body);
    const heroHeading = document.querySelector('h1');
    const emailInput = document.querySelector('input[type="email"], input[placeholder*="@"]');
    const motionEls = [...document.querySelectorAll('[style*="opacity"]')];
    const stuckInvisible = motionEls.filter(
      (element) => Number(getComputedStyle(element).opacity) < 0.5
    ).length;
    const sections = [...document.querySelectorAll('section')];
    return {
      bodyBg: bodyStyle.backgroundColor,
      headingFont: heroHeading ? getComputedStyle(heroHeading).fontFamily.slice(0, 40) : null,
      emailInputBox: emailInput
        ? (() => {
            const rect = emailInput.getBoundingClientRect();
            return { w: Math.round(rect.width), h: Math.round(rect.height) };
          })()
        : null,
      sectionCount: sections.length,
      stuckInvisible,
      motionElementCount: motionEls.length,
      scrollHeight: document.documentElement.scrollHeight,
    };
  });

  await page.close();
  return { probes, consoleErrors, failedRequests };
}

const light = await capture('light');
const dark = await capture('dark');
console.log(JSON.stringify({ light, dark }, null, 2));
await browser.close();
