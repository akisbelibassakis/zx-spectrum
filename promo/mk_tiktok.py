# TikTok cut (about 37 s, 1080x1920): short intro, captions inside TikTok's safe zone (clips recorded with TIKTOK=1 CLIP_SUFFIX=-tt
# CAP_BOTTOM=24% CAP_MAXW=74%), big link on the end card. Then loudness-normalised and re-encoded for phones.
from asm import *
gend=clipdur('dc-G')
segs=[('i2-P-tt',2.0,5.2,1,1),
 ('po-a-tt',1.0,2.0,1),('po-a-tt',10,5.6,1.4),
 ('po-b-tt',0.5,2.5,1),('po-b-tt',8,2.8,1),
 ('jy-P',2.4,5.0,1),
 ('dc-P-tt',8.0,2.5,1),('dc-P-tt',18.2,3.0,1,1),('dc-P-tt',26.6,3.4,1,1),
 ('dc-G',gend-8.5,3.4,1),
 ('po-d-tt',2.4,6.5,1)]
narr=[(0,1.55,'Remember the eighties?'),(1,0.1,'Zeddesk. Eight Sinclair computers.'),(2,0.3,'Open the box.'),
 (3,0.1,'Your computer, on your desk.'),(4,0.2,'Look closer.'),(5,0.3,'On a phone, a touch joystick appears.'),
 (6,0.1,'Now, a classic game, from tape.'),(9,0.3,'And play!'),(10,0.4,'Zeddesk. Free in your browser.')]
asm(segs,S+'zeddesk-tiktok-raw.mp4',S+'music45p.wav',W=1080,H=1920,narr=narr)
import subprocess
subprocess.check_call(['ffmpeg','-v','error','-y','-i',S+'zeddesk-tiktok-raw.mp4','-af','loudnorm=I=-14:TP=-1.5:LRA=9,aresample=48000','-c:v','libx264','-profile:v','main','-level','4.0','-pix_fmt','yuv420p','-preset','medium','-crf','21','-r','30','-ac','2','-c:a','aac','-b:a','160k','-movflags','+faststart',S+'zeddesk-tiktok.mp4'])
print('done',S+'zeddesk-tiktok.mp4')
