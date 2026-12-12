// Orthographic clay miniatures. Rounded primitives, area light and ambient occlusion.
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <thread>
#include <vector>
using namespace std;
struct V{
 double x=0,y=0,z=0;
 double operator[](int i)const{return i==0?x:i==1?y:z;}
 V operator+(V v)const{return {x+v.x,y+v.y,z+v.z};}
 V operator-(V v)const{return {x-v.x,y-v.y,z-v.z};}
 V operator*(double a)const{return {x*a,y*a,z*a};}
 V mul(V v)const{return {x*v.x,y*v.y,z*v.z};}
 double dot(V v)const{return x*v.x+y*v.y+z*v.z;}
 double len()const{return sqrt(dot(*this));}
 V unit()const{return *this*(1/max(1e-12,len()));}
 V abs3()const{return {abs(x),abs(y),abs(z)};}
 V spin(double a)const{return {cos(a)*x-sin(a)*y,sin(a)*x+cos(a)*y,z};}
};
V lo(V a,V b){return {min(a.x,b.x),min(a.y,b.y),min(a.z,b.z)};}
V hi(V a,V b){return {max(a.x,b.x),max(a.y,b.y),max(a.z,b.z)};}
struct Ray{V o,d,inv;Ray(V a,V b):o(a),d(b),inv{1/b.x,1/b.y,1/b.z}{}};
struct Bounds{
 V a={999,999,999},b={-999,-999,-999};
 double enter(const Ray&r,double end)const{
  V x=(a-r.o).mul(r.inv),y=(b-r.o).mul(r.inv),u=lo(x,y),v=hi(x,y);
  double t=max({0.,u.x,u.y,u.z});
  return t<=min({end,v.x,v.y,v.z})?t:1e4;
 }
};
struct Obj:Bounds{
 V pos,h,col;double rad,angle;bool ball;
 V local(V p)const{return angle?p.spin(-angle):p;}
 double dist(V p)const{
  V q=p.abs3()-h;
  return hi(q,{}).len()+min(0.,max({q.x,q.y,q.z}))-rad;
 }
 double hit(const Ray&r,double t,double end)const{
  V p=local(r.o-pos),d=local(r.d);
  if(ball){
   V a=d.mul(h),b=p.mul(h);double u=a.dot(b),v=a.dot(a),det=u*u-v*(b.dot(b)-1);
   if(det<=0)return 1e4;
   t=(-u-sqrt(det))/v;
   return t>0?t:1e4;
  }
  for(int i=0;i<32&&t<end;i++){
   double step=dist(p+d*t);
   if(step<.00015)return t;
   t+=step;
  }
  return 1e4;
 }
 V normal(V pt)const{
  V q=local(pt-pos);
  return (ball?q.mul(h).mul(h):q-hi(h*(-1),lo(h,q))).spin(angle).unit();
 }
};
vector<Obj> obj;
struct Tree:Bounds{int l=-1,r=-1,id=-1;};
Tree tree[2048];int countNodes=0;
int build(int l,int r){
 int id=countNodes++;auto&n=tree[id];
 for(int i=l;i<r;i++){n.a=lo(n.a,obj[i].a);n.b=hi(n.b,obj[i].b);}
 if(l+1==r)n.id=l;
 else{
  V h=n.b-n.a;int axis=h.x>h.y?0:1;if(h.z>h[axis])axis=2;
  int m=(l+r)/2;
  nth_element(obj.begin()+l,obj.begin()+m,obj.begin()+r,[axis](const Obj&a,const Obj&b){return a.pos[axis]<b.pos[axis];});
  n.l=build(l,m);n.r=build(m,r);
 }
 return id;
}
int trace(const Ray&r,double&end,bool shadow=false){
 int stack[64]={0},top=1,best=-1;
 while(top){
  auto&n=tree[stack[--top]];
  double t=n.enter(r,end);if(t>=end)continue;
  if(n.id<0){stack[top++]=n.l;stack[top++]=n.r;continue;}
  double s=obj[n.id].hit(r,t,end);
  if(s<end){best=n.id;end=s;if(shadow)return best;}
 }
 return best;
}
void shape(V p,V h,int rgb,double r,double angle=0){
 Obj o;o.ball=r<0;o.pos=p;o.rad=r;o.angle=angle;
 o.col=V{double(rgb>>16),double(rgb>>8&255),double(rgb&255)}*(1./255);
 o.h=o.ball?V{1/h.x,1/h.y,1/h.z}:h-V{r,r,r};
 V dim=hi(h.spin(angle).abs3(),h.spin(-angle).abs3());
 o.a=p-dim;o.b=p+dim;obj.push_back(o);
}
void egg(V p,V h,int c,double a=0){shape(p,h,c,-1,a);}
void dot(V p,double r,int c){egg(p,{r,r,r},c);}
void bar(V a,V b,double r,int c){
 V d=b-a;int n=ceil(d.len()/(r*.27));
 for(int i=0;i<=n;i++)dot(a+d*(double(i)/n),r,c);
}
const int navy=0x1e2544,black=0x211c29,white=0xfffaf3,blue=0x4255eb,lemon=0xffc634,
 peach=0xff825d,grass=0x23be91,sky=0xb6ddff,grey=0x9ca9bf;
void human(int k,bool portrait){
 int skin[]={0xffb184,0x98533d,0xf5a166},hair[]={0x38222a,0x231b2a,0x972d1d},coat[]={lemon,grass,peach},seat[]={blue,0x483889,0x1f715b};
 int s=skin[k],h=hair[k],c=coat[k],u=seat[k];
 egg({0,1.64,-.56},{.58,.69,.43},c);
 egg({0,2.14,-.47},{.3,.185,.27},c);dot({0,2.23,-.47},.214,s);
 shape({0,2.72,-.44},{.505,.555,.49},s,.4);
 egg({0,2.91,-.6},{.57,.535,.516},h);
 if(k==0){
  for(int i=0;i<6;i++)egg({-.41+i*.15,3.17+.08*sin(i),-.13},{.2,.18+.07*cos(i),.21},h,.83);
 }else if(k==1){
  for(int i=0;i<14;i++)dot({.464*cos(i*2.4),3.12+.22*sin(i*2.4),-.32+.2*cos(i)},.215,h);
  dot({0,3.46,-.69},.36,h);
 }else{
  shape({0,3.22,-.53},{.61,.38,.55},h,.32);
  shape({0,3.16,-.52},{.64,.125,.57},peach,.12);
  dot({0,3.61,-.58},.14,lemon);
 }
 for(int i:{-1,1}){
  dot({i*.488,2.65,-.396},.125,s);
  egg({i*.187,2.734,.047},{.04,.073,.035},black);
  egg({i*.19,2.881,.033},{.093,.025,.023},h,i*-.12);
  if(k==0){
   shape({i*.542,2.735,-.407},{.126,.238,.219},navy,.115);
   shape({i*.646,2.735,-.407},{.075,.202,.176},blue,.073);
   egg({i*.716,2.735,-.407},{.014,.078,.078},sky);
  }
  if(k==1)dot({i*.527,2.535,-.338},.055,lemon);
  if(k==2)for(int j=0;j<40;j++)dot({i*.212+.172*cos(j*.15708),2.72+.158*sin(j*.15708),.09},.018,navy);
 }
 if(k==0)for(int j=0;j<34;j++)egg({.602*cos(j*.0952),2.78+.765*sin(j*.0952),-.465},{.048,.05,.083},blue);
 if(k==2)bar({-.05,2.76,.09},{.05,2.76,.09},.017,navy);
 egg({0,2.63,.045},{.083,.081,.099},s);
 for(int j=-4;j<=4;j++)dot({.018*j,2.475+.0015*j*j,.042},.012,black);
 if(portrait)return;
 shape({0,1.35,-1.035},{.77,.793,.14},u,.136);
 shape({0,.953,-.55},{.76,.143,.62},u,.14);
 bar({0,.87,-.612},{0,.18,-.612},.09,navy);
 for(int j=0;j<5;j++){
  V p={.64*sin(j*1.257),.134,-.612+.64*cos(j*1.257)};
  bar({0,.216,-.612},p,.053,navy);dot(p+V{0,-.055,0},.086,black);
 }
 for(int i:{-1,1}){
  shape({i*.305,1.066,-.076},{.222,.191,.58},navy,.188);
  shape({i*.306,.689,.389},{.185,.52,.193},navy,.18);
  shape({i*.312,.175,.513},{.195,.145,.337},white,.14);
  shape({i*.312,.088,.513},{.201,.066,.358},u,.064);
  bar({i*.39,1.914,-.526},{i*.643,1.632,.049},.174,c);
  bar({i*.643,1.632,.049},{i*.431,1.601,.422},.154,c);
  egg({i*.3,1.587,.51},{.207,.101,.153},s);
  for(int j:{-1,1})shape({i*1.145,.676,.82+j*.439},{.073,.676,.075},navy,.038);
 }
 shape({0,1.389,.82},{1.495,.088,.678},k==1?sky:0xffe6c6,.087);
 shape({0,1.51,.693},{.684,.035,.43},grey,.031);
 for(int i=-5;i<=5;i++)for(int j=0;j<4;j++)shape({i*.112,1.55,.445+.129*j},{.049,.011,.051},navy,.009);
 shape({0,1.941,1.101},{.697,.433,.041},navy,.04);
 shape({0,1.941,1.126},{.67,.409,.032},k==0?0x6874a1:u,.031);
 dot({.001,1.936,1.157},.071,white);
 shape({.999,1.65,.534},{.142,.177,.142},white,.105);
 egg({.999,1.825,.534},{.118,.009,.118},0x552f24);
 for(int j=0;j<20;j++)dot({1.136+.089*sin(j*.165),1.661+.093*cos(j*.165),.534},.028,white);
 shape({-1.093,1.637,.812},{.185,.171,.179},k==0?peach:lemon,.085);
 for(int j=-1;j<2;j++)egg({-1.093+.131*j,1.927-.067*abs(j),.812+.056*j},{.083,.245,.093},j?grass:0x138765,-j*.647);
}
void agent(){
 shape({0,0,0},{.9,.663,.545},white,.377);
 shape({0,.005,.338},{.768,.481,.296},navy,.295);
 for(int i:{-1,1}){
  shape({i*.246,0,.634},{.084,.18,.036},0x61ffca,.035);
  shape({i*.873,0,0},{.144,.282,.252},blue,.142);
 }
 bar({0,.61,0},{0,.866,0},.043,navy);dot({0,.914,0},.148,lemon);
}
void terminal(){
 shape({0,0,0},{1,.805,.38},blue,.237);
 shape({0,.026,.26},{.881,.684,.19},navy,.188);
 bar({-.438,.301,.45},{-.13,.014,.45},.075,white);
 bar({-.438,-.267,.45},{-.13,.014,.45},.075,white);
 bar({.045,-.267,.45},{.431,-.267,.45},.073,0x6fffbe);
}
thread_local unsigned seed;
double ran(){seed^=seed<<13;seed^=seed>>17;seed^=seed<<5;return seed/4294967296.;}
V jitter(){return {ran()-.5,ran()-.5,ran()-.5};}
int main(int argc,char**argv){
 if(argc!=4)return 2;
 int k=atoi(argv[1]),size=atoi(argv[2]),samples=atoi(argv[3]);
 if(k<3)human(k,false);else if(k==3)agent();else if(k==4)terminal();else human(2,true);
 build(0,obj.size());
 double yaw=k<3?(k==1?-.727:.747):k==3?-.32:k==4?.43:-.41,pitch=k<3?.448:.235;
 V dir={sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch)},right={cos(yaw),0,-sin(yaw)},up={-sin(yaw)*sin(pitch),cos(pitch),-cos(yaw)*sin(pitch)};
 V mid=k<3?V{0,1.58,0}:k==5?V{0,2.39,-.49}:V{0,.098,0};
 V light=V{-.55,1,.65}.unit();
 double span=k<3?4.95:k==5?2.99:2.41;
 vector<unsigned char> data(4*size*size);atomic<int> row=0;
 auto worker=[&](){
  for(int y;(y=row++)<size;)for(int x=0;x<size;x++){
   int idx=y*size+x;seed=idx*95131+887;
   V col;int alpha=0;
   for(int a=0;a<4;a++){
    V org=mid+dir*9+right*((x+.25+.5*(a%2)-size*.5)*span/size)+up*((size*.5-y-.25-.5*(a/2))*span/size);
    double t=100;
    int id=trace({org,dir*(-1)},t);if(id<0)continue;
    V pt=org-dir*t,n=obj[id].normal(pt);pt=pt+n*.0008;
    double key=0,occ=0;
    for(int j=0;j<samples;j++){
     V l=(light+jitter()*.87).unit(),m=(n+jitter().unit()).unit();
     double limit=4,far=.48*ran()+.035;
     if(n.dot(l)>0&&trace({pt,l},limit,true)<0)key+=n.dot(l);
     if(trace({pt,m},far,true)>=0)occ++;
    }
    double shade=.756+.092*n.y+.346*key/samples-.357*occ/samples;
    double gloss=.14*pow(max(0.,n.dot((dir+light).unit())),19)*key/samples;
    double rim=.147*pow(1-abs(n.dot(dir)),3)*max(0.,n.y+.34);
    col=col+obj[id].col*shade+V{1,.98,1}*(gloss+rim+.022*(1-occ/samples));alpha++;
   }
   if(alpha)for(int j=0;j<3;j++)data[idx*4+j]=clamp(int(255*col[j]/alpha),0,255);
   data[idx*4+3]=round(alpha*63.75);
  }
 };
 vector<thread> threads;for(int n=0;n<8;n++)threads.emplace_back(worker);
 for(auto&t:threads)t.join();
 fwrite(data.data(),1,data.size(),stdout);
}
