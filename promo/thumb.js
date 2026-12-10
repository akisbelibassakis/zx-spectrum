// YouTube thumbnails, 1280x720 (JPEG, under 2 MB): tape stripes, the title screen at the left, big words at the right.
// usage: node thumb.js   (writes thumb-trailer.jpg and thumb-tour.jpg to the output folder)
const {run,S}=require('./lib');
const {INSTALL}=require('./intro2');
const TXT=`(window.__txt = (str, cx, cy, sc, col, bg) => {
  const rom = Uint8Array.from(atob(window.ZX48_ROM), ch => ch.charCodeAt(0));
  const w = str.length * 8 * sc, c = document.createElement('canvas'); c.width = innerWidth; c.height = innerHeight;
  c.style.cssText = 'position:fixed;inset:0;z-index:100000;pointer-events:none'; document.body.appendChild(c);
  const g = c.getContext('2d'); if (bg) { g.fillStyle = bg; g.fillRect(cx - w / 2 - 2 * sc, cy - 2 * sc, w + 4 * sc, 12 * sc); }
  g.fillStyle = col; [...str].forEach((ch, i) => { const b = 0x3d00 + (ch.charCodeAt(0) - 32) * 8; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (rom[b + y] & (0x80 >> x)) g.fillRect(Math.round(cx - w / 2 + (i * 8 + x) * sc), Math.round(cy + y * sc), sc, sc); });
})`;
const make=async(name,lines)=>run('th-'+name,{width:1280,height:720},async p=>{
  await p.evaluate(()=>{window.__P={slides:1.9,tag:1.9,cr:3.3,copy:4.1,tone:4.8,data:6.4,rb:.7,end:60};});
  await p.evaluate(INSTALL);
  await p.evaluate(()=>{window.__i2(6.38);document.querySelector('#i2r').style.clipPath='none';document.querySelector('#i2l').style.clipPath='none';
    const pp=document.querySelector('#i2p');pp.style.left='28%';pp.style.transform='scale(.78)';});
  await p.evaluate(TXT);
  await p.evaluate(l=>{for(const [t,x,y,sc,c,bg] of l) window.__txt(t,x,y,sc,c,bg);},lines);
  await p.screenshot({path:S+'thumb-'+name+'.jpg',type:'jpeg',quality:90});
},{timeline:1,q:'?timeline'});
(async()=>{
  await make('trailer',[['REMEMBER',950,150,7,'#fff','#000'],['THE 80s?',950,235,7,'#fff','#000'],['FREE IN YOUR BROWSER',950,470,3.2,'#000','#fff']]);
  await make('tour',[['THE TOUR',950,150,7,'#fff','#000'],['ZX80 TO +3',950,235,7,'#fff','#000'],['FREE IN YOUR BROWSER',950,470,3.2,'#000','#fff']]);
})();
