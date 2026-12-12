import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {seaTexture,propWash} from './sea-detail.js';
import {waves,islands} from './regatta-motion.js';

// Fine near the wake, coarse offshore. The grid follows the viewer, the phase
// stays in world space and matches the four simulation probes.
export function seascape(){
  const scene=new T.Scene();
  scene.background=new T.Color(0xa2d9eb);scene.fog=new T.FogExp2(0xb2dfed,.00198);
  const sun=new T.DirectionalLight(0xfff1cb,2.65);sun.position.set(5,6,2);
  scene.add(new T.HemisphereLight(0xe1f6ff,0x749896,1.62),sun);
  const grain=seaTexture(),loc=new T.Vector4(),clock={value:0},light=new T.Vector3(.84,.33,.35).normalize();
  const sky=new T.Mesh(new T.SphereGeometry(1100,40,20),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{sun:{value:light}},
    vertexShader:'varying vec3 ray; void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 ray;uniform vec3 sun;
      float rand(vec2 x){return fract(sin(dot(x,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rand(a),rand(a+vec2(1,0)),f.x),mix(rand(a+vec2(0,1)),rand(a+1.),f.x),f.y);}
      void main(){
        vec3 d=normalize(ray);
        vec3 c=mix(vec3(.56,.81,.94),vec3(.032,.21,.49),pow(clamp(d.y*1.38,0.,1.),.53));
        vec2 q=2.5*d.xz/max(.06,d.y);
        float cloud=.53*noise(q)+.29*noise(q*2.7)+.13*noise(q*5.7)+.05*noise(q*13.);
        c=mix(c,vec3(.99,.95,.89),smoothstep(.54,.77,cloud)*smoothstep(.03,.25,d.y)*.89);
        float v=max(0.,dot(d,sun));c+=vec3(1.,.79,.54)*(.34*pow(v,18.)+1.7*pow(v,840.)+10.*pow(v,6500.));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`}));
  scene.add(sky);
  const geo=new T.PlaneGeometry(2,2,178,178);geo.rotateX(-Math.PI/2);
  const pos=geo.attributes.position,f=x=>16*x+62*x**3+1110*x**9;
  for(let j=0;j<pos.count;j++)pos.setXYZ(j,f(pos.getX(j)),0,f(pos.getZ(j)));
  const ocean=new T.Mesh(geo,new T.ShaderMaterial({
    uniforms:{time:clock,grain:{value:grain},hull:{value:loc},sun:{value:light},swell:{value:waves.map(a=>new T.Vector4(...a))}},
    vertexShader:`uniform float time;uniform vec4 swell[4];varying vec3 P,N;
    void main(){
      P=(modelMatrix*vec4(position,1.)).xyz;vec2 slope=vec2(0.);
      for(int i=0;i<4;i++){
        vec4 w=swell[i];float a=dot(P.xz,w.yz)-w.w*time;
        P.y+=w.x*sin(a);slope+=w.x*w.yz*cos(a);
      }
      N=vec3(-slope.x,1.,-slope.y);
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    }`,
    fragmentShader:`uniform sampler2D grain; uniform vec4 hull; uniform vec3 sun;uniform float time; varying vec3 P,N;
    void main(){
      vec3 v=normalize(cameraPosition-P);float dist=length(cameraPosition-P);
      vec2 q=P.xz;float fade=1.-smoothstep(16.,140.,dist);
      vec3 a=texture2D(grain,q*vec2(.064,.11)+vec2(-.031,.021)*time).rgb;
      vec3 b=texture2D(grain,mat2(.33,-.14,.12,.17)*q+vec2(.046,.078)*time+a.rg*.059).rgb;
      vec3 c=texture2D(grain,q*.71-vec2(time*.14,b.b*.12)).rgb;
      vec2 rip=((a.rg-.5)*1.37+(b.rg-.5)*.95+(c.rg-.5)*.58)*fade;
      vec3 n=normalize(N+vec3(rip.x,0.,rip.y)*.17);
      float rim=pow(1.-clamp(dot(v,n),0.,1.),4.);
      vec3 r=reflect(-v,n);
      float shore=1.-smoothstep(-91.,-45.,q.x);
      float depth=smoothstep(-78.,55.,P.x+12.*a.b);
      vec3 deep=mix(vec3(.002,.49,.375),vec3(.001,.069,.16),depth);
      vec3 water=deep*(1.+.34*P.y)+vec3(.001,.15,.124)*smoothstep(-.36,.37,n.x+.38*a.b-.13);
      vec3 sky=mix(vec3(.68,.82,.89),vec3(.052,.26,.56),smoothstep(.0,.62,r.y));
      water=mix(water,sky,rim*.83);
      float glint=clamp(dot(r,sun),0.,1.);
      water+=vec3(1.,.84,.57)*(.13*pow(glint,22.)+2.3*pow(glint,400.)+6.*pow(glint,1900.));
      vec2 offset=q-hull.xy;
      vec2 local=vec2(dot(offset,hull.zw),dot(offset,vec2(-hull.w,hull.z)));
      float foot=length(local*vec2(.44,1.1));
      water*=1.-.66*(1.-smoothstep(.53,1.39,foot));
      float wash=smoothstep(.31,.94,a.b+b.b*.55)*(1.-smoothstep(.89,1.22,foot));
      float breaker=smoothstep(.79,1.16,P.y*.88+a.b*.65+b.b*.2-.22+shore*.4);
      float white=max(wash*.76,breaker)*smoothstep(.37,.84,c.b*.4+b.b);
      water=mix(water,vec3(.81,.98,1.),white);
      water=mix(water,vec3(.58,.82,.93),smoothstep(160.,780.,dist));
      gl_FragColor=vec4(water,1.);
      #include <colorspace_fragment>
    }`
  }));
  ocean.frustumCulled=false;scene.add(ocean);
  const parts=[],leaves=[];
  function shape(g,color,x,y,z,rx=0,ry=0,rz=0){
    g.rotateX(rx);g.rotateZ(rz);g.rotateY(ry);g.translate(x,y,z);
    const a=new T.BufferAttribute(new Float32Array(3*g.attributes.position.count),3),c=new T.Color(color);
    for(let i=0;i<a.count;i++)a.setXYZ(i,c.r,c.g,c.b);
    g.setAttribute('color',a);parts.push(g);
  }
  function palm(x,y,z,h){
    shape(new T.CylinderGeometry(.15,.36,h,8),0x845335,x,y+h/2,z,0,0,.095);
    // Tapered drooping blades rather than flattened balls. Stagger the crowns.
    for(let i=0;i<13;i++){
      const g=new T.PlaneGeometry(1,1,2,7),p=g.attributes.position;
      for(let j=0;j<p.count;j++){
        const u=p.getY(j)+.5,width=Math.sin(u*Math.PI)**.58;
        const lift=(i%3)*.24+.09;
        p.setXYZ(j,u*h*(.47+.09*Math.cos(i)),h*(lift*u-.41*u*u-.07*Math.abs(p.getX(j))*width),h*.166*p.getX(j)*width);
      }
      g.rotateY(i*2.4+x);g.translate(x-.05*h,y+h,z);g.computeVertexNormals();
      const tint=new T.Color([0x598f2d,0x659e38,0x255d36,0x418339][i%4]);
      const colors=[];
      for(let j=0;j<p.count;j++)colors.push(tint.r,tint.g,tint.b);
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3));leaves.push(g);
    }
  }
  for(const [x,z,r] of islands){
    shape(new T.SphereGeometry(1,40,16).scale(r,r*.16,r),0xffe2a2,x,-.8,z);
    for(let j=0;j<14;j++){
      const u=x+r*.68*Math.cos(j*2.4),v=z+r*.68*Math.sin(j*2.4);
      for(let l=0;l<4;l++){
        const rock=new T.SphereGeometry(1,10,7).scale(5+l,2+j%4,4+l);
        const pos=rock.attributes.position;
        for(let n=0;n<pos.count;n++)pos.setY(n,pos.getY(n)+.61*Math.sin(pos.getX(n)*3+pos.getZ(n)));
        rock.computeVertexNormals();
        shape(rock,[0x446726,0x396642,0x517934,0x264627][l],u+Math.cos(l*2)*5,r*.094,v+Math.sin(l*2)*4);
      }
      if(j%2)palm(u,r*.13,v,9+j%7);
    }
  }
  shape(new T.BoxGeometry(70,5,1900),0xffdb97,-126,-1.27,0);
  for(let i=-23;i<=23;i++){
    const z=i*14.16;
    palm(-95-7*Math.cos(i)**2,1.23,z,7+Math.sin(i)*2);
    shape(new T.CylinderGeometry(.19,2.55,.96,14),i%2?0xf05431:0x068d95,-96,3.98,z+6);
    shape(new T.CylinderGeometry(.07,.08,3,8),0xefdecc,-96,2.5,z+6);
    const h=7+4*Math.cos(i*1.7);
    shape(new T.BoxGeometry(14,h,12),i%2?0xf9e4c1:0xd8e2df,-119,h*.5,z);
    shape(new T.CylinderGeometry(0,11,3.6,4),0x8f4037,-119,h+1.8,z,0,.785);
  }
  for(let j=0;j<4;j++){
    shape(new T.CylinderGeometry(1.6,2.8,5.5,20),j%2?0xe0492d:0xfbf1df,130,8+5.45*j,-185);
  }
  shape(new T.CylinderGeometry(0,3.1,3.6,20),0x392a31,130,29,-185);
  const canopy=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true});
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)canopy.onBeforeCompile=shader=>{
    shader.uniforms.breeze=clock;
    shader.vertexShader='uniform float breeze;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float t=dot(position.xz,vec2(.27,.42))+breeze*1.4;
      transformed.x+=.14*sin(t);
      transformed.y+=.06*cos(t*1.36);
    `);
  };
  scene.add(new T.Mesh(mergeGeometries(leaves),canopy));
  for(const leaf of leaves)leaf.dispose();
  const land=mergeGeometries(parts);
  scene.add(new T.Mesh(land,new T.MeshStandardMaterial({vertexColors:true})));
  for(const g of parts)g.dispose();
  const wash=propWash(scene,grain);
  return {scene,update(s,time){
    const {x,z}=s;
    loc.set(x,z,Math.cos(s.heading),Math.sin(s.heading));wash(s,time);
    sky.position.set(x,0,z);ocean.position.set(x,0,z);clock.value=time;
  },dispose(){grain.dispose();scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});}};
}
