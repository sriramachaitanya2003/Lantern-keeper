const puppeteer = require('puppeteer');

async function testWebsite() {
  console.log('Launching Puppeteer browser...');
  const browser = await puppeteer.launch({
    headless: 'new',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--enable-webgl',
      '--ignore-gpu-blocklist'
    ]
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });

  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const url = req.url();
    if (url.startsWith('https://fonts.googleapis.com') || url.startsWith('https://fonts.gstatic.com')) {
      req.respond({ status: 200, contentType: 'text/css', body: '' });
    } else {
      req.continue();
    }
  });

  const consoleLogs = [];
  const consoleErrors = [];
  const pageErrors = [];

  page.on('console', (msg) => {
    const text = msg.text();
    const type = msg.type();
    console.log(`[BROWSER ${type.toUpperCase()}] ${text}`);
    consoleLogs.push({ type, text });
    if (type === 'error') consoleErrors.push(text);
  });

  page.on('pageerror', (err) => {
    console.error('[BROWSER PAGE ERROR]', err.message);
    pageErrors.push(err.message);
  });

  console.log('Navigating to http://127.0.0.1:4173/ ...');
  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded' });

  await page.waitForSelector('.loader-begin-btn', { timeout: 30000 });
  await new Promise((r) => setTimeout(r, 400));
  await page.screenshot({ path: 'shot-0-loader.png' });
  console.log('Saved shot-0-loader.png');
  await page.click('.loader-begin-btn');
  await new Promise((r) => setTimeout(r, 1200));

  const scenes = [
    { name: 'Ch 1: Dusk at Hut', progress: 0.015, shot: 'shot-1-hut.png' },
    { name: 'Ch 2: Pine Trail', progress: 0.165, shot: 'shot-2-pines.png' },
    { name: 'Ch 3: Mirror Tarn', progress: 0.30, shot: 'shot-3-tarn.png' },
    { name: 'Ch 4: Rope Bridge', progress: 0.44, shot: 'shot-4-bridge.png' },
    { name: 'Ch 5: Mountain Shrine', progress: 0.575, shot: 'shot-5-shrine.png' },
    { name: 'Ch 6: Snow Ridge', progress: 0.71, shot: 'shot-6-ridge.png' },
    { name: 'Ch 7: Summit Beacon', progress: 0.84, shot: 'shot-7-summit.png' },
    { name: 'Ch 8: Village Below', progress: 0.96, shot: 'shot-8-village.png' }
  ];

  for (const scene of scenes) {
    console.log(`\n--- Testing ${scene.name} (${scene.progress}) ---`);
    await page.evaluate((targetP) => {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      window.scrollTo({ top: maxScroll * targetP, behavior: 'auto' });
      window.dispatchEvent(new Event('scroll'));
    }, scene.progress);

    await new Promise((r) => setTimeout(r, 1500));

    const info = await page.evaluate(() => ({
      chapter: document.querySelector('.progress-chapter-info .chapter-name')?.textContent || '',
      subtitle: document.querySelector('.story-subtitle')?.textContent || '',
      stats: document.querySelector('.brand-stats')?.textContent || ''
    }));
    console.log(`Chapter: ${info.chapter} | ${info.subtitle} | Stats: ${info.stats}`);

    await page.screenshot({ path: scene.shot });
    console.log(`Saved ${scene.shot}`);
  }

  // Test Flare pulse button
  await page.click('.flare-btn');
  await new Promise((r) => setTimeout(r, 250));
  console.log('Flare pulse triggered cleanly');

  // Test Tech Breakdown modal
  await page.click('.tech-btn');
  await new Promise((r) => setTimeout(r, 400));
  await page.screenshot({ path: 'shot-tech.png' });
  console.log('Saved shot-tech.png');
  await page.keyboard.press('Escape');
  await new Promise((r) => setTimeout(r, 250));

  // Test Journal Gallery modal showing all 6 Memory Cairn paintings
  await page.click('.journal-btn');
  await new Promise((r) => setTimeout(r, 600));
  await page.screenshot({ path: 'shot-journal.png' });
  console.log('Saved shot-journal.png');
  await page.keyboard.press('Escape');
  await new Promise((r) => setTimeout(r, 250));

  // Test ZEN (Cinema Mode) toggle
  await page.click('.cinema-btn');
  await new Promise((r) => setTimeout(r, 200));
  const hiddenCheck = await page.$('.story-overlay-container');
  console.log('HUD hidden in ZEN mode:', hiddenCheck === null);
  await page.click('.cinema-btn');

  // Test Walk Again button & Auto-Walk Cruise toggle
  const hasWalkAgain = await page.$eval('.walk-again-btn', (el) => Boolean(el)).catch(() => false);
  console.log('Walk Again visible at end:', hasWalkAgain);

  await page.click('.walk-again-btn');
  await new Promise((r) => setTimeout(r, 2600));
  const resetChapter = await page.$eval('.progress-chapter-info .chapter-name', (el) => el.textContent);
  console.log('Chapter after Walk Again:', resetChapter);

  await page.setViewport({ width: 390, height: 844 });
  await new Promise((r) => setTimeout(r, 600));
  await page.screenshot({ path: 'shot-mobile.png' });
  console.log('Saved shot-mobile.png');

  console.log('\n================================');
  console.log('Total Console Errors:', consoleErrors.length);
  console.log('Total Page Exceptions:', pageErrors.length);
  console.log('================================\n');

  await browser.close();

  if (consoleErrors.length > 0 || pageErrors.length > 0) {
    process.exit(1);
  }
}

testWebsite().catch((err) => {
  console.error('Puppeteer test crashed:', err);
  process.exit(1);
});
