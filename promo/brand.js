// YouTube channel pictures: profile picture (800x800, shown in a circle) and banner (2048x1152; phones show only the middle 1235x338).
// usage: node brand.js   (writes brand-profile.jpg and brand-banner.jpg to the output folder)
const {run,S}=require('./lib');
const {INSTALL}=require('./intro2');
const TXT=`(window.__txt = (str, cx, cy, sc, col, bg) => {
  const rom = Uint8Array.from(atob(window.ZX48_ROM), ch => ch.charCodeAt(0));
  const w = str.length * 8 * sc, c = document.createElement('canvas'); c.width = innerWidth; c.height = innerHeight;
  c.style.cssText = 'position:fixed;inset:0;z-index:100000;pointer-events:none'; document.body.appendChild(c);
  const g = c.getContext('2d'); if (bg) { g.fillStyle = bg; g.fillRect(cx - w / 2 - 2 * sc, cy - 2 * sc, w + 4 * sc, 12 * sc); }
  g.fillStyle = col; [...str].forEach((ch, i) => { const b = 0x3d00 + (ch.charCodeAt(0) - 32) * 8; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (rom[b + y] & (0x80 >> x)) g.fillRect(Math.round(cx - w / 2 + (i * 8 + x) * sc), Math.round(cy + y * sc), sc, sc); });
})`;
const base=async p=>{
  await p.evaluate(()=>{window.__P={slides:1.9,tag:1.9,cr:3.3,copy:4.1,tone:4.8,data:6.4,rb:.7,end:60};});
  await p.evaluate(INSTALL);
  await p.evaluate(()=>{window.__i2(6.38);document.querySelector('#i2r').style.clipPath='none';document.querySelector('#i2l').style.clipPath='none';});
  await p.evaluate(TXT);
};
(async()=>{
  await run('br-profile',{width:800,height:800},async p=>{
    await base(p);
    await p.evaluate(()=>{document.querySelector('#i2p').style.transform='scale(.72)';});
    await p.screenshot({path:S+'brand-profile.jpg',type:'jpeg',quality:92});
  },{timeline:1,q:'?timeline'});
  await run('br-banner',{width:2048,height:1152},async p=>{
    await base(p);
    await p.evaluate(()=>{const pp=document.querySelector('#i2p');pp.style.width='1180px';pp.style.height='320px';pp.style.margin='-160px 0 0 -590px';});
    await p.evaluate(()=>{window.__txt('SINCLAIR COMPUTERS IN YOUR BROWSER',1024,840,6,'#000','#fff');window.__txt('REMEMBER THE 80s?',1024,290,6,'#fff','#000');});
    await p.screenshot({path:S+'brand-banner.jpg',type:'jpeg',quality:92});
  },{timeline:1,q:'?timeline'});
})();
