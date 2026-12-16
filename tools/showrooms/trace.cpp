// Small deterministic offline visibility baker for Garden Court. Input is local
// triangles, surface charts and curved vertices from bake.mjs, in metres.
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <thread>
#include <vector>
#include <atomic>
#include <string>
using namespace std;
struct V {
  float x,y,z;
  float operator[](int i)const{return i==0?x:i==1?y:z;}
  V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
  V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
  V operator*(float b)const{return {x*b,y*b,z*b};}
  V cross(V b)const{return {y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
  float dot(V b)const{return x*b.x+y*b.y+z*b.z;}
  float len()const{return sqrtf(dot(*this));}
  V unit()const{return *this*(1/max(.00001f,len()));}
};
struct Triangle{V a,b,c;};
struct Face{V a,u,v,center;};
struct Chart{float x,y,w,h;V p,u,v,n;};
struct Vertex{float i; V p,n;};
struct Node{
  V lo={100,100,100},hi={-100,-100,-100};int a,b,left=0,right=0;
  void fit(V p){
    lo={min(lo.x,p.x),min(lo.y,p.y),min(lo.z,p.z)};
    hi={max(hi.x,p.x),max(hi.y,p.y),max(hi.z,p.z)};
  }
};
vector<Face> faces;
vector<Node> nodes;
int build(int a,int b){
  int i=nodes.size(); nodes.emplace_back();
  Node root;root.a=a;root.b=b;
  for(int k=a;k<b;k++){
    auto f=faces[k];root.fit(f.a);root.fit(f.a+f.u);root.fit(f.a+f.v);
  }
  if(b-a>6){
    V size=root.hi-root.lo;
    int axis=size.x>size.z?0:2;
    if(size.y>size[axis])axis=1;
    int mid=(a+b)/2;
    nth_element(faces.begin()+a,faces.begin()+mid,faces.begin()+b,[axis](const Face &f,const Face &g){return f.center[axis]<g.center[axis];});
    root.left=build(a,mid);root.right=build(mid,b);
  }
  nodes[i]=root;return i;
}
struct Ray{
  V p,d,inv;float maxT;
  bool hit(int i)const{
    auto &b=nodes[i];float a=0,t=maxT;
    for(int k=0;k<3;k++){
      float l=(b.lo[k]-p[k])*inv[k],r=(b.hi[k]-p[k])*inv[k];
      a=max(a,min(l,r));t=min(t,max(l,r));
    }
    if(t<a)return false;
    if(b.left)return hit(b.left)||hit(b.right);
    for(int j=b.a;j<b.b;j++){
      auto &f=faces[j];V q=d.cross(f.v),w=p-f.a;
      float det=f.u.dot(q);if(fabsf(det)<1e-9f)continue;
      float u=w.dot(q)/det;if(u<0||u>1)continue;
      V h=w.cross(f.u);float v=d.dot(h)/det;
      if(v<0||v+u>1)continue;
      float s=f.v.dot(h)/det;
      if(s>.0007f&&s<maxT)return true;
    }
    return false;
  }
};
bool clearPath(V p,V d,float range){
  Ray r{p,d,{1/(d.x+1e-9f),1/(d.y+1e-9f),1/(d.z+1e-9f)},range};
  return !r.hit(0);
}
struct Lamp{V p,dir;float flux,spread,radius;};
vector<Lamp> lamps;
void place(V p,V look,float flux,float spread,float radius){
  lamps.push_back({p,(look-p).unit(),flux,spread,radius});
}
void lightRig(string store){
  bool jewelry=store=="jewellery",shoe=store=="shoes",house=store=="furniture";
  place({0,3.22,5.32},{0,1.6,7.4},6.2f,4,.21);
  place({0,3.32,3.4},{0,.45,5.36},7.2f,4,.52);
  for(float s:{-1.f,1.f}){
    for(float v:{3.43f,5.13f,6.93f}){
      place({s*v,3.29,5.26},{s*v,1.04,6.85},shoe?13:8,6,.18);
      place({s*v,3.38,1.99},{s*v,.75,1.35},5.1f,4,.27);
    }
    place({s*5.24f,3.22,3.76},{s*5.24f,.32,4.15},8,3,.44);
    for(float d:{1.48f,4.4f,6.76f})place({s*7.94f,3.44,d},{s*8.32f,.84,d},2.62f,5,.24);
    place({s*1.07f,3.31,5.32},{s*.91f,.64,4.88},3.52f,5,.19);
    place({s*2.12f,2.26f,-.38f},{s*2.12f,.12,3.91},10,1,.94);
    if(house){
      place({s*7.24f,1.54f,5.58f},{s*6.31f,.11,5.6},2.18f,1,.22);
      place({s*5.226f,2.52,4.18},{s*5.22f,.4,4.2},3.24f,3,.21);
    }
    if(jewelry)for(int j=0;j<3;j++){
      float x=(3.65f+1.821f*j)*s;
      place({x,2.31f+(j%2)*.472f,6.48f},{x,1.34f,6.76f},1.41f,3,.12);
    }
  }
}
thread_local unsigned rng;
float rnd(){rng^=rng<<13;rng^=rng>>17;rng^=rng<<5;return (rng&65535)/65536.f;}
unsigned char shade(V p,V n,int key,bool detailed){
  rng=unsigned(key+1)*2654435761u;
  n=n.unit();p=p+n*.003f;
  V u=(fabs(n.y)<.89f?V{0,1,0}:V{1,0,0}).cross(n).unit(),v=n.cross(u);
  float visibility=0,irr=0;
  const int count=detailed?16:7;
  float phase=rnd()*6.283185f;
  for(int i=0;i<count;i++){
    float a=phase+2.399963f*i,rr=(i+.5f)/count;
    V w=n*sqrtf(1-rr)+(u*cosf(a)+v*sinf(a))*sqrtf(rr);
    if(clearPath(p,w,.08f+rnd()*.86f))visibility++;
  }
  float ao=visibility/count;
  for(const auto &l:lamps){
    V d=l.p-p;float r=d.len();d=d*(1/max(.0001f,r));
    float dot=max(0.f,d.dot(n)),cone=max(0.f,-d.dot(l.dir));
    float E=l.flux*dot*powf(cone,l.spread)/(.148f+r*r);
    if(E<.024f)continue;
    const int samples=detailed?(E>.22f?6:2):2;
    int lit=0;
    for(int i=0;i<samples;i++){
      V shift={rnd()-.5f,(rnd()-.5f)*.5f,rnd()-.5f};
      V to=l.p+shift*(l.radius*2)-p;
      if(clearPath(p,to.unit(),to.len()-.02f))lit++;
    }
    irr+=E*lit/samples;
  }
  float daylight=max(0.f,1.f-p.z*.14f);
  float bounce=.39f+.48f*daylight*daylight+.095f*n.y;
  float energy=.042f+bounce*ao*ao+irr*(.28f+.72f*ao);
  return (unsigned char)clamp(255*sqrtf(energy/4.8f),0.f,255.f);
}
template<class T>vector<T> readArray(int n){
  vector<T> result(n);if(fread(result.data(),sizeof(T),n,stdin)!=size_t(n))exit(2);return result;
}
int main(int argc,char**argv){
  if(argc!=2)return 1;
  auto sizes=readArray<float>(4);int side=sizes[0];
  for(auto t:readArray<Triangle>(sizes[1])){
    faces.push_back({t.a,t.b-t.a,t.c-t.a,(t.a+t.b+t.c)*(1/3.f)});
  }
  auto charts=readArray<Chart>(sizes[2]);auto vertices=readArray<Vertex>(sizes[3]);
  build(0,faces.size());lightRig(argv[1]);
  vector<unsigned char> pixels(side*side,128);
  struct Row{int k,j;};vector<Row> jobs;
  for(int i=0;i<int(charts.size());i++)for(int j=0;j<charts[i].h;j++)jobs.push_back({i,j});
  atomic<int> next{0},index{0};
  auto trace=[&](){
    for(int q;(q=next.fetch_add(1))<(int)jobs.size();){
      auto job=jobs[q];auto c=charts[job.k];
      int y=c.y+job.j,x=c.x;
      for(int i=0;i<c.w;i++){
        V p=c.p+c.u*((i+.5f)/c.w)+c.v*((job.j+.5f)/c.h);
        pixels[y*side+x+i]=shade(p,c.n,y*side+x+i,true);
      }
    }
    for(int k;(k=index.fetch_add(64))<(int)vertices.size();){
      for(int i=k;i<min(k+64,(int)vertices.size());i++){
        auto a=vertices[i];pixels[int(a.i)]=shade(a.p,a.n,i,false);
      }
    }
  };
  vector<thread> workers;
  for(int i=0;i<6;i++)workers.emplace_back(trace);
  for(auto &t:workers)t.join();
  auto filtered=pixels;
  for(auto c:charts)for(int j=-2;j<c.h+2;j++)for(int i=-2;i<c.w+2;i++){
    int x=clamp(i,0,int(c.w)-1),y=clamp(j,0,int(c.h)-1);
    int offset=c.y*side+c.x,base=pixels[offset+x+y*side],sum=4*base,count=4;
    for(int s=max(0,y-1);s<=min(y+1,int(c.h)-1);s++)for(int t=max(0,x-1);t<=min(x+1,int(c.w)-1);t++){
      int a=pixels[offset+s*side+t];if(abs(a-base)<54){sum+=a;count++;}
    }
    filtered[offset+j*side+i]=sum/count;
  }
  fwrite(filtered.data(),1,filtered.size(),stdout);
}
