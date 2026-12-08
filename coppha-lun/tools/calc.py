"""Lõi tính toán tham chiếu (TCVN 9362:2026). Excel phải khớp hàm này."""
from tables import ALPHA, MGQC
import math

GW = 10.0  # kN/m3

def interp(x, xs, ys):
    if x <= xs[0]: return ys[0]
    if x >= xs[-1]: return ys[-1]
    for i in range(len(xs)-1):
        if xs[i] <= x <= xs[i+1]:
            t = (x-xs[i])/(xs[i+1]-xs[i]); return ys[i]+t*(ys[i+1]-ys[i])

ETA_X = [1.0,1.4,1.8,2.4,3.2,5.0,10.0]          # η tương ứng cột 1.0..5 và băng (η=10)
XI = [r[0] for r in ALPHA]

def alpha(xi, eta):
    xi = min(max(xi,0),12.0)
    col = lambda j: interp(xi, XI, [r[1][j] for r in ALPHA])
    cols = [col(j) for j in range(1,8)]
    return interp(eta, ETA_X, cols)

def sigma_zg(D, layers, W):
    """ứng suất hữu hiệu bản thân tại độ sâu D (m) kể từ mặt đất; layers: dict gamma, top, bot"""
    s = 0.0
    for L in layers:
        t, b = L["top"], min(L["bot"], D)
        if b <= t: continue
        dry = max(0.0, min(b, W) - t)
        wet = (b - t) - dry
        s += L["gamma"]*dry + (L["gamma"]-GW)*wet
    return s

def layer_at(D, layers):
    for L in layers:
        if L["top"] <= D < L["bot"]: return L
    return layers[-1]

def calc_case(c, layers, W, opt):
    """c: dict L,b,H,Df,p1..p5 ; opt: dict"""
    L_, b, Df = c["L"], c["b"], c["Df"]
    p = sum(c[k] for k in ("p1","p2","p3","p4","p5"))
    szg0 = sigma_zg(Df, layers, W)
    out = dict(p=p, pd=szg0, p0=p-szg0)
    # --- cường độ tính toán (6)
    z = b/2 if b < 10 else 4+0.1*b
    ov = []
    for Ly in layers:
        o = max(0.0, min(Ly["bot"], Df+z) - max(Ly["top"], Df)); ov.append(o)
    so = sum(ov)
    phi = sum(o*Ly["phi"] for o,Ly in zip(ov,layers))/so
    cc = sum(o*Ly["c"] for o,Ly in zip(ov,layers))/so
    gII = (sigma_zg(Df+z,layers,W)-szg0)/z
    gIIp = szg0/Df
    Mg = interp(phi,[r[0] for r in MGQC],[r[1] for r in MGQC])
    Mq = interp(phi,[r[0] for r in MGQC],[r[2] for r in MGQC])
    Mc = interp(phi,[r[0] for r in MGQC],[r[3] for r in MGQC])
    kz = 1.0 if b < 10 else 8.0/b+0.2
    d1 = Df
    gc1, gc2, k = opt["gc1"], opt["gc2"], opt["k"]
    R = gc1*gc2/k*(Mg*kz*b*gII + Mq*d1*gIIp + Mc*cc)
    out.update(z=z, phi=phi, c=cc, gII=gII, gIIp=gIIp, Mg=Mg, Mq=Mq, Mc=Mc, kz=kz, R=R)
    # --- lún
    eta = L_/b
    h = 0.4*b
    N = opt["N"]
    zs = [j*h for j in range(N+1)]
    sp = [alpha(zz*2/b, eta)*p for zz in zs]
    sg = [sigma_zg(Df+zz, layers, W) for zz in zs]
    Hmin = b/2 if b <= 10 else (4+0.1*b if b <= 60 else 10)
    z05 = next(zz for zz,a,g in zip(zs,sp,sg) if a <= 0.5*g)
    Hc0 = max(z05, Hmin)
    Ly0 = layer_at(Df+Hc0, layers)
    soft = Ly0["E"] <= 7000
    if soft and opt["soft_ext"]:
        z02 = next(zz for zz,a,g in zip(zs,sp,sg) if a <= 0.2*g)
        Hc = max(Ly0["bot"]-Df, z02)
    else:
        Hc = Hc0
    zb = [min(zz, Hc) for zz in zs]
    s_tot = 0.0; rows = []
    for j in range(1,N+1):
        hi = zb[j]-zb[j-1]
        if hi <= 1e-12: break
        a1 = alpha(zb[j-1]*2/b, eta); a2 = alpha(zb[j]*2/b, eta)
        am = (a1+a2)/2
        zm = Df+(zb[j-1]+zb[j])/2
        Ei = layer_at(zm, layers)["E"]
        Ee = opt["ke"]*Ei
        if p <= szg0:
            ds = opt["beta"]*am*p*hi/Ee
        else:
            ds = opt["beta"]*(am*(p-szg0)*hi/Ei + am*szg0*hi/Ee)
        s_tot += ds
        rows.append((j, zb[j-1], zb[j], hi, am*p, Ei, Ee, ds*100))
    out.update(eta=eta, h=h, z05=z05, Hc0=Hc0, Hc=Hc, soft=soft, s_cm=s_tot*100, rows=rows)
    return out

DEFAULT_LAYERS = [
 dict(name="A", type="Cát", gamma=19.5, phi=29.23, c=5.4, E=2700, top=0.0, bot=2.0),
 dict(name="1a", type="Sét", gamma=15.1, phi=3.57, c=7.2, E=2260, top=2.0, bot=25.6),
 dict(name="1b", type="Sét", gamma=16.6, phi=4.90, c=10.5, E=2400, top=25.6, bot=29.0),
 dict(name="3", type="Cát", gamma=21.0, phi=32.73, c=8.4, E=21100, top=29.0, bot=41.7),
 dict(name="4", type="Sét", gamma=20.3, phi=16.28, c=42.5, E=12800, top=41.7, bot=47.0),
 dict(name="5", type="Cát", gamma=21.3, phi=33.68, c=9.9, E=27400, top=47.0, bot=73.5),
]
if __name__ == "__main__":
    opt = dict(gc1=1.1, gc2=1.0, k=1.1, N=150, soft_ext=True, ke=5.0, beta=0.8)
    cases = {
     "Dam": dict(L=12, b=0.8, H=0.9, Df=6.8, p1=22.5, p2=2.5, p3=0.11, p4=2.5, p5=2.0),
     "San": dict(L=12, b=1.22, H=0.2, Df=5.9, p1=5.0, p2=0.0, p3=0.11, p4=2.5, p5=2.0)}
    for n,c in cases.items():
        r = calc_case(c, DEFAULT_LAYERS, 1.2, opt)
        print(n, {k: (round(v,4) if isinstance(v,float) else v) for k,v in r.items() if k!="rows"}, len(r["rows"]))
