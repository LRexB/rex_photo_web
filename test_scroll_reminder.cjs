// Puppeteer script to verify scroll reminder location
const puppeteer = require('puppeteer');
(async () => {
  const browser = await puppeteer.launch({headless: true});
  const page = await browser.newPage();
  await page.goto('http://localhost:3001', {waitUntil: 'networkidle2'});
  // Wait for scroll reminder to be visible (it may have opacity animation)
  try {
    await page.waitForSelector('.scroll-reminder', {visible: true, timeout: 8000});
  } catch (e) {
    console.log('Scroll reminder not visible');
    await browser.close();
    return;
  }
  const el = await page.$('.scroll-reminder');
  const box = await el.boundingBox();
  console.log('Scroll reminder bounding box:', box);
  // Screenshot for manual verification
  await page.screenshot({path: 'scroll-reminder.png'});
  console.log('Screenshot saved as scroll-reminder.png');
  await browser.close();
})();
