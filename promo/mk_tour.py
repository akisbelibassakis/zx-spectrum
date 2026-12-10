from asm import *
INTRO=[('i2-L',2.0,7.1,1,1)]
dcend=clipdur('dc')
segs=INTRO+[('tr-a',1.5,7.5,1),('tr-b',2.5,10,1.2),('to-zx80',1,11,1),('to-zx81',1,15,1),('to-48',1,10,1),
 ('dc',6.0,4,1),('dc',16.2,9.0,1,1),('dc',26.4,5.4,1,1),('dc',dcend-9,7,1),
 ('to-models',0.5,21,1),('to-md',0.5,12.5,1),('jy-L',1.8,9.6,1),('to-tools',0.5,21.5,1),('tr-f',2.6,9.0,1)]
narr=[(0,1.95,'Remember the eighties?')]+[(i+1,o,t) for i,o,t in [(0,0.2,'Welcome to Zeddesk. Sinclair\'s home computers, all in one room.'),
 (1,0.3,'Every computer comes in its own box. Open it, and it lands on your desk.'),
 (2,0.4,'Nineteen eighty. The ZX80. A computer for one hundred pounds. Type a line, run it, and it answers.'),
 (3,0.4,'Nineteen eighty one. The ZX81. It has the RAM pack, and the ZX Printer. Type a line, run it, and send it to the printer.'),
 (4,0.4,'Nineteen eighty two. The Spectrum. Colour, sound, and BASIC when you switch on.'),
 (5,0.2,'Now, a classic game, loaded from tape.'),
 (8,0.5,'Real tape, real stripes, real sound. And then, you play.'),
 (9,0.3,'Nineteen eighty four. The Spectrum Plus.'),(9,5.1,'Nineteen eighty six. The Spectrum 128, with better sound.'),
 (9,9.9,'Also nineteen eighty six. The Spectrum Plus 2, with the tape recorder built in.'),(9,14.8,'Nineteen eighty seven. The Spectrum Plus 3, with a disk drive.'),
 (10,0.3,'The Interface 1 and the Microdrive. Tiny tape loops, much faster than a cassette.'),(10,6.8,'The Multiface freezes a game, so you can look inside.'),
 (11,0.3,'Plug in a joystick. Click it again for Sinclair, and again for Cursor.'),(11,6.0,'Or use your own gamepad.'),
 (12,0.3,'Pick things up, and move them. Your desk, your way.'),(12,7.2,'The magnifying glass brings the screen up close.'),(12,14.2,'And every machine has its own manual. You can search it.'),
 (13,0.5,'Zeddesk. Free in your browser. A fan project, not made by Sky, Sinclair Research, or Amstrad.')]]
asm(segs,S+'zeddesk-tour.mp4',S+'music170.wav',narr=narr)
