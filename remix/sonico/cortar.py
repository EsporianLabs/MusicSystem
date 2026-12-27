# corta cada canal impreso en tramos con sonido y los guarda en FLAC. imp/plan.json dice dónde va cada uno
import numpy as np,json,subprocess,os,shutil
SR=44100;B=240/124*SR;LAT=round(.018*SR);LEN=184
SEC=[0,16,32,48,56,64,68.5,72,88,104,112,128,136,144,160,168,184]
N=[('kick','Kick'),('bajo','Bajo'),('palmas','Palmas'),('platillos','Platillos'),('loop','Percusión'),('golpes','Golpes y tambores'),('redoble','Redoble'),('guitarra','Guitarra'),('guitarra_dist','Guitarra distorsionada'),('gtr_quiebre','Guitarra del quiebre'),('voz','Voz'),('cortes','Cortes de voz'),('arpegio','Arpegio'),('sinte','Sinte metálico'),('colchon','Colchón'),('piano','Piano'),('efectos','Efectos')]
shutil.rmtree('imp/a',ignore_errors=True);os.makedirs('imp/a');rng=np.random.default_rng(1);plan=[];suma=None;tot=0;mem=0
for id,n in N:
    x=np.fromfile(f'imp/{id}.f32','f4').reshape(-1,2)[LAT:]
    mono=np.abs(x[:,0]-x[:,1]).max()<1e-4
    nb=(LEN+2)*4; E=[np.abs(x[int(i*B/4):int((i+1)*B/4)]).max(initial=0) for i in range(nb)]
    on=[e>10**(-62/20) for e in E]; R=[]
    for i,o in enumerate(on):
        if o: (R[-1].__setitem__(1,i+1) if R and i-R[-1][1]<8 else R.append([i,i+1]))
    R=[r for r in R if max(E[r[0]:r[1]])>10**(-52/20)]
    c=[]
    for k,(a,b) in enumerate(R):
        i0=int(round(a*B/4));y=x[i0:int(round(b*B/4))+int(.05*SR)]; y=y[:,:1] if mono else y; f=f'imp/a/{id}-{k}.flac'
        q=np.clip(np.round((y+(rng.random(y.shape)-rng.random(y.shape))/32768)*32768),-32768,32767).astype('<i2')
        subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar','44100','-ac',str(y.shape[1]),'-i','-','-compression_level','8',f],input=q.tobytes(),check=True)
        cut=[a]+[int(s*4) for s in SEC if a<s*4<b]+[b]; cut=[cut[0]]+[z for z in cut[1:-1] if z-a>=2 and b-z>=2]+[b]
        c.append(dict(f=f,a=a,b=b,cero=a*B/4/SR-i0/SR,cortes=cut,d=len(y)/SR)); tot+=os.path.getsize(f); mem+=y.size*4
    print(n,'mono' if mono else 'estéreo','pico %.2f'%np.abs(x).max(),[(r[0]/4,r[1]/4) for r in R])
    plan.append(dict(id=id,n=n,c=c)); suma=x.copy() if suma is None else suma+x
s=np.fromfile('imp/seco.f32','f4').reshape(-1,2)[LAT:]
print('suma de canales contra la mezcla: %.1f dB'%(10*np.log10(((suma-s)**2).mean()/(s**2).mean())),'| %d MB, en memoria %d MB'%(tot/1e6,mem/1e6)); json.dump(plan,open('imp/plan.json','w'))
