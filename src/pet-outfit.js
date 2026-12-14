import * as T from 'three';
import {pawColor} from './pet-sculpt.js';

// Street avatars use the same contacts, bike grips, game poses and emotes as
// the other players. Clothes are cut in the driver's bind space, in metres.
export const suits={
  Bella:[0xe68893,0xffeacc,0x6d3659,0xfac853],
  Max:[0x174c99,0xffe5bb,0x1c2844,0xe87438],
  Milo:[0x1a514f,0x1a514f,0x1b283e,0xffe3b6],
  Luna:[0x684783,0x684783,0x352749,0xffe3b6],
  Charlie:[0x872f3f,0xf3e0c4,0x373342,0x2e9775],
  Daisy:[0xce4a25,0xce4a25,0x284967,0xffe3b6],
  Coco:[0x9d80ba,0xead9eb,0x483963,0x7bd1d5],
  Rocky:[0x283b64,0xc45832,0x263351,0xf9be67]
};
const v=(...a)=>new T.Vector3(...a),tau=Math.PI*2;
export function uniform(actor,name){
  const body=actor.body,source=body.getObjectByName('Body');
  const {skeleton,bindMatrix}=source;
  const [coat,sleeve,pants,trim]=suits[name],stripe=0xffefd8;
  const slots=new Map(skeleton.bones.map((bone,i)=>[bone.name,i]));
  const inverse=bindMatrix.clone().invert();
  const at=id=>v().setFromMatrixPosition(inverse.clone().multiply(skeleton.boneInverses[slots.get(id)].clone().invert()));
  const positions=[],indices=[],normals=[],colors=[],weights=[],joints=[];
  // Blend rings across the knees and elbows instead of hinged cylinders.
  function vertex(point,normal,color,a,b=a,k=0){
    positions.push(...point);normals.push(...normal);
    const c=new T.Color(color).multiplyScalar(.78);colors.push(c.r,c.g,c.b);
    weights.push(1-k,k,0,0);joints.push(slots.get(a),slots.get(b),0,0);
  }
  function strip(rows,axes,n=22){
    let previous;
    for(const [origin,w,d,color,bone,second,mix] of rows){
      const center=typeof origin==='number'?v(0,origin,.01):origin;
      if(jersey&&typeof origin==='number'&&origin>1.445)center.y-=.046*T.MathUtils.smoothstep(origin,1.445,1.55);
      const base=positions.length/3;
      for(let i=0;i<n;i++){
        const a=tau*i/n,cs=Math.cos(a),sn=Math.sin(a);
        const norm=axes[0].clone().multiplyScalar(sn).addScaledVector(axes[1],cs).normalize();
        const p=center.clone().addScaledVector(axes[0],sn*w).addScaledVector(axes[1],cs*d);
        vertex(p,norm,typeof color==='function'?color(sn,cs):color,bone,second,mix);
        if(previous!==undefined){
          const j=(i+1)%n;
          indices.push(previous+i,previous+j,base+i,previous+j,base+j,base+i);
        }
      }
      previous=base;
    }
  }
  function ball(bone,pos,color,sizes){
    const g=new T.SphereGeometry(1,sizes[0]<.05?8:14,sizes[0]<.05?6:9),base=positions.length/3;
    g.scale(...sizes);g.translate(...pos);
    for(let i=0;i<g.attributes.position.count;i++)vertex(v().fromBufferAttribute(g.attributes.position,i),v().fromBufferAttribute(g.attributes.normal,i),color,bone);
    for(const idx of g.index.array)indices.push(base+idx);
    g.dispose();
  }
  const hip='Hips',chest='Spine1',mid='Spine',xz=[v(1,0,0),v(0,0,1)];
  const jersey=['Milo','Luna','Daisy'].includes(name);
  const hoodie=['Coco','Rocky'].includes(name);
  const flared=['Bella'].includes(name);
  const varsity=!jersey&&!hoodie&&!flared;
  strip([
    [.84,.09,.071,pants,hip],[.886,.181,.133,pants,hip],[.949,.196,.137,pants,hip],
    [.956,.2,.144,coat,hip],[.978,.204,.15,trim,hip],[.988,.204,.149,coat,hip],
    [1.009,.201,.15,coat,hip,mid,.3],[1.026,.211,.153,coat,hip,mid,.42],
    [1.101,.206,.156,coat,hip,mid,.76],[1.17,.203,.155,coat,mid],
    [1.24,.211,.158,coat,mid,chest,.5],[1.311,.226,.168,coat,chest],
    [1.395,.236,.152,coat,chest],
    [1.441,.222,.141,coat,chest],[1.477,.155,.126,coat,chest],
    [1.483,.14,.127,sleeve,chest],[1.506,.156,.138,sleeve,chest],
    [1.519,.146,.133,sleeve,chest],[1.531,.128,.119,coat,chest],[1.552,.096,.09,coat,chest]
  ],xz,44);
  // Varsity shield, metal zip pull and ribbed cuffs.
  ball(chest,[.103,1.37,.154],trim,[.036,.038,.011]);
  ball(chest,[.103,1.37,.161],coat,[.029,.031,.009]);
  ball(chest,[.103,1.366,.168],stripe,[.012,.010,.004]);
  for(const i of [-1,0,1])ball(chest,[.103+i*.011,1.38-.004*Math.abs(i),.168],stripe,[.004,.006,.004]);
  const seam=(bone,points,color,width)=>{
    const curve=new T.CatmullRomCurve3(points.map(p=>v(...p)));
    const geo=new T.TubeGeometry(curve,9,width,5),base=positions.length/3;
    for(let i=0;i<geo.attributes.position.count;i++)vertex(v().fromBufferAttribute(geo.attributes.position,i),v().fromBufferAttribute(geo.attributes.normal,i),color,bone);
    for(const idx of geo.index.array)indices.push(base+idx);
    geo.dispose();
  };
  if(hoodie){
    ball(chest,[0,1.406,-.117],sleeve,[.198,.157,.128]);
    ball(chest,[0,1.454,-.016],sleeve,[.215,.079,.19]);
    for(const s of [-1,1]){
      seam(chest,[[.058*s,1.47,.163],[.046*s,1.426,.171],[.054*s,1.363-.032*s,.178]],stripe,.004);
      ball(chest,[.054*s,1.354-.032*s,.178],trim,[.005,.013,.005]);
      seam(mid,[[.073*s,1.199,.16],[.098*s,1.143,.155],[.125*s,1.101,.137]],sleeve,.006);
    }
    seam(mid,[[-.073,1.199,.159],[0,1.195,.176],[.073,1.199,.159]],sleeve,.004);
  }else if(flared){
    // Keep the peplum above the moving thighs, including the top of a stride.
    strip([[.905,.241,.19,trim,hip],[.922,.239,.187,trim,hip],[.925,.238,.186,coat,hip],
      [.95,.229,.173,coat,hip],[.998,.219,.161,coat,hip],[1.027,.218,.161,coat,hip,mid,.4],
      [1.031,.218,.161,trim,hip,mid,.42],[1.057,.219,.164,trim,hip,mid,.55],[1.066,.217,.163,coat,hip,mid,.67]],xz,36);
    seam(chest,[[-.134,1.448,.099],[-.076,1.366,.171],[0,1.324,.184],[.076,1.366,.171],[.134,1.448,.099]],trim,.003);
    ball(chest,[0,1.315,.186],trim,[.018,.022,.009]);
    ball(chest,[0,1.315,.193],sleeve,[.012,.016,.006]);
  }else if(varsity){
    for(const y of [1.075,1.15,1.225,1.30,1.375,1.45])
      ball(y<1.24?mid:chest,[0,y,y<1.24?.17:y>1.4?.157:.181],stripe,[.009,.009,.006]);
    for(const s of [-1,1])seam(mid,[[s*.125,1.18,.14],[s*.138,1.137,.13],[s*.152,1.088,.113]],trim,.007);
  }
  for(const side of ['Left','Right']){
    for(const arm of [true,false]){
      const upper=side+(arm?'Arm':'UpLeg'),lower=side+(arm?'ForeArm':'Leg'),last=side+(arm?'Hand':'Foot');
      const start=at(upper),joint=at(lower),end=at(last);
      const dir=end.clone().sub(start).normalize();
      const x=v().crossVectors(dir,v(0,0,1)).normalize(),z=v().crossVectors(x,dir).normalize();
      const along=t=>t<=1?start.clone().lerp(joint,t):joint.clone().lerp(end,t-1);
      const rows=arm?[
        [-.21,.04,coat],[-.13,.077,sleeve],[.06,.090,sleeve],[.22,.086,sleeve],
        [.25,.086,sleeve],[.26,.086,trim],[.32,.085,trim],[.33,.085,sleeve],
        [.36,.084,sleeve],[.65,.076,sleeve],[.66,.076,sleeve],[.69,.075,sleeve],
        [.88,.074,sleeve],[1,.074,sleeve],[1.14,.074,sleeve],[1.36,.072,sleeve],
        [1.72,.064,sleeve],[1.82,.059,coat],[1.87,.06,trim],[1.9,.06,coat],[2,.055,coat],[2.025,.035,coat]
      ]:[
        [-.03,.074,pants],[.14,.108,pants],[.41,.101,pants],[.76,.086,pants],[.92,.086,pants],
        [1,.087,pants],[1.09,.083,pants],[1.2,.078,pants],[1.48,.082,pants],[1.7,.072,pants],
        [1.79,.058,pants],[1.81,.057,sleeve],[1.84,.058,trim],[1.87,.058,pants],[2,.049,pants]
      ];
      strip(rows.map(([t,r,color])=>{
        if(arm){
          r*=jersey?.815:.88;
          if(flared&&t>.32)color=coat;
          if(hoodie&&t<1.78)color=coat;
          if(varsity&&t>.34&&t<.66)color=coat;
        }else if(flared)r*=.82;
        else if(jersey)r*=.91;
        return [along(t),r,r*(arm?.94:1.10),color,upper,lower,T.MathUtils.smoothstep(t,.75,1.25)];
      }),[x,z],14);
      if(arm){
        const paw=name==='Luna'?0x29262d:pawColor(name),center=end.clone().lerp(at(side+'HandFinger1'),.49);
        ball(last,center,paw,jersey?[.05,.059,.066]:[.056,.067,.072]);
        for(let j=-1;j<=1;j++){
          const toe=jersey?center.clone().lerp(end,-.69).add(v(0,j*.03,.028-.01*Math.abs(j))):center.clone().add(v(0,j*.027,.052));
          ball(last,toe,paw,jersey?[.034,.023,.036]:[.04,.025,.036]);
        }
        ball(last,center.clone().add(v(side==='Left'?-.043:.043,.02,.024)),paw,[.024,.03,.035]);
      }else{
        const foot=end.clone();foot.z+=.036;
        ball(last,foot,pants,[.075,.079,.139]);
        const sole=foot.clone();sole.y=.034;sole.z+=.023;
        ball(last,sole,stripe,[.082,.033,.154]);
        ball(last,sole.clone().add(v(0,.03,.04)),coat,[.076,.044,.113]);
        for(let j=0;j<3;j++)ball(last,foot.clone().add(v(0,.044-.01*j,.052+j*.023)),stripe,[.045,.006,.009]);
      }
    }
  }
  const geo=new T.BufferGeometry();
  for(const [key,data] of Object.entries({position:positions,color:colors,normal:normals}))geo.setAttribute(key,new T.Float32BufferAttribute(data,3));
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));
  geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));geo.setIndex(indices);
  if(joints.some(i=>i==null))throw new Error('Missing a pet wardrobe joint');
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.81,side:T.DoubleSide});
  // A filtered knit follows the undeformed garment through every pose.
  material.customProgramCacheKey=()=> jersey?'tc-stripe-1':'tc-knit-1';
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vKnit;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vKnit=position;');
    shader.fragmentShader='varying vec3 vKnit;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      ${jersey?`float stripeY=mod(vKnit.y-1.061,.145);
      if(vKnit.y>1.05 && vKnit.y<1.415 && abs(vKnit.x)<.235 && length(vKnit-vec3(.103,1.37,.16))>.04)
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.83,.66,.42),1.-smoothstep(.013,.017,abs(stripeY-.02)));`:''}
      float fold = sin(vKnit.y*58.+sin(vKnit.x*22.)+vKnit.z*8.);
      float rib = (1.-smoothstep(.9,3.,fwidth(vKnit.x)*510.))*sin(vKnit.x*510.+cos(vKnit.y*167.));
      diffuseColor.rgb *= 0.98 + .065*rib + .044*fold;
    `);
  };
  const suit=new T.SkinnedMesh(geo,material);suit.bind(skeleton,bindMatrix);
  suit.castShadow=suit.receiveShadow=true;suit.boundingSphere=new T.Sphere(v(0,.97,0),1.55);
  source.parent.add(suit);
  return suit;
}
