import * as T from 'three';
import {seaTexture} from './sea-detail.js';
import {craft} from './marina-craft.js';

// All of this shoreline belongs to the walkable city, including the pier.
export function eastBeach(b,m,scene){
  const sand=new T.MeshStandardMaterial({color:0xf4d199,roughness:.94});
  const c=document.createElement('canvas');c.width=c.height=256;
  const ctx=c.getContext('2d');ctx.fillStyle='#fffaec';ctx.fillRect(0,0,256,256);
  let seed=316;
  const roll=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<17000;i++){
    ctx.fillStyle=i%2?'#98704e44':'#edc58d77';
    ctx.fillRect(roll()*256,roll()*256,roll()*2.1,1.2);
  }
  const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.repeat.set(7,34);sand.map=texture;
  b.floor(217.65,345,26.7,138,.048,sand,.17);
  b.floor(212.8,311,22.6,3.42,.088,m.oak,.09);
  b.floor(230,311,16,3.5,.14,m.oak,.095);
  for(let i=0;i<85;i++){
    const x=202.25+i*.42;
    b.box(x,x>222?.144:.092,311,.013,.006,3.42,m.skirting,{shadow:false});
  }
  for(const side of [-1,1]){
    for(let i=0;i<6;i++){
      const x=222.5+i*3;
      b.cylinder(x,.25,311+side*1.68,.11,.125,1.63,m.oak,{},12);
      for(let k=0;k<3;k++)b.cylinder(x,.84+k*.048,311+side*1.68,.117,.117,.04,m.paint,{},12);
      if(i%2===0||i===5){
        const z=311+side*1.68;
        b.cylinder(x,1.14,z,.082,.082,.135,m.lamp,{shadow:false});
        b.cylinder(x,1.229,z,.055,.115,.06,m.iron,{shadow:false});
        const light=new T.PointLight(0xffdda0,0,6.4,1.7);
        light.position.set(x,1.19,z-side*.18);light.userData.pier=true;scene.add(light);
      }
      if(i<4)for(let j=0;j<6;j++){
        const at=t=>[x+t*.5,.85-.25*Math.sin(Math.PI*t/6),311+side*1.68];
        b.line(at(j),at(j+1),.023,m.paint);
      }
    }
    b.block(233.94,311+1.76*side,8.1,.2,-.3,1.08);

  }
  b.block(230,292.65,.18,33.3,-1,2);
  b.block(230,363.35,.18,101.3,-1,2);
  b.block(237.99,311,.18,3.65,-1,2);
  const paint=color=>new T.MeshStandardMaterial({color,roughness:.47});
  const white=paint(0xfff3d8),orange=paint(0xe55c37),blue=paint(0x028d98),dark=paint(0x132942);
  for(const [j,z] of [283,294,301,321,329,342,353,368,380,393,404].entries()){
    const x=215+Math.cos(j*1.8)*2.8;
    b.cylinder(x,1.52,z,.052,.058,3,m.oak,{},12);
    b.block(x,z,.16,.16,0,2.6);
    const canvas=j%2?blue:orange;
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      b.mesh(new T.CylinderGeometry(.068,2.25,.78,3,1,true,a,Math.PI/6),i%2?canvas:white,x,2.72,z);
      b.mesh(new T.CylinderGeometry(2.25,2.25,.15,3,1,true,a,Math.PI/6),i%2?canvas:white,x,2.25,z);
    }
    for(const s of [-1,1]){
      const u=z+s*1.04;
      b.box(x+.5,.34,u,1.76,.13,.76,white);
      b.box(x-.59,.61,u,.85,.1,.76,white,{rotation:[0,0,-.69]});
      for(const dz of [-.23,.23])b.box(x+.52,.413,u+dz,1.7,.019,.06,canvas);
      for(const dx of [-.28,1.24])b.box(x+dx,.18,u,.071,.32,.6,m.oak);
      b.block(x+.23,u,2.29,.76,0,.89);
      b.seat(x+.04,-.016,u,Math.PI/2,'Beach lounger');
    }
  }
  const group=new T.Group();group.userData.eastVenue=true;scene.add(group);
  const clock={value:0};
  const water=new T.PlaneGeometry(1,1,100,114);water.rotateX(-Math.PI/2);
  const p=water.attributes.position;
  for(let i=0;i<p.count;i++){
    const u=p.getX(i)+.5,v=p.getZ(i)*2;
    p.setXYZ(i,222+u*35+360*u**4,0,345+110*v+260*v**5);
  }
  const wave=new T.ShaderMaterial({
    uniforms:{night:{value:0},t:clock,grain:{value:seaTexture()}},transparent:true,depthWrite:false,
    vertexShader:`uniform float t; varying vec3 pt;
      void main(){
        pt=position;
        float h=(.068*sin(pt.x*1.4+t*1.68+sin(pt.z*.71))+.11*sin(pt.x*.66+t*1.08+pt.z*.21)+.047*sin(pt.x*2.4+pt.z*1.9-t*2.06));
        pt.y=.068-smoothstep(228.,236.,pt.x)*.37+h*mix(.05,1.,smoothstep(228.,242.,pt.x));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(pt,1.);
      }`,
    fragmentShader:`uniform float t,night;uniform sampler2D grain;varying vec3 pt;
      void main(){
        vec2 uv=pt.xz;
        vec3 q=texture2D(grain,uv*.083+vec2(t*.028,t*.009)).rgb;
        vec3 r=texture2D(grain,uv*.24+vec2(t*.044,-t*.02)+q.rg*.11).rgb;
        float d=pt.x-226.8-.66*sin(uv.y*.39)-.35*sin(uv.y*1.1)+1.24*sin(t*1.36+uv.y*.24)+q.b*.72;
        vec3 V=normalize(cameraPosition-pt);
        vec3 N=normalize(vec3((q.r+r.r-1.)*.48,1.,(q.g+r.g-1.)*.51));
        vec3 col=mix(vec3(.033,.53,.43),vec3(.006,.135,.205),smoothstep(1.,28.,d+r.b*3.));
        col+=vec3(.56,.78,.94)*.55*pow(1.-max(0.,dot(V,N)),4.);
        col+=vec3(1.,.88,.64)*pow(max(0.,dot(reflect(-V,N),normalize(vec3(.79,.31,-.12)))),100.);
        float foam=(1.-smoothstep(.1,1.82,d))*smoothstep(.48,.96,r.b+q.g*.39);
        foam+=smoothstep(.87,1.,sin(d*1.95+t*.9+q.b*2.))*exp(-abs(d)*.125)*r.b;
        col=mix(col,vec3(.94,.98,.96),min(1.,foam));
        col=mix(col,vec3(.58,.75,.85),smoothstep(65.,228.,length(pt-cameraPosition)));
        float moon=pow(max(0.,dot(reflect(-V,N),normalize(vec3(.91,.31,-.19)))),75.);
        vec3 dark=col*vec3(.054,.105,.17)+vec3(.006,.009,.021)+vec3(.29,.42,.57)*moon;
        col=mix(col,dark,night);
        gl_FragColor=vec4(col,smoothstep(-.13,.18,d)*mix(.32,1.,smoothstep(0.,2.25,d)+foam*.32));
        #include <colorspace_fragment>
      }`
  });
  const sea=new T.Mesh(water,wave);sea.renderOrder=1;group.add(sea);
  const boats=[blue,orange].map((color,i)=>{
    const {vessel,rider}=craft(group,color,white,dark,orange);
    rider.visible=false;vessel.position.set(234.7,0,i?313.94:308.06);
    vessel.rotation.y=Math.PI/2;return vessel;
  });
  return camera=>{
    const v=camera.position;
    group.visible=v.x>110&&v.z>220;
    if(!group.visible)return;
    wave.uniforms.night.value=scene.userData.night??0;
    const t=clock.value=performance.now()*.001;
    boats.forEach((boat,i)=>{
      boat.visible=v.x>186&&Math.abs(v.z-311)<64;
      boat.position.y=-.214+.069*Math.sin(t*1.77+i*2);
      boat.rotation.set(.029*Math.cos(t*1.4+i),Math.PI/2,.047*Math.sin(t+i),'YXZ');
    });
  };
}
