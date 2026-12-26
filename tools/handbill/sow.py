# A prize-pig block in the old manner: a black silhouette with the light cut out of it
import numpy as np, cv2
from scipy.ndimage import gaussian_filter as G, distance_transform_edt as DT, map_coordinates as mc
rng=np.random.default_rng(1895);W,H=2000,1240
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
def crv(p,closed=True,n=24):
    p=np.array(p,float);N=len(p);o=[]
    for i in range(N if closed else N-1):
        a,b,c,d=(p[(i-1)%N],p[i],p[(i+1)%N],p[(i+2)%N]) if closed else(p[max(i-1,0)],p[i],p[i+1],p[min(i+2,N-1)])
        t=np.linspace(0,1,n,endpoint=False)[:,None];o.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t**2+(-a+3*b-3*c+d)*t**3))
    return np.concatenate(o)
def fill(p):
    p=[(x,y if y<990 else 990+(y-990)*.80) for x,y in p]
    m=np.zeros((H,W),np.uint8);cv2.fillPoly(m,[np.round(crv(p)*16).astype(np.int32)],255,cv2.LINE_AA,4);return m/255.
body=[(150,640),(168,612),(215,598),(262,566),(298,512),(345,462),(410,420),(470,372),(560,318),(700,276),(880,256),(1080,250),(1280,256),(1460,280),(1610,330),(1720,410),(1790,520),(1812,650),(1790,790),(1730,890),(1650,965),(1500,1024),(1300,1056),(1080,1068),(860,1060),(690,1034),(590,1000),(530,955),(478,915),(410,886),(340,850),(285,800),(240,752),(196,722),(160,700),(146,668)]
B=fill(body)
near_f=fill([(560,880),(700,890),(735,960),(712,1040),(700,1096),(712,1128),(690,1146),(625,1146),(612,1126),(618,1080),(600,1020),(560,960)])
near_h=fill([(1500,860),(1700,850),(1770,880),(1752,960),(1700,1020),(1686,1070),(1700,1122),(1682,1146),(1612,1146),(1598,1124),(1606,1070),(1580,1010),(1510,960)])
far_f=fill([(770,960),(890,960),(880,1040),(866,1090),(872,1118),(850,1132),(796,1132),(786,1112),(792,1060)])
far_h=fill([(1380,960),(1500,960),(1490,1040),(1470,1090),(1476,1116),(1456,1130),(1402,1130),(1392,1110),(1398,1050)])
EAR=[(492,392),(486,330),(452,286),(400,276),(350,304),(312,360),(286,430),(276,492),(304,506),(352,482),(402,456),(450,436)]
ear=fill(EAR)
farear=fill([(392,300),(360,262),(316,262),(276,300),(250,360),(236,420),(256,436),(300,410),(340,370)])
S=np.maximum.reduce([B,near_f,near_h]);sil=np.maximum.reduce([S,far_f,far_h,ear,farear])
def inflate(m,R):
    d=np.clip(DT(m>.5)/R,0,1);return np.sqrt(1-(1-d)**2)*R
hgt=G(np.maximum.reduce([inflate(B,330),inflate(near_f,60)+110,inflate(near_h,75)+120])*(S>.5),7)
def bl(cx,cy,rx,ry,a=0):
    c,s=np.cos(np.radians(a)),np.sin(np.radians(a));u=((xx-cx)*c+(yy-cy)*s)/rx;v=(-(xx-cx)*s+(yy-cy)*c)/ry;return np.exp(-(u*u+v*v))
hgt+=60*bl(700,640,190,270,8)+75*bl(1590,660,190,260,-8)+34*bl(440,690,90,100)+26*bl(1120,560,260,220)      # shoulder, ham, jowl, flank
gy,gx=np.gradient(hgt);nz=1/np.sqrt(gx**2+gy**2+1);nx,ny=-gx*nz,-gy*nz
L=np.array([-.34,-.80,.50]);L/=np.linalg.norm(L)
lit=np.clip(nx*L[0]+ny*L[1]+nz*L[2],0,1)
tone=.90*np.clip((lit-.44)/.56,0,1)**2.1+.085*np.clip((lit-.05)/.3,0,1)
tone+=.16*np.clip((ny-.55)/.4,0,1)*(yy>820)                                                                # a little light thrown up from the grass
def line(p,w,soft,amt):                                                                                    # folds in the hide
    global tone
    m=np.zeros((H,W),np.uint8);cv2.polylines(m,[np.round(crv(p,False)*16).astype(np.int32)],False,255,w,cv2.LINE_AA,4);tone*=1-amt*np.clip(G(m/255.,soft)*2,0,1)
line([(560,420),(520,520),(505,640),(520,760),(560,860)],16,7,.95);line([(500,600),(455,700),(470,830)],10,5,.9);line([(380,720),(372,790),(400,850)],8,5,.8)
line([(905,430),(872,560),(862,700),(880,850)],12,16,.65);line([(1405,430),(1372,570),(1380,720),(1430,880),(1500,960)],14,9,.9)
line([(610,470),(590,560),(592,640)],8,6,.6);line([(300,590),(330,640),(335,700)],7,5,.8)
tone*=1-.75*G(near_f*(yy<930)*0+np.maximum(far_f,far_h),3)
tone=np.where(near_f>.5,np.maximum(tone,.0)+.34*bl(640,1040,22,110)+.06,tone);tone=np.where(near_h>.5,tone+.34*bl(1622,1040,24,110)+.03,tone)
face=bl(260,650,120,90);tone=np.clip(tone+.34*face+.16*bl(400,800,90,60,30),0,1)
tone=np.clip(tone,0,1);tone[(far_f>.5)&(S<.5)]=.05;tone[(far_h>.5)&(S<.5)]=.05
# direction of the graver: down the ribs, bulging away from the middle; along the face
cx=1090.;bulge=np.clip((xx-cx)/680,-1.1,1.1);mid=640
ang=np.arctan2(1.0,-1.35*bulge*(yy-mid)/400.)                                                              # tangent of a rib
fw=1/(1+np.exp((xx-520)/28));fa=np.arctan2(.30,-1)+.9*(yy-650)/300.
vx=np.cos(ang)*(1-fw)-np.abs(np.cos(fa))*fw;vy=np.sin(ang)*(1-fw)+np.sin(fa)*fw*-.8
leg=np.maximum(near_f,near_h)*(yy>940);vx=vx*(1-leg)+.16*leg;vy=vy*(1-leg)+.98*leg
n=np.hypot(vx,vy)+1e-6;vx/=n;vy/=n
at=lambda a,x,y:a[int(min(max(y,0),H-1)),int(min(max(x,0),W-1))]
img=np.zeros((H,W),np.uint8);cut=np.zeros((H,W),np.uint8)
def stroke(x,y,length,scale,mask,vx=vx,vy=vy,tone=tone,wob=.05):
    P=[];x0,y0=x,y
    for sgn in(-1,1):
        x,y=x0,y0;q=[]
        for k in range(int(length/8)):
            if at(mask,x,y)<.5:break
            q.append((x,y));x+=sgn*vx[int(y)%H,int(x)%W]*4;y+=sgn*vy[int(y)%H,int(x)%W]*4+rng.normal(0,wob)
        P=q[::-1]+P if sgn<0 else P+q[1:]
    if len(P)<4:return
    m=len(P);a=[];b=[]
    for i,(px,py) in enumerate(P):
        t=at(tone,px,py);w=scale*np.clip(t*1.15-.03,0,1)*np.sin(np.pi*(i+.6)/(m+.2))**.45*rng.uniform(.86,1.1)
        dx,dy=-vy[int(py)%H,int(px)%W],vx[int(py)%H,int(px)%W];a.append((px+dx*w,py+dy*w));b.append((px-dx*w,py-dy*w))
    cv2.fillPoly(cut,[np.round(np.array(a+b[::-1])*16).astype(np.int32)],255,cv2.LINE_AA,4)
inner=(DT(S>.5)>7).astype(float)*(np.maximum(ear,0)<.5)
# evenly laid strokes, each one a separate cut
occ=np.zeros((H//4+2,W//4+2),np.uint8);pts=rng.uniform((130,230),(1830,1150),(60000,2))
grid=np.full((H,W),255,np.uint8)
def lay(count,sp,lo,hi,scale,mask,tmin,**k):
    o=np.zeros((H,W),np.uint8);c=0
    for px,py in rng.uniform((130,200),(1830,1150),(count,2)):
        if at(mask,px,py)<.5 or at(tone,px,py)<tmin or o[int(py),int(px)]:continue
        ln=rng.uniform(lo,hi);stroke(px,py,ln,scale,mask,**k);c+=1
        ex=vx[int(py),int(px)]*ln*.42;ey=vy[int(py),int(px)]*ln*.42;cv2.line(o,(int(px-ex),int(py-ey)),(int(px+ex),int(py+ey)),255,sp*2-1)
    return c
print(lay(90000,8,40,105,5.2,inner,.05))
# cross cuts where the light is strongest
cx_,cy_=-vy,vx
o=np.zeros((H,W),np.uint8)
for px,py in rng.uniform((330,240),(1800,900),(30000,2)):
    if at(inner,px,py)<.5 or at(tone,px,py)<.50 or o[int(py),int(px)]:continue
    stroke(px,py,rng.uniform(26,60),2.9*1.0,inner,vx=cx_,vy=cy_);cv2.circle(o,(int(px),int(py)),13,255,-1)
E_=np.clip(ear,0,1);et=np.zeros((H,W));et=np.clip(.25+.75*bl(356,390,60,110,32),0,1)*(DT(ear>.5)>6)
evx=np.full((H,W),-.52);evy=np.full((H,W),.86);em=(DT(ear>.5)>6).astype(float)
o=np.zeros((H,W),np.uint8)
for px,py in rng.uniform((270,270),(495,510),(5000,2)):
    if at(em,px,py)<.5 or o[int(py),int(px)]:continue
    stroke(px,py,rng.uniform(40,90),4.4,em,vx=evx,vy=evy,tone=et);cv2.line(o,(int(px+20),int(py-33)),(int(px-20),int(py+33)),255,13)
ink=np.clip(sil-cut/255.*np.maximum(S,ear),0,1)
def blk(p,w,v=1.,closed=False):
    global ink
    m=np.zeros((H,W),np.uint8);q=[np.round(crv(p,closed)*16).astype(np.int32)]
    (cv2.fillPoly(m,q,255,cv2.LINE_AA,4) if closed else cv2.polylines(m,q,False,255,w,cv2.LINE_AA,4));m=m/255.;ink=ink*(1-m)+v*m
# outline of the ear, eye, mouth, nostril, trotters
blk(EAR+[EAR[0]],10)
blk([(262,590),(290,574),(322,578),(338,594),(312,606),(280,606)],0,0,True);blk([(276,590),(294,581),(314,583),(322,594),(304,602),(284,601)],0,1,True);cv2.circle(ink,(294,589),3,0,-1)
blk([(254,578),(288,562),(326,564),(350,580)],7);blk([(268,618),(300,622),(334,612)],4)
blk([(160,704),(210,706),(262,722),(312,722),(350,704)],8);blk([(350,704),(362,692),(364,676)],6)
blk([(162,648),(172,638),(184,646),(178,660),(166,662)],0,1,True);blk([(196,612),(206,650),(196,700)],5);blk([(218,604),(228,640),(222,668)],3)
for x in(650,1642):blk([(x,1082),(x+3,1115)],7);blk([(x-34,1076),(x,1083),(x+42,1076)],5)
# tail
blk([(1786,470),(1836,440),(1878,452),(1884,492),(1850,506),(1832,478),(1858,440),(1912,424)],20);blk([(1800,462),(1838,446),(1868,456),(1874,486),(1852,496)],5,0)
# bristles along the back
back=crv(body)[int(24*6.5):int(24*18)]
for i in range(0,len(back)-6,2):
    if rng.random()<.8:
        x,y=back[i];l=rng.uniform(6,20);a=rng.uniform(.25,.75);cv2.line(ink,(int(x),int(y+3)),(int(x+l*np.cos(a)),int(y-l*np.sin(a)*1.1)),1,2,cv2.LINE_AA)
# grass and shadow
gr=np.zeros((H,W))
for _ in range(1500):
    u=rng.normal(0,.42);x=1010+u*900;y=1110+rng.exponential(22)-14*(abs(u)<.6);l=rng.uniform(20,110)*(1-min(abs(u),.9)*.6)
    if abs(u)>1.02 or y>1225:continue
    cv2.line(gr,(int(x-l/2),int(y+rng.normal(0,3))),(int(x+l/2),int(y+rng.normal(0,3))),1,int(rng.integers(2,6)),cv2.LINE_AA)
for _ in range(420):
    u=rng.uniform(-1,1);x=1010+u*930;y=1118+rng.uniform(-14,44);l=rng.uniform(14,46);t=rng.normal(0,.35);cv2.line(gr,(int(x),int(y)),(int(x+l*np.sin(t)),int(y-l*np.cos(t))),1,3,cv2.LINE_AA)
for _ in range(240):
    u=rng.uniform(-.9,.9);x=1010+u*900;y=1114+rng.uniform(-6,50);cv2.line(gr,(int(x),int(y)),(int(x+rng.uniform(20,70)),int(y+2)),0,2,cv2.LINE_AA)
ink=np.maximum(ink,gr*(sil<.5))
# printed on a tired press
worn=G(rng.standard_normal((H,W)),1.3)*2.4;patch=G(rng.standard_normal((H,W)),46);patch/=patch.std()
v=G(ink,1.5)+worn*.055+.0*patch;thr=.5+np.clip(patch-1.1,0,2)*.10
a=np.clip((v-thr)*5+.5,0,1);sp=(G(rng.standard_normal((H,W)),1.7)*3.4);a*=1-np.clip((sp-2.75+np.clip(patch,0,2)*.35)*3,0,1)*.9
out=np.zeros((H,W,4),np.uint8);out[...,:3]=(15,18,23);out[...,3]=(a*255).astype(np.uint8)
ys,xs=np.where(a>.4);out=out[max(ys.min()-6,0):ys.max()+6,max(xs.min()-6,0):xs.max()+6];cv2.imwrite('cut.png',out);print(out.shape)
