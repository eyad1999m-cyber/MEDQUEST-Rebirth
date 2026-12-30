# Makes public/notify/{cards,timer,plan,break}.mp3. Needs numpy, scipy and ffmpeg.
# Run: python3 -I scripts/notify-sounds.py <folder with the two unpacked npm packages> <output folder>
# Recordings, all CC0 (no credit owed): npm game-sound-effects 0.2.6 (Kenney casino and RPG audio, OpenGameArt page turn)
# and npm media-cut-workbench-sounds-sfx 0.1.0 (Ben Burnes, "Books, Paper, Writing"). The centrifuge and the notes are made here.
import numpy as np, subprocess, sys
from scipy.signal import butter, sosfilt, sosfiltfilt, fftconvolve
SR=44100; D=sys.argv[1]; OUT=sys.argv[2]; G=D+'/game-sound-effects/package/public/sounds/'; M=D+'/media-cut-workbench-sounds-sfx/package/audio/'
rng=np.random.default_rng(4)
def load(p):
    r=subprocess.run(['ffmpeg','-v','error','-i',p,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout
    x=np.frombuffer(r,np.float32).astype(float); return x/np.abs(x).max()
def filt(x,kind,f,o=2): return sosfilt(butter(o,f,kind,fs=SR,output='sos'),x)
def fade(x,a=.005,b=.08):
    x=x.copy(); n=int(a*SR); m=int(b*SR); x[:n]*=np.linspace(0,1,n); x[-m:]*=np.linspace(1,0,m)**1.5; return x
class Mix:
    def __init__(s,sec): s.l=np.zeros(int(sec*SR)); s.r=s.l.copy(); s.w=s.l.copy()
    def add(s,x,t,vol=1,pan=0,wet=.12):
        a=int(t*SR); x=x[:len(s.l)-a]; e=a+len(x); s.l[a:e]+=x*vol*(1-max(pan,0)); s.r[a:e]+=x*vol*(1+min(pan,0)); s.w[a:e]+=x*vol*wet
    def save(s,name,gain):
        n=int(1.1*SR); t=np.arange(n)/SR; out=[]
        for d in (s.l,s.r):
            ir=filt(rng.standard_normal(n)*np.exp(-t*5.5),'lowpass',3800); ir[:int(.012*SR)]=0; ir/=np.sqrt((ir**2).sum()); out.append(d+fftconvolve(s.w,ir)[:len(d)])
        y=np.stack(out,1); y=np.stack([fade(filt(c,'lowpass',9000),.004,.35) for c in y.T],1)
        y*=gain; pk=np.abs(y).max()
        if pk>.8: y*=.8/pk
        print(name,'peak',round(pk,2))
        subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar',str(SR),'-ac','2','-i','-','-c:a','libmp3lame','-b:a','112k',f'{OUT}/{name}.mp3'],input=y.astype(np.float32).tobytes(),check=True)
def note(midi,dur=1.4,bright=.25): # a soft wooden-glass key
    f=440*2**((midi-69)/12); t=np.arange(int(dur*SR))/SR
    x=np.sin(2*np.pi*f*t)*np.exp(-t*3.6)+bright*np.sin(2*np.pi*2*f*t)*np.exp(-t*7)+.08*np.sin(2*np.pi*4*f*t)*np.exp(-t*16); return fade(x,.008,.1)
def soft(x,f=6500,drive=2.2,even=.55): # even out a recording: quiet parts up, sharp clicks down
    x=filt(filt(x,'lowpass',f),'highpass',140); e=np.sqrt(np.convolve(x**2,np.ones(900)/900,'same')); x=x/np.maximum(e,.18*e.max())**even; x/=np.percentile(np.abs(x),99.7); return np.tanh(x*drive)/drive*1.6

# Flashcards: a real deck is shuffled, two cards are laid down, one small note.
c=Mix(3.0); sh=load(G+'casino-audio/card-shuffle.mp3'); e=np.convolve(np.abs(sh),np.ones(2000)/2000,'same'); st=max(0,int(np.argmax(e>.12*e.max()))-1000)
c.add(fade(soft(sh[st:st+int(1.15*SR)],4200),.25,.25),.02,.17,-.15)
c.add(soft(load(G+'casino-audio/card-place-1.mp3'),4200),1.22,.2,-.3); c.add(soft(load(G+'casino-audio/card-place-3.mp3'),4200),1.5,.22,.3)
c.add(note(79),1.58,.2,.1,.3); c.add(note(84,1.4),1.72,.18,.1,.3); c.save('cards',.75)

# Focus timer: the centrifuge winds down, settles, and its lid clicks open.
T=3.0; n=int(T*SR); t=np.arange(n)/SR; sp=np.clip(1-t/2.75,0,1)**1.35; f=7+118*sp; ph=2*np.pi*np.cumsum(f)/SR; hum=np.zeros(n)
for k,a in [(1,.5),(2,.55),(3,.5),(4,.5),(5,.22),(6,.34),(8,.2),(12,.06)]: hum+=a*np.sin(k*ph+k*.7)
hum*=1+.12*np.sin(ph/2); whine=np.sin(14*ph)*.05*sp; noise=rng.standard_normal(n); air=np.zeros(n)
for lo,hi,at in [(180,500,0),(400,1000,.45),(800,1900,.8)]: air+=sosfilt(butter(2,[lo,hi],'bandpass',fs=SR,output='sos'),noise)*np.clip((sp-at+.25)/.35,0,1)*.5
env=np.clip(t/.7,0,1)*(sp**.6); mach=filt((hum*.4+whine+air*1.5*(1+.25*np.sin(ph)))*env,'lowpass',1600)
m=Mix(4.6); m.add(mach,0,.27,0,.1)
m.add(soft(load(G+'rpg-audio/bookPlace1.mp3'),1800),2.72,.15,0,.15)
for k,(p,d) in enumerate([(76,2.98),(81,3.2)]): m.add(note(p,1.4,.12),d,.27,0,.3)
m.save('timer',.66)

# Study plan: a pencil writes the plan, the page turns, three steps up: start.
p=Mix(3.6); w=load(M+'166-pencil-write.wav'); W=int(np.argmax(np.convolve(np.abs(w),np.ones(int(1.1*SR)),'valid')[::200]))*200; p.add(fade(soft(w[W:W+int(1.1*SR)],3800,even=.2),.2,.15),.02,.13,-.2)
p.add(soft(load(G+'opengameart/page_turn-1.mp3'),4200),1.15,.15,.2)
for q,d,v in [(67,1.72,.26),(72,1.92,.28),(76,2.12,.3)]: p.add(note(q,1.4,.2),d,v,0,.3)
p.add(note(60,1.5,.1),2.12,.16,0,.3); p.save('plan',.6)

# Break over: the centrifuge's lid closes, it starts up again, and three rising notes call twice.
T=2.4; n=int(T*SR); t=np.arange(n)/SR; sp=np.clip(t/1.9,0,1)**1.35; f=7+118*sp; ph=2*np.pi*np.cumsum(f)/SR; hum=np.zeros(n)
for k,a in [(1,.5),(2,.55),(3,.5),(4,.5),(5,.22),(6,.34),(8,.2),(12,.06)]: hum+=a*np.sin(k*ph+k*.7)
air=filt(rng.standard_normal(n),'bandpass',[400,1600])*.35*sp
b=Mix(4.4); b.add(soft(load(G+'rpg-audio/bookPlace1.mp3'),1800),.02,.13,0,.15)
b.add(fade(filt((hum*.4+air)*(1+.12*np.sin(ph/2))*sp**.6,'lowpass',1600),.2,.9),.2,.22,0,.1)
for at,v in [(1.5,.28),(2.6,.32)]:
    for k,q in enumerate([72,76,81]): b.add(note(q,1.4,.2),at+k*.18,v,0,.3)
b.save('break',.6)
