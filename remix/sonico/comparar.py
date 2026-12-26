# Resta el render de Sónico contra la mezcla de la mesa: cuanto más negativo, más iguales
import numpy as np,sys,json
B=240/124*44100
for n,a,z,fx in json.loads(sys.argv[1]):
    y=np.fromfile(f'imp/c_{n}.f32','f4').reshape(-1,2); r=np.fromfile('imp/ref.f32' if fx else 'imp/seco.f32','f4').reshape(-1,2); i=int(round(a*B)); 
    N=2**19; k0=min(len(y)//3,int(4*B)); w=y[k0:k0+N//2,0]; q=r[i+k0:i+k0+N//2+4000,0]; c=np.fft.irfft(np.fft.rfft(q,2*N)*np.conj(np.fft.rfft(w,2*N))); l=int(np.argmax(c[:4000])); 
    q=r[i+l:i+l+len(y)]; y=y[:len(q)]; print(n,'atraso',l); s=int(B)
    st=max(1,int(z-a)//10)
    for j in range(int(z-a)-1):
        if j%st: continue
        A=y[j*s:(j+1)*s]; R=q[j*s:(j+1)*s]; e=lambda x:10*np.log10((x**2).mean()+1e-12); g=(A*R).sum()/(A*A).sum(); print('  compás',a+j+1,'nivel %.2f vs %.2f'%(e(A),e(R)),'dif %.1f'%(e(A-R)-e(R)),'dif sin nivel %.1f'%(e(g*A-R)-e(R)))
