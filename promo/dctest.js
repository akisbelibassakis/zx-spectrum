const {run,S}=require('./lib');
run('dctest',{width:1920,height:1080},async p=>{
  await p.keyboard.press('F2');await p.waitForTimeout(1200);
  await p.keyboard.type('deathchase',{delay:100});await p.keyboard.press('Enter');
  await p.waitForTimeout(4000);await p.keyboard.press('Enter');await p.waitForTimeout(2000);await p.keyboard.press('Enter');
  await p.waitForTimeout(16000);
  await p.keyboard.press('Digit1',{delay:300});await p.waitForTimeout(1500);
  const keys=['Space','Enter','Digit0','KeyQ','KeyA','KeyO','KeyP','KeyZ','KeyX','KeyM','KeyN','Digit5','Digit8'];
  for(let i=0;i<keys.length;i++){await p.keyboard.press(keys[i],{delay:600});await p.waitForTimeout(1300);await p.screenshot({path:S+`dck${i}.png`,clip:{x:450,y:110,width:700,height:520}});}
},{});
