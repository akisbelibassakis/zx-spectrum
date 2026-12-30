// The QL desk's drawings, after the owner's photos: the Vision QL monitor, the QL case (each key a `.kq` group, data-k = its name in
// QL.KEYS, or SHIFT / CTRL / ALT), the cartridge rack, the User Guide binder, the magnifying glass. Shared as window.ArtQL.
'use strict';
(function () {
const A81 = window.Art81;
const RB = ['#e8302a','#f6d21c','#4fb043','#33a9de'];
function monitor(withScreen){ // 600 x 560: the Vision QL, after the owner's photo (front view)
  return `<svg viewBox="0 0 600 560" xmlns="http://www.w3.org/2000/svg" font-family="Arial,Helvetica,sans-serif">
  <defs><linearGradient id="qmb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#303033"/><stop offset="1" stop-color="#232325"/></linearGradient>
  <linearGradient id="qmgl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".13"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <filter id="qms" x="-5%" y="-5%" width="110%" height="115%"><feDropShadow dx="0" dy="9" stdDeviation="8" flood-opacity=".55"/></filter></defs>
  <path d="M52 508 H548 L536 538 H64 Z" fill="#19191b"/>
  <rect x="30" y="10" width="540" height="505" rx="12" fill="url(#qmb)" filter="url(#qms)" stroke="#4a4a4e" stroke-width="1.5"/>
  <rect x="50" y="30" width="500" height="395" rx="6" fill="#1d1d1f" stroke="#38383b" stroke-width="2"/>
  <rect x="62" y="42" width="476" height="371" rx="4" fill="#262628" stroke="#111"/>
  <rect x="150" y="34" width="36" height="12" rx="2" fill="#303033" stroke="#48484c"/><rect x="414" y="34" width="36" height="12" rx="2" fill="#303033" stroke="#48484c"/>
  <rect x="82" y="60" width="436" height="337" rx="8" fill="#121213" stroke="#050505" stroke-width="3"/>
  <rect x="96" y="74" width="408" height="309" rx="30" fill="#050506"/>
  ${withScreen?'<foreignObject x="106" y="84" width="388" height="289"><div xmlns="http://www.w3.org/1999/xhtml" id="qlscr" style="width:388px;height:289px;overflow:hidden;background:#000;border-radius:24px"></div></foreignObject>':''}
  <rect x="96" y="74" width="408" height="309" rx="30" fill="url(#qmgl)"/>
  <rect x="50" y="432" width="500" height="64" rx="3" fill="#1b1b1d" stroke="#38383b"/>
  <g transform="translate(70 454) scale(.2)">${A81.LOGO('#9a9aa0')}</g>
  <rect x="150" y="449" width="52" height="26" rx="2" fill="none" stroke="#6a6a70"/><text x="176" y="459" font-size="6.4" fill="#aaa" text-anchor="middle" letter-spacing=".6">VISION</text><text x="176" y="470" font-size="11" font-weight="bold" fill="#c8c8cc" text-anchor="middle">QL</text>
  <rect x="368" y="438" width="84" height="52" rx="2" fill="#151516" stroke="#3a3a3d"/><circle cx="410" cy="472" r="11" fill="#050505" stroke="#444" stroke-width="2"/><text x="410" y="452" font-size="7" fill="#bbb" text-anchor="middle" letter-spacing=".8">BRIGHT</text>
  <rect x="456" y="438" width="86" height="52" rx="2" fill="#151516" stroke="#3a3a3d"/><circle cx="480" cy="472" r="11" fill="#050505" stroke="#444" stroke-width="2"/><text x="500" y="452" font-size="7" fill="#bbb" text-anchor="middle" letter-spacing=".8">POWER</text><rect x="505" y="468" width="22" height="7" rx="1" fill="#e9d02a" class="led"/></svg>`;}
function qlcase(){ // 940 x 296: after the owner's top-view photo (all matte black, dished round keys, flat grooved lid over the two Microdrives)
  const T=(x,y)=>[(x-37)*.52,(y-30)*.52];
  let k='';
  const NAMES={ESC:'ESC',TABULATE:'TAB','CAPS LOCK':'CAPSLOCK',SHIFT:'SHIFT',CTRL:'CTRL',ALT:'ALT',ENTER:'ENTER','⇦':'LEFT','⇨':'RIGHT','⇧':'UP','⇩':'DOWN','–':'-','£':'`'};
  const nameOf=main=>NAMES[main]||(/^F\d$/.test(main)?main:main.toLowerCase());
  const key=(cx,cy,w,main,sub,fs)=>{const [x,y]=T(cx,cy),W=w*.52,H=60*.52;fs=fs||(main.length>1?9:17);
    return `<g class="kq" data-k="${nameOf(main)}"><rect x="${x-W/2}" y="${y-H/2}" width="${W}" height="${H}" rx="${Math.min(H*.45,13)}" fill="#0a0a0b"/><rect x="${x-W/2+2}" y="${y-H/2+1.5}" width="${W-4}" height="${H-4}" rx="${Math.min(H*.4,11)}" fill="url(#qkd)"/>`+
    (sub?`<text x="${x}" y="${y-5}" font-size="9" fill="#f0f0f0" text-anchor="middle">${sub}</text><text x="${x}" y="${y+9}" font-size="9" fill="#f0f0f0" text-anchor="middle">${main}</text>`:`<text x="${x}" y="${y+fs*.36}" font-size="${fs}" fill="#f2f2f2" text-anchor="middle" font-weight="${main.length>1?'bold':'normal'}">${main}</text>`)+'</g>';};
  ['F1','F2','F3','F4','F5'].forEach((t,i)=>k+=key(118,[180,254,328,402,478][i],70,t,'',9));
  const r1=[['©ESC','',220],['1','!',295],['2','@',372],['3','#',447],['4','$',521],['5','%',595],['6','^',669],['7','&',743],['8','*',817],['9','(',891],['0',')',964],['–','—',1038],['=','+',1111],['£','~',1185],['\\','|',1257]];
  r1.forEach(([m,s,x])=>k+= m==='©ESC'?key(x,180,66,'ESC','©',9):key(x,180,66,m,s));
  k+=key(238,254,110,'TABULATE','',8.5);
  [['Q',334],['W',408],['E',482],['R',557],['T',631],['Y',706],['U',779],['I',853],['O',927],['P',1002]].forEach(([c,x])=>k+=key(x,254,66,c,'',22));
  k+=key(1080,254,66,'[','{');k+=key(1148,254,66,']','}');
  k+=key(247,328,120,'CAPS LOCK','',8.5);
  [['A',352],['S',426],['D',501],['F',575],['G',649],['H',723],['J',797],['K',872],['L',945]].forEach(([c,x])=>k+=key(x,328,66,c,'',22));
  k+=key(1021,328,66,';',':');k+=key(1092,328,66,"'",'"');
  k+=key(265,402,155,'SHIFT','',9);
  [['Z',388],['X',463],['C',538],['V',613],['B',687],['N',762],['M',836]].forEach(([c,x])=>k+=key(x,402,66,c,'',22));
  k+=key(908,402,66,',','<');k+=key(980,402,66,'.','>');k+=key(1056,402,66,'/','?');k+=key(1177,402,150,'SHIFT','',9);
  k+=key(245,478,115,'CTRL','',9);k+=key(349,478,66,'⇦','',22);k+=key(425,478,66,'⇨','',22);
  const [sx,sy]=T(725,478);k+=`<g class="kq" data-k="SPACE"><rect x="${sx-130}" y="${sy-16}" width="260" height="32" rx="14" fill="#0a0a0b"/><rect x="${sx-128}" y="${sy-14}" width="256" height="28" rx="12" fill="url(#qkd)"/></g>`;
  k+=key(1020,478,66,'⇧','',22);k+=key(1095,478,66,'⇩','',22);k+=key(1197,478,110,'ALT','',9);
  // L-shaped ENTER
  const [ex,ey]=T(1195,326),[ex2,ey2]=T(1195,252);
  k+=`<g class="kq" data-k="ENTER"><path d="M${ex-30} ${ey-16} H${ex+30} V${ey2-14} Q${ex+30} ${ey2-24} ${ex+20} ${ey2-24} H${ex2-6} Q${ex2-12} ${ey2-24} ${ex2-12} ${ey2-14} V${ey-16} Z" fill="none"/>`+
     `<rect x="${ex-30}" y="${ey-16}" width="60" height="32" rx="13" fill="#0a0a0b"/><rect x="${ex-28}" y="${ey-14}" width="56" height="28" rx="11" fill="url(#qkd)"/><rect x="${T(1190,0)[0]}" y="${ey2-15}" width="${62*.52}" height="${ey-ey2+8}" rx="12" fill="#0a0a0b"/><rect x="${T(1190,0)[0]+2}" y="${ey2-13}" width="${62*.52-4}" height="${ey-ey2+4}" rx="10" fill="url(#qkd)"/><text x="${ex}" y="${ey+4}" font-size="9" font-weight="bold" fill="#f2f2f2" text-anchor="middle">ENTER</text></g>`;
  // grooves on the lid, vent ribs, Microdrive slots on the front
  const [lx,ly]=T(1320,70),[lx2,ly2]=T(1845,540);
  let g='';for(let i=1;i<=4;i++){const y=ly+(ly2-ly)*i/5;g+=`<line x1="${lx}" y1="${y}" x2="${lx2}" y2="${y}" stroke="#08080a" stroke-width="1.4"/><line x1="${lx}" y1="${y+1.4}" x2="${lx2}" y2="${y+1.4}" stroke="#303034" stroke-width=".8"/>`;}
  const ribs=Array.from({length:30},(_,i)=>`<rect x="${lx+i*((lx2-lx-4)/30)}" y="0" width="3" height="5" fill="#0b0b0c"/>`).join('');
  const sl=(x)=>`<rect x="${x}" y="276" width="92" height="12" rx="2" fill="#030304" stroke="#2c2c30"/><rect x="${x+8}" y="279" width="76" height="6" fill="#161618"/>`;
  return `<svg viewBox="0 0 940 300" xmlns="http://www.w3.org/2000/svg" font-family="Arial,Helvetica,sans-serif">
  <defs><radialGradient id="qkd" cx=".5" cy=".45" r=".7"><stop offset="0" stop-color="#0d0d0e"/><stop offset=".6" stop-color="#1e1e20"/><stop offset="1" stop-color="#34343a"/></radialGradient>
  <linearGradient id="qqc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#26262a"/><stop offset="1" stop-color="#19191c"/></linearGradient>
  <filter id="qqs" x="-3%" y="-5%" width="106%" height="125%"><feDropShadow dx="0" dy="8" stdDeviation="7" flood-opacity=".6"/></filter></defs>
  <path d="M0 4 H940 V268 L930 296 H10 L0 268 Z" fill="#0b0b0c" filter="url(#qqs)"/>
  <rect x="0" y="0" width="940" height="270" rx="5" fill="url(#qqc)" stroke="#3a3a3e" stroke-width="1.5"/>
  <rect x="2" y="2" width="${(1315-37)*.52}" height="266" rx="4" fill="#202023"/>
  <path d="M0 270 H940 L930 296 H10 Z" fill="#141416"/><path d="M0 270 H940" stroke="#3a3a3e"/>
  ${ribs}${g}
  <rect x="${lx}" y="${ly-4}" width="${lx2-lx-6}" height="${ly2-ly+4}" fill="none" stroke="#0a0a0c" stroke-width="1.5"/>
  <text x="${T(1750,430)[0]}" y="${T(1750,430)[1]+6}" font-size="20" fill="#5c5c62" font-family="Arial" letter-spacing="1">QL</text>
  <g transform="translate(22 20)"><g transform="scale(.62)" opacity=".7">${A81.LOGO('#08080a')}</g></g>
  ${k}${sl(585)}${sl(700)}<g class="mdvc" data-d="0" style="display:none"><rect x="593" y="279" width="76" height="6" fill="#b4b4ba"/><rect x="611" y="280" width="40" height="4" fill="#ece3b4"/></g><g class="mdvc" data-d="1" style="display:none"><rect x="708" y="279" width="76" height="6" fill="#b4b4ba"/><rect x="726" y="280" width="40" height="4" fill="#ece3b4"/></g>
  <g stroke="#0a0a0c" stroke-width="2.4">${Array.from({length:8},(_,i)=>`<line x1="${240+i*10}" y1="278" x2="${240+i*10}" y2="290"/>`).join('')}</g>
  </svg>`;}
function cartRack(){ return `<svg viewBox="0 0 120 190" xmlns="http://www.w3.org/2000/svg" font-family="Arial"><rect x="2" y="2" width="116" height="186" rx="3" fill="#1d1d1f" stroke="#0c0c0c" stroke-width="2"/><text x="60" y="13" font-size="6.2" font-weight="bold" fill="#ddd" text-anchor="middle">MY CARTRIDGES</text>${Array.from({length:8},(_,i)=>{const y=18+i*19;const lab=['#d9d5c4','#c8d6e2','#e8d27a','#d5b3b3',null,null,null,null][i];return `<rect x="8" y="${y}" width="104" height="16" fill="#0f0f10" stroke="#333"/>`+(lab?`<rect x="14" y="${y+2}" width="92" height="12" rx="1.5" fill="#26262a" stroke="#3b3b40"/><rect x="38" y="${y+3.5}" width="44" height="9" fill="${lab}"/><text x="60" y="${y+10.3}" font-size="5.2" fill="#333" text-anchor="middle" font-weight="bold">${['QUILL','ARCHIVE','ABACUS','EASEL'][i]}</text>`:'');}).join('')}${['A','B','C','D'].map((t,i)=>`<rect x="${8+i*26.5}" y="172" width="24" height="12" fill="${i?'#3a3a3c':'#e8b80c'}"/><text x="${20+i*26.5}" y="181" font-size="7" fill="${i?'#ccc':'#111'}" text-anchor="middle">${t}</text>`).join('')}</svg>`;}
function manualQL(){ // 272 x 300: the QL User Guide, upright, a slate-black vinyl ring binder (after the owner's photo): silver "sinclair" label top right, white "QL" and "User Guide" under it
  return `<svg viewBox="0 0 272 300" xmlns="http://www.w3.org/2000/svg" font-family="Arial,Helvetica,sans-serif"><defs><linearGradient id="qvc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a3b3e"/><stop offset=".6" stop-color="#303134"/><stop offset="1" stop-color="#2a2b2d"/></linearGradient><linearGradient id="qsv" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d6d6d9"/><stop offset="1" stop-color="#bcbcc0"/></linearGradient></defs>
  <rect x="2" y="2" width="268" height="296" rx="5" fill="url(#qvc)" stroke="#050506" stroke-width="3"/>
  <rect x="7" y="6" width="258" height="288" rx="3" fill="none" stroke="#202123" stroke-width="1.2"/>
  <rect x="177" y="9" width="62" height="17" fill="url(#qsv)"/>
  <g transform="translate(182 8) scale(.2)">${A81.LOGO('#1f1f21')}</g>
  <text x="176" y="52" font-size="30" font-weight="bold" fill="#f2f2f4" font-family="Trebuchet MS,Arial" letter-spacing="-.5">QL</text>
  <text x="178" y="65" font-size="8.4" font-weight="bold" fill="#f2f2f4">User Guide</text>
  <text x="12" y="292" font-size="10" fill="#fff" style="paint-order:stroke" stroke="#000" stroke-width="3">Click to view</text></svg>`;}
function glass(){return `<svg viewBox="0 0 90 110" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="qgl" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".6" stop-color="#bcd" stop-opacity=".45"/><stop offset="1" stop-color="#789" stop-opacity=".5"/></radialGradient></defs><path d="M56 60 L82 98" stroke="#2b2b2b" stroke-width="12" stroke-linecap="round"/><circle cx="38" cy="38" r="31" fill="url(#qgl)" stroke="#8b8b8b" stroke-width="7"/></svg>`;}
const SCREEN = `<div style="width:100%;height:100%;box-sizing:border-box;border:14px solid #000;background:#000;color:#fff;font:bold 22px/1.7 'Courier New',monospace;padding:70px 0 0 60px;position:relative"><div style="position:absolute;inset:0;border:8px solid #c01010;opacity:0"></div>F1 ...... monitor<br>F2 ...... TV<br><span style="position:absolute;left:60px;bottom:30px;font-size:15px;font-weight:normal">&copy; 1984 Sinclair Research Ltd</span></div>`;
window.ArtQL = window.QLART = { monitor, qlcase, cartRack, manualQL, glass, SCREEN };
})();
