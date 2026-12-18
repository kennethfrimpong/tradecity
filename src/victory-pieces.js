import * as T from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {inks} from './ludo-print.js';

export function victoryPieces(S){
  const add=(parent,obj,x=0,y=0,z=0)=>{
    parent.add(obj);obj.position.set(x,y,z);return obj;
  };
  function mesh(parent,shape,material,x,y,z){
    const obj=new T.Mesh(shape,typeof material==='object'?material:paint(material));
    obj.castShadow=obj.receiveShadow=true;
    return add(parent,obj,x,y,z);
  }
  function lathe(parent,profile,mat){
    return mesh(parent,new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),64),mat);
  }
  function paint(color,metalness=.03,roughness=.23){return new T.MeshStandardMaterial({color,roughness,metalness});}
  const gold=paint(0xffbc45,.85,.245),white=paint(0xfff7e2),onyx=paint(0x101115,.22,.25);
  function ring(parent,r,y,w,mat=gold){
    mesh(parent,new T.TorusGeometry(r,w,8,64),mat,0,y,0).rotation.x=Math.PI/2;
  }
  function map(size,paint){
    const c=document.createElement('canvas');c.width=c.height=size;paint(c.getContext('2d'));
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;return tex;
  }
  function token(parent,seat,n,x,y,z,k){
    const p=add(parent,new T.Group(),x,y,z);
    p.scale.setScalar(k);
    const plastic=paint(inks[seat],.18,.22);
    lathe(p,[[0,0],[.91,0],[.963,.01],[.99,.04],[1,.074],[1,.23],[.983,.268],[.94,.3],[.852,.3],[.80,.26],[0,.26]],plastic);
    ring(p,.891,.299,.022,white);ring(p,.997,.08,.013,gold);
    const face=paint(0xffffff,.08,.33);
    face.map=map(256,g=>{
      g.fillStyle=inks[seat];g.fillRect(0,0,256,256);g.fillStyle=seat===1?'#241a02':'#fffceb';
      g.font='900 152px Unbounded, sans-serif';g.textAlign='center';g.fillText(n,128,181);
    });
    mesh(p,new T.CircleGeometry(.793,64),face,0,.263,0).rotation.x=-Math.PI/2;
    return p;
  }
  function die(x,y,z,s){
    const group=add(S,new T.Group(),x,y,z);
    mesh(group,new RoundedBoxGeometry(1,1,1,4,.127),white);
    const pip=new T.SphereGeometry(.075,12,8);
    for(const [i,n] of [6,2,1,5,3,4].entries()){
      const face=add(group,new T.Group());
      if(i>3)face.rotation.x=i===4?-Math.PI/2:Math.PI/2;
      else face.rotation.y=i*Math.PI/2;
      for(const id of [[],[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]][n]){
        mesh(face,pip,n===1?0xd01a28:onyx,(id%3-1)*.255,(Math.floor(id/3)-1)*.255,.497).scale.z=.15;
      }
    }
    group.scale.setScalar(s);return group;
  }
  function stackMotion(cam,{seat=0,home=[1,2,3,4],pair=true}={}){
    cam.position.set(0,2.72,8.45);cam.lookAt(0,.14,0);
    const stack=add(S,new T.Group(),-.06,-.26,0);
    stack.rotation.set(.47,0,-.36);stack.scale.setScalar(1.46);
    const top=home.length-1;
    for(let i=0;i<top;i++){
      const piece=token(stack,seat,home[i],0,.31*(i-top+1),0,1);
      piece.rotation.y=i*.56;
    }
    const last=top<0?null:token(stack,seat,home[top],0,.48,0,1);
    const front=last?die(-1.42,-.84,1.22,1.05):die(-.35,0,0,1.88);
    const back=pair?die(1.47,1.42,-.67,.79):null;
    front.rotation.set(.05,-.52,.36);
    back?.rotation.set(.6,1.02,-.4);
    return t=>{
      const u=Math.min(1,t/.72),bounce=Math.max(0,1-(t-.72)/.24);
      if(last){
        last.position.y=.312+1.64*(1-u*u)+(t>.72?.1*bounce*Math.abs(Math.sin(bounce*6)):0);
        last.rotation.y=.23+(1-u)*3.2;
      }
      stack.rotation.z=-.36+.14*Math.exp(-2*t);
      front.rotation.y=-.52+1.7*Math.exp(-4*t);
      if(back)back.rotation.z=-.4-.65*Math.exp(-3*t);
    };
  }
  return {stackMotion,mesh,lathe,ring,map,die,token,paint,white,onyx,gold};
}

// Draw the counters in a second pass of the winner's renderer. Keep the
// actor's skeleton, camera and depth buffer independent of the foreground.
export function ludoTrophy(state){
  const props=new T.Scene(),cam=new T.PerspectiveCamera(31,1,.05,40);
  const {stackMotion,gold}=victoryPieces(props);
  gold.metalness=.36;
  const move=stackMotion(cam,state);
  const key=new T.DirectionalLight(0xffefd7,2.1),rim=new T.DirectionalLight(0xffe4a4,3.2);
  key.position.set(-5,8,5);rim.position.set(4,4,-5);
  props.add(key,rim,new T.HemisphereLight(0xfffaf6,0xe0915b,1.28));
  return {
    draw(renderer,t){
      move(t);
      const size=472+63*Math.exp(-4*t);
      cam.setViewOffset(size,size,size/2-233,size/2-711,1000,1000);
      renderer.autoClear=false;
      renderer.clearDepth();
      renderer.toneMapping=T.NeutralToneMapping;
      renderer.toneMappingExposure=.81;
      renderer.render(props,cam);
      renderer.autoClear=true;
      renderer.toneMapping=T.NoToneMapping;
    },
    dispose(){
      const owned=new Set();
      props.traverse(o=>{if(o.isMesh){
        owned.add(o.geometry);owned.add(o.material);
        if(o.material.map)owned.add(o.material.map);
      }});
      for(const resource of owned)resource.dispose();
    }
  };
}
