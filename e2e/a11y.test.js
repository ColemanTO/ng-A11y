// Runs axe-core against the demo page in its initial state, after a failed
// form submit, and with the modal open.
// Run with `npm run test:a11y` (requires Chrome; set CHROME_BIN to override).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const puppeteer = require('puppeteer-core');
const { Launcher } = require('chrome-launcher');
const { startServer } = require('./server');

const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
let server, browser, page;

function format(violations) {
  return violations.map(v =>
    `${v.id} (${v.impact}): ${v.help}\n` +
    v.nodes.map(n => `    ${n.target.join(' ')}`).join('\n')
  ).join('\n');
}

async function scan() {
  const results = await page.evaluate(tags =>
    axe.run(document, { runOnly: { type: 'tag', values: tags } }), tags);
  return results.violations;
}

before(async () => {
  let origin;
  ({ server, origin } = await startServer());

  const executablePath = process.env.CHROME_BIN || Launcher.getFirstInstallation();
  browser = await puppeteer.launch({ executablePath, headless: true, args: ['--no-sandbox'] });
  page = await browser.newPage();
  await page.goto(`${origin}/examples/index.html`);
  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
});

after(async () => {
  if (browser) await browser.close();
  if (server) server.close();
});

test('demo page has no WCAG 2.2 A/AA violations', async () => {
  const violations = await scan();
  assert.equal(violations.length, 0, '\n' + format(violations));
});

test('demo page after a failed form submit has no WCAG 2.2 A/AA violations', async () => {
  await page.click('form[name="theForm"] button[type="submit"]');
  // nga11y-validation sets the ARIA attributes when an invalid field loses focus
  for (const id of ['firstName', 'email']) {
    await page.focus(`#${id}`);
    await page.keyboard.press('Tab');
    await page.waitForSelector(`#${id}[aria-invalid="true"][aria-describedby~="${id}Error"]`);
  }
  const violations = await scan();
  assert.equal(violations.length, 0, '\n' + format(violations));
});

test('demo page with the modal open has no WCAG 2.2 A/AA violations', async () => {
  await page.click('button[ng-click="vm.open()"]');
  await page.waitForSelector('.dialog');
  const violations = await scan();
  assert.equal(violations.length, 0, '\n' + format(violations));
});
