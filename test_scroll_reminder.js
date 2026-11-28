// Simple puppeteer script to verify scroll reminder location
const puppeteer = require('puppeteer');
(async () => {
  const browser = await puppeteer.launch({headless: true});
  const page = await browser.newPage();
  await page.goto('http://localhost:3001', {waitUntil: 'networkidle2'});
  // Wait for the scroll reminder element to appear (it appears after load, but may be hidden initially)
  await page.waitForSelector('.scroll-reminder', {visible: true, timeout: 5000}).catch(()=>{});
  const el = await page.$('.scroll-reminder');
  if (!el) {
    console.log('Scroll reminder not found');
  } else {
    const box = await el.boundingBox();
    console.log('Scroll reminder found at', box);
    // Take screenshot
    await page.screenshot({path: 'scroll-reminder.png', fullPage: false});
    console.log('Screenshot saved as scroll-reminder.png');
  }
  await browser.close();
})();
