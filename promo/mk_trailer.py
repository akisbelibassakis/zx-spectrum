from asm import *
INTRO=[('i2-L',2.0,7.1,1,1)]
dcend=clipdur('dc')
segs=INTRO+[('tr-a',1.5,3.8,1),('tr-b',2.5,5.0,1.6),('tr-c',1,4.6,1),
 ('dc',6.0,3.0,1),('dc',16.2,3.6,1,1),('dc',25.3,3.6,1,1),('dc',dcend-8.5,4.2,1),
 ('jy-L',1.8,3.0,1),('tr-e',5.5,2.3,1),('tr-e',12.5,2.4,1),('tr-f',2.6,5.5,1)]
narr=[(0,1.95,'Remember the eighties?')]+[(i+1,o,t) for i,o,t in [(0,0.2,'Zeddesk. Eight Sinclair computers, in one room.'),
 (1,0.4,'Open the box.'),(2,0.2,'Switch the television, switch the computer.'),
 (3,0.2,'Now, a classic game, from tape.'),(6,0.3,'And play!'),
 (7,0.1,'Plug in a joystick.'),(8,0.1,'Look closer.'),(9,0.1,'Read the manual.'),
 (10,0.5,'Zeddesk. Free in your browser. A fan project.')]]
asm(segs,S+'zeddesk-trailer.mp4',S+'music40.wav',narr=narr)
