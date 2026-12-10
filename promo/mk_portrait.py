from asm import *
INTRO=[('i2-P',2.0,7.1,1,1)]
pcend=clipdur('po-c')
segs=INTRO+[('po-a',0.8,3.2,1),('po-a',10,8,1.4),('po-b',0.5,3,1),('po-b',8,3.5,1),('jy-P',2.4,7.5,1),
 ('dc-P',8.0,3,1),('dc-P',18.0,4.4,1,1),('dc-P',22.8,3.4,1,1),('dc-P',30.0,3.0,1,1),('dc-G',clipdur('dc-G')-8.5,4.5,1),
 ('po-d',2.4,9.0,1)]
narr=[(0,1.95,'Remember the eighties?')]+[(i+1,o,t) for i,o,t in [(0,0.2,'Zeddesk.'),(1,0.3,'Open the box. Eight Sinclair computers.'),(2,0.1,'Your computer, on your desk.'),
 (3,0.2,'Look closer, with the glass.'),(4,0.3,'On a phone, a touch joystick appears: a stick, and a fire button.'),(5,0.1,'Load a classic game from tape.'),(9,0.4,'And play!'),
 (10,0.5,'Zeddesk. Free in your browser. A fan project, not made by Sky, Sinclair Research, or Amstrad.')]]
asm(segs,S+'zeddesk-portrait.mp4',S+'music45p.wav',W=1080,H=1920,narr=narr)
