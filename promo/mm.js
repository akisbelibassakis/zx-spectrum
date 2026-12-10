const {run,cap,S}=require('./lib');
run('mm',{width:1920,height:1080},async p=>{
  await cap(p,'Classic games, loaded from tape.');
  await p.keyboard.press('F9');await p.waitForTimeout(400);
  await p.keyboard.press('F2');await p.waitForTimeout(1200);
  await p.keyboard.type('manic miner 4',{delay:100});await p.keyboard.press('Enter');
  await p.waitForTimeout(4000);
  await p.keyboard.press('Enter');await p.waitForTimeout(2000);
  await p.keyboard.press('ArrowDown');await p.keyboard.press('ArrowDown');await p.waitForTimeout(500);
  await p.keyboard.press('Enter');
  await cap(p,'Real tape loading. Turn the sound up!');
  await p.waitForTimeout(25000);
  await p.keyboard.press('F9');await p.keyboard.press('F9');
  await cap(p,'');
  await p.waitForTimeout(6000);
  await p.screenshot({path:S+'mmq1.png',clip:{x:450,y:110,width:700,height:520}});
  for(const k of ['Space','Digit1','Enter','Enter']){await p.keyboard.press(k,{delay:300});await p.waitForTimeout(2000);}
  await p.waitForTimeout(2000);
  await p.screenshot({path:S+'mmq2.png',clip:{x:450,y:110,width:700,height:520}});
  await p.keyboard.down('KeyP');await p.waitForTimeout(1200);await p.keyboard.press('Space');await p.waitForTimeout(1500);await p.keyboard.up('KeyP');
  await p.keyboard.down('KeyO');await p.waitForTimeout(1500);await p.keyboard.up('KeyO');await p.waitForTimeout(500);
  await p.screenshot({path:S+'mmq3.png',clip:{x:450,y:110,width:700,height:520}});
});
