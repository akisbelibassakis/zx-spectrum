// Deathchase (Micromega, 1983; ZXDB: Available): loads from tape at real speed, then plays with the Kempston joystick.
// Scenes: L = PC desk, P = phone (zoomed, captions), G = phone, instant load, no captions (the playing part).
// The menu after loading: 1 = keyboard, 2 = Kempston.
const {run,cap}=require('./lib');
const which=process.argv[2];
const search=async p=>{
  await p.keyboard.press('F2');await p.waitForTimeout(1200);
  await p.keyboard.type('deathchase',{delay:100});await p.keyboard.press('Enter');
  await p.waitForTimeout(4000);await p.keyboard.press('Enter');await p.waitForTimeout(2000);
  await p.keyboard.press('Enter');          // the TAP: the tape starts here
};
const steer=async(p,stick)=>{   // Kempston: up = faster, left/right steer, fire shoots. stick = centre of the touch stick, or null for the PC keys
  const seq=[['L',900],['R',1100],['L',800],['R',1000],['L',700],['R',900],['L',700],['R',800]];
  if(!stick) await p.keyboard.down('ArrowUp');
  for(const [d,ms] of seq){
    if(stick){await p.mouse.move(stick.x,stick.y);await p.mouse.down();await p.mouse.move(stick.x+(d=='L'?-34:34),stick.y-34,{steps:6});await p.waitForTimeout(ms);await p.mouse.up();}
    else{const k=d=='L'?'ArrowLeft':'ArrowRight';await p.keyboard.down(k);await p.waitForTimeout(ms);await p.keyboard.up(k);await p.keyboard.press('AltLeft',{delay:120});}
    await p.waitForTimeout(120);
  }
  if(!stick) await p.keyboard.up('ArrowUp');
};
(async()=>{
  if(!which||which==='L') await run('dc',{width:1920,height:1080},async p=>{
    await cap(p,'Classic games, loaded from tape.');
    await p.click('#joystick');await p.waitForTimeout(1500);
    await p.keyboard.press('F9');await p.waitForTimeout(400);
    await search(p);
    await cap(p,'Real tape loading. Turn the sound up!');
    await p.waitForTimeout(24000);
    await p.keyboard.press('F9');await p.keyboard.press('F9');await cap(p,'');
    await p.waitForTimeout(9000);
    await p.keyboard.press('Digit2',{delay:300});await p.waitForTimeout(2500);
    await steer(p,null);await p.waitForTimeout(500);
  },{});
  if(!which||which==='P') await run('dc-P',{width:540,height:960},async p=>{
    await cap(p,'Classic games, loaded from tape.',300,1);
    await p.locator('.glass48').tap().catch(()=>{});await p.waitForTimeout(3000);
    await p.keyboard.press('F9');await p.waitForTimeout(400);
    await search(p);
    await cap(p,'Real tape loading. Turn the sound up!',300,1);
    await p.waitForTimeout(24000);
    await p.keyboard.press('F9');await p.keyboard.press('F9');await cap(p,'',300,1);
    await p.waitForTimeout(9000);
  },{mobile:1});
  if(!which||which==='G') await run('dc-G',{width:540,height:960},async p=>{
    await p.locator('.glass48').tap().catch(()=>{});await p.waitForTimeout(3000);
    await p.locator('#joystick').tap();await p.waitForTimeout(1200);
    await search(p);await p.waitForTimeout(14000);
    await p.keyboard.press('Digit2',{delay:300});await p.waitForTimeout(3500);
    const r=await p.locator('.tjstick').boundingBox(), f=await p.locator('.tjfire').boundingBox();
    await steer(p,{x:r.x+r.width/2,y:r.y+r.height/2});
    await p.mouse.move(f.x+f.width/2,f.y+f.height/2);await p.mouse.down();await p.waitForTimeout(500);await p.mouse.up();await p.waitForTimeout(800);
  },{mobile:1});
})();
