# All sound is synthesised here. 30fps, 14 frames a beat = 128.57 BPM.
import numpy as np, wave, json
SR=48000;B=14/30;LEN=39;N=int(SR*B*LEN);rng=np.random.default_rng(5)
dry=np.zeros((N,2));wet=np.zeros((N,2));duck=np.ones(N)
T=lambda d:np.arange(int(SR*d))/SR
def add(x,b,g=1,pan=0,rev=0):
    i=int(b*B*SR)
    if i>=N or i<0:return
    x=x[:N-i];s=np.stack([x*np.cos((pan+1)*np.pi/4),x*np.sin((pan+1)*np.pi/4)],1)*g*1.3
    dry[i:i+len(x)]+=s;wet[i:i+len(x)]+=s*rev
def filt(x,lo,hi):
    F=np.fft.rfft(x);f=np.fft.rfftfreq(len(x),1/SR);return np.fft.irfft(F/(1+(f/hi)**4)*(1-1/(1+(f/max(lo,1))**4)),len(x))
def kick():
    t=T(.32);return np.tanh(2.2*np.sin(2*np.pi*(46*t+ (150/38)*(1-np.exp(-38*t))))*np.exp(-t*9))+.3*filt(rng.normal(size=len(t)),2000,9000)*np.exp(-t*220)
def boom():
    t=T(1.3);return np.tanh(3*np.sin(2*np.pi*(36*t+6*(1-np.exp(-9*t))))*np.exp(-t*3.2))+.5*filt(rng.normal(size=len(t)),200,3500)*np.exp(-t*12)
def clap():
    t=T(.25);n=filt(rng.normal(size=len(t)),900,6500);e=sum(np.where(t>=d,np.exp(-(t-d)*k),0) for d,k in((0,160),(.011,160),(.023,22)));return n*e*1.5
def hat(o=0):
    t=T(.18 if o else .05);return filt(rng.normal(size=len(t)),7500,15000)*np.exp(-t*(18 if o else 90))
def bass(m,d):
    f=440*2**((m-69)/12);t=T(d);ph=2*np.pi*f*t;e=np.minimum(t*300,1)*np.minimum((d-t)*80,1);c=np.exp(-t*13);x=sum(np.sin(k*ph)/k*np.exp(-k*(.05+.22*(1-c))) for k in range(1,16));return np.tanh(2.1*(x+.5*np.sin(ph)))*e
def bell(m,d=.7,i=3.2):
    f=440*2**((m-69)/12);t=T(d);return np.sin(2*np.pi*f*t+i*np.exp(-t*9)*np.sin(2*np.pi*f*3.5*t))*np.exp(-t*6)
def pluck(m):
    f=440*2**((m-69)/12);t=T(.16);return np.sign(np.sin(2*np.pi*f*t))*np.exp(-t*24)*.5+np.sin(2*np.pi*f*2*t)*np.exp(-t*30)*.4
def whoosh(d,up=1):
    t=T(d);n=rng.normal(size=len(t));out=np.zeros(len(t));k=6
    for i in range(k):
        c=300*2**(i*.9) if up else 300*2**((k-1-i)*.9);w=np.exp(-((t/d*k-i-.5)/1.1)**2);out+=filt(n,c*.7,c*1.6)*w
    return out*(np.linspace(0,1,len(t))**1.5 if up else np.linspace(1,0,len(t))**1.5)*2
def tink(f=2900,d=1.1):
    t=T(d);return sum(a*np.sin(2*np.pi*f*r*t)*np.exp(-t*k) for r,a,k in((1,1,5),(1.51,.6,8),(2.37,.5,11),(3.9,.3,18)))
K=kick();C=clap();H=hat();O=hat(1)
# funky sixteenth bass: (sixteenth, note, length in sixteenths)
pat=[[(0,29,1.6),(3,29,.7),(6,41,.8),(7,39,.7),(10,29,1),(11,32,.8),(14,36,.9),(15,39,.7)],[(0,25,1.6),(3,25,.7),(6,37,.8),(7,36,.7),(10,27,1),(11,27,.7),(13,39,.7),(14,40,.9),(15,41,.6)]]
tune=[[(0,77),(3,75),(6,72),(8,80),(11,77),(14,75)],[(0,73),(3,75),(6,77),(10,79),(12,75),(14,72)]]
def groove(b0,b1,g=1,tn=True):
    for q in range(int(b0*4),int(b1*4)):
        b=q/4;s=q%16;bar=(q//16)%2;sw=.018 if q%2 else 0
        if s%4==0:
            add(K,b,1.0*g);i=int(b*B*SR);n=int(.2*SR);duck[i:i+n]=np.minimum(duck[i:i+n],np.linspace(.35,1,min(n,N-i)))
        if s in(4,12):add(C,b,.62*g,0,.15)
        add(H,b+sw,.13 if q%2 else .2,.3 if q%4<2 else -.3)
        if s%4==2:add(O,b,.2,.2)
        for p,m,l in pat[bar]:
            if p==s:add(bass(m,l*B/4),b+sw,.5*g)
        if tn:
            for p,m in tune[bar]:
                if p==s:add(bell(m),b+sw,.2*g,-.25 if p%4 else .25,.5)
groove(0,18);groove(20,39)
add(boom(),0,.9);add(tink(2100,.5),1,.0)
# hook: the card shakes its head, spins, lunges
for i in range(4):add(whoosh(.14,0),1+i*.25,.35,(-1)**i*.6)
add(whoosh(.4,0),2,.5);add(whoosh(.5,1),3.05,.9)
# one click for every one of the visits, rising as they speed up
n=json.load(open('data.json'))['facts']['visitsSinceJune2024']
def at(b):
    s=min(1,max(0,(b-8)/8));return 4+(n-4)*(s**1.9*.9+s*.1)
add(boom(),4,.6)
for i in range(4):add(pluck(65+i*2),4+i,.5,0,.3)
last=4
for q in np.arange(8,16,.01):
    v=int(at(q))
    if v>last:last=v;add(pluck(65+ (v/n)*26),q,.28+.2*v/n,(v%2-.5)*.9,.2)
t=T(8*B);add(filt(rng.normal(size=len(t)),900,9000)*(t/t[-1])**2.5,8,.28);ph=2*np.pi*np.cumsum(110*2**(3*(t/t[-1])**1.6))/SR;add(np.tanh(np.sin(ph)*2)*(t/t[-1])**2,8,.13,0,.3)
add(boom(),16,1);add(C,16.5,.6,0,.5);add(bell(65,1.4),16,.3,0,.6)
add(boom(),18,1.15,0,.25);add(C,18.5,.7,0,.6)               # ZERO ... then nothing
i,j=int(19*B*SR),int(20*B*SR);cut=np.ones(N);cut[i:j-200]=0;f=int(.05*SR);cut[i-f:i]=np.linspace(1,0,f)
rw=whoosh(.33,1)
add(boom(),20,1.3,0,.2);add(whoosh(1.2,0),20,.7)
for k,m in enumerate((53,60,65,68,72)):add(bell(m+12,1.6,2),20,.17,k*.3-.6,.8)
for b,m in((21,72),(22,77),(23,80)):add(bell(m,1.2),b,.25,0,.6)
add(whoosh(.45,1),25.05,1);add(boom(),26,.9)
for i in range(46):
    b=26+4*rng.random()**1.2;add(tink(2600+rng.random()*2600,.35),b,.07,rng.random()*1.6-.8,.3)
for i in range(18):add(pluck(77+i*.7),26+1.5*(i/18)**1.6,.18)
add(tink(3136,1.0),27.5,.25,0,.5);add(boom(),27.5,.6)
add(whoosh(.45,0),30,.7);add(boom(),30,.7);add(tink(2350,1.4),31,.3,.1,.7);add(tink(1760,1.6),32,.35,-.1,.7)
add(whoosh(.35,1),33.25,1.1);add(boom(),34,1);add(whoosh(.35,0),34,.6);add(bell(77,1.3),36,.3,0,.6);add(tink(2637,1.2),36.5,.22,0,.6)
add(whoosh(.45,1),38.0,.35)
def rev(x):
    L=int(1.1*SR);t=np.arange(L)/SR;o=[]
    for c in(0,1):
        ir=filt(rng.normal(size=L),250,6500)*np.exp(-t*5.5);ir/=np.sqrt((ir**2).sum());M=1<<int(np.ceil(np.log2(N+L)));o.append(np.fft.irfft(np.fft.rfft(x[:,c],M)*np.fft.rfft(ir,M),M)[:N])
    return np.stack(o,1)
mix=dry+rev(wet)*.55
mix*=cut[:,None];i0=int(20*B*SR)-len(rw);mix[i0:i0+len(rw)]+=rw[:,None]*.35
mix=np.tanh(mix*.75);mix*=.89/np.abs(mix).max();mix[-240:]*=np.linspace(1,0,240)[:,None]
w=wave.open('score.wav','wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((mix*32767).astype('<i2').tobytes());w.close()
r=lambda a,b:20*np.log10(np.sqrt((mix[int(a*B*SR):int(b*B*SR)]**2).mean())+1e-9);print('dB groove',r(4,8),'rise',r(12,16),'silence',r(19,19.25),'drop',r(20,24),'price',r(26,30),'peak',np.abs(mix).max())
