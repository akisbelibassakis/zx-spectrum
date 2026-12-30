// The QL on its desk in the real page (needs Playwright; skipped without it): `node test/ql-desk-test.js`
// boots Minerva on the desk, presses F1 on the drawn keyboard, types on the PC keys, switches to a Spectrum and back, tries a BEEP.
'use strict';
const { spawn } = require('child_process'), path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.log('ql-desk: Playwright is not installed, skipped'); process.exit(0); }

const PORT = 8061;
(async () => {
  const srv = spawn('node', [path.join(__dirname, '..', 'serve.js'), String(PORT)], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 600));
  let bad = 0; const check = (n, c) => { if (!c) { bad++; console.log('FAIL', n); } else console.log('ok  ', n); };
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    await ctx.addInitScript(() => localStorage.setItem('zxTimelineSeen', '1'));
    const page = await ctx.newPage(); const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const px = () => page.evaluate(() => { const c = document.querySelector('#deskql canvas'), d = c.getContext('2d').getImageData(0, 0, 512, 256).data; let red = 0, white = 0, green = 0;
      for (let i = 0; i < d.length; i += 4) { if (d[i] === 255 && d[i + 1] === 0 && d[i + 2] === 0) red++; else if (d[i] === 255 && d[i + 1] === 255 && d[i + 2] === 255) white++; else if (d[i] === 0 && d[i + 1] === 255 && d[i + 2] === 0) green++; } return { red, white, green }; });
    const frames = () => page.evaluate(() => DeskQL.ql.frame);
    const waitFrames = async n => { const f0 = await frames(); while ((await frames()) < f0 + n) await page.waitForTimeout(100); };
    const slow = async text => { for (const ch of text) { await page.keyboard.press(ch === ' ' ? 'Space' : ch === '+' ? 'Shift+Equal' : /[A-Z]/.test(ch) ? 'Shift+Key' + ch : /[a-z]/.test(ch) ? 'Key' + ch.toUpperCase() : /\d/.test(ch) ? 'Digit' + ch : ch); await page.waitForTimeout(160); } };

    await page.goto(`http://localhost:${PORT}/?machine=ql`);
    await waitFrames(260);
    let p = await px();
    check('the QL desk is up: the monitor shows the start menu (red box, white text)', p.red > 1500 && p.white > 400);
    check('the Spectrum room is hidden', await page.evaluate(() => document.body.classList.contains('mql') && getComputedStyle(document.querySelector('.room')).display === 'none'));
    await page.click('#deskql .kq[data-k="F1"]');                   // F1 on the drawn keyboard
    await waitFrames(500);
    p = await px();
    check('F1 (clicked): SuperBASIC, the white and the red window', p.white > 30000 && p.red > 30000);
    await slow('PRINT 2'); await page.keyboard.press('Shift+Equal'); await page.waitForTimeout(160); await slow('2'); await page.keyboard.press('Enter'); await waitFrames(60);
    p = await px();
    check('PC keys: the line was typed (green text) and PRINT 2+2 answered', p.green > 20);
    // to a Spectrum and back: the QL waits as it was left
    await page.keyboard.press('Alt+Digit3'); await page.waitForTimeout(600);
    check('Alt+3: the 48K desk, the QL desk is gone', await page.evaluate(() => document.getElementById('deskql').hidden && !document.body.classList.contains('mql')));
    await page.keyboard.press('Alt+Digit5'); await page.waitForTimeout(600);
    p = await px();
    check('Alt+5: the QL is back as it was (still SuperBASIC)', await page.evaluate(() => !document.getElementById('deskql').hidden) && p.white > 30000);
    // sound: BEEP sets the IPC's sound
    await slow('BEEP 20000,10'); await page.keyboard.press('Enter'); await waitFrames(40);
    check('BEEP reaches the sound part (the IPC gets pitch + 1)', await page.evaluate(() => DeskQL.ql.sound && DeskQL.ql.sound.pitch1 === 11));
    // the cartridge panel: the rack opens it, a new cartridge goes into drive 1, DIR makes the tape turn
    await page.click('#deskql .rack'); await page.waitForTimeout(200);
    check('the cartridge rack opens the panel', await page.evaluate(() => !document.querySelector('#deskql .qcarts').hidden));
    await page.click('#deskql .qcarts button[data-a="new"]'); await page.waitForTimeout(300);
    check('a new blank cartridge is in drive 1', await page.evaluate(() => !!DeskQL.ql.mdv.carts[0] && /My cartridge 1/.test(document.querySelector('#deskql .qcarts').textContent)));
    await page.click('#deskql .qcarts button[data-a="close"]');
    await slow('DIR mdv1'); await page.keyboard.press('Shift+Minus'); await page.waitForTimeout(160); await page.keyboard.press('Enter'); await waitFrames(400);
    check('DIR turned the tape of drive 1', await page.evaluate(() => DeskQL.ql.mdv.pos[0] > 100));
    await page.click('#deskql .rack'); await page.click('#deskql .qcarts button[data-a="eject"]'); await page.waitForTimeout(200);
    check('Eject empties the drive', await page.evaluate(() => !DeskQL.ql.mdv.carts[0]));
    await page.click('#deskql .qcarts button[data-a="close"]');
    // the magnifying glass and dragging (PC)
    await page.click('#deskql .qglass'); await page.waitForTimeout(700);
    check('the glass brings the monitor and the QL close (rack and guide put away)', await page.evaluate(() => getComputedStyle(document.querySelector('#deskql .rack')).display === 'none' && document.querySelector('#deskql .mon').getBoundingClientRect().width > 0));
    await page.click('#deskql .qglass'); await page.waitForTimeout(700);
    check('and back to the desk', await page.evaluate(() => getComputedStyle(document.querySelector('#deskql .rack')).display !== 'none'));
    const r0 = await page.evaluate(() => { const r = document.querySelector('#deskql .man').getBoundingClientRect(); return [r.x, r.y]; });
    await page.mouse.move(r0[0] + 40, r0[1] + 60); await page.mouse.down(); await page.mouse.move(r0[0] + 80, r0[1] + 20, { steps: 6 }); await page.mouse.move(r0[0] + 120, r0[1] - 20, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(600);
    const r1 = await page.evaluate(() => { const r = document.querySelector('#deskql .man').getBoundingClientRect(); return [r.x, r.y]; });
    check('the User Guide can be dragged to another place', Math.abs(r1[0] - r0[0]) + Math.abs(r1[1] - r0[1]) > 20);
    check('the PUT BACK sign shows, and puts it back', await page.evaluate(() => { const b = [...document.querySelectorAll('.dskback')].find(x => !x.hidden); if (!b) return false; b.click(); return true; }));
    // the timeline: the QL's box brings the QL
    await page.keyboard.press('Alt+Digit3'); await page.waitForTimeout(500);
    await page.keyboard.press('F12'); await page.waitForTimeout(700);
    await page.locator('#timeline button[data-model="ql"]').first().click(); await page.waitForTimeout(900);
    check('the timeline box of the QL: back on the QL desk', await page.evaluate(() => !document.getElementById('deskql').hidden && model === 'ql'));
    check('no script errors', errors.length === 0 || (console.log(errors), false));
  } finally { await browser.close(); srv.kill(); }
  process.exit(bad ? 1 : 0);
})();
