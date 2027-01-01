# Music and effects made in code, plus Limbo's own two ability sounds from the official fan kit.
import subprocess,numpy as np
src=open('audio.py').read().split('\ngroove(0,18)')[0].replace('LEN=39','LEN=58');exec(src)
tail=open('audio.py').read();exec(tail[tail.index('def rev(x)'):tail.index('mix=dry')])
def clip(f,d=3):
    p=subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar','48000','-f','f32le','-'],capture_output=True).stdout;x=np.frombuffer(p,'f4').astype(float)[:int(d*SR)];x=x/np.abs(x).max();x[-2000:]*=np.linspace(1,0,2000);return x
CAST,BAN=clip('kit/LimboCast.mp3'),clip('kit/LimboBanish.mp3')
def pad(ns,b,l,g):
    t=T(l*B);x=sum(np.sin(2*np.pi*440*2**((m-69)/12)*t*(1+k*.0015)+k) for m in ns for k in(-1,0,1));e=np.minimum(t*3,1)*np.minimum((l*B-t)*4,1);add(filt(x*e,120,2400),b,g,0,.5)
groove(0,6,1,False);groove(7,16);groove(18,24.6);groove(26,33,1,False);groove(34,57.9)
for b,n in((0,(53,60,65,68)),(7,(49,56,61,65)),(26,(53,60,65,68)),(34,(49,56,61,68)),(45,(51,58,63,67)),(51,(53,60,65,72))):pad(n,b,6.8,.035)
for b in(0,7,16,26,34,38,45,51):add(boom(),b,1);add(whoosh(.3,0),b,.45)
for b in(6.3,15.3,25.3,33.1,37.3,44.3,50.3):add(whoosh(.33,1),b,.8)
add(CAST,5.9,.75,0,.3);add(BAN,34,.9,0,.3);add(CAST,33.3,.5,.2,.3)
n=25
def at(k): return 0 if k<0 else min(n,1+k if k<3 else 4+(n-4)*min(1,(k-3)/3.6)**1.25)
L=0
for q in np.arange(18,24.7,.01):
    v=int(at(q-18)+1e-6)
    if v>L:L=v;add(pluck(65+v),q,.5,(v%2-.5)*.8,.25);add(tink(2400,.3),q,.1)
add(boom(),24.6,1.1);add(bell(65,1.5),25.1,.3,0,.6)
for i,b in enumerate((26,28,30)):
    add(boom(),b,.8);[add(pluck(60+i*5+j),b+j*.07,.2) for j in range(14)]
add(bell(77,1.5),31.1,.35,0,.7)
for b in(35,39.5,41):add(tink(2637,1.2),b,.25,0,.6)
add(whoosh(.2,0),38,.5);add(whoosh(.2,0),41,.6)
for i in range(5):add(clap(),45+i*.5,.45,i*.4-.8,.3)
add(bell(80,1.4),53,.3,0,.7);add(tink(3136,1),53.5,.2,0,.6)
mix=dry+rev(wet)*.55;mix=np.tanh(mix*.72);mix*=.89/np.abs(mix).max();mix[-2400:]*=np.linspace(1,0,2400)[:,None]
w=wave.open('limbo.wav','wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((mix*32767).astype('<i2').tobytes());w.close();print('ok',len(mix)/SR)
