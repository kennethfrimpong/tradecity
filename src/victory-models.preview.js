// Preview art direction only. The real board print, seats and winner use the same colours.
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {victoryPieces} from './victory-pieces.js';
import {printTrack} from './ludo-print.js';
import {ludoCell} from './terrace-rules.js';

let renderer,env;
export function diorama(kind,canvas,seats){
  const S=new T.Scene(),cam=new T.PerspectiveCamera(31,1,.05,80);
  if(!renderer){
    renderer=new T.WebGLRenderer({antialias:true,alpha:true});
    renderer.setSize(1100,1100,false);
    renderer.toneMapping=T.NeutralToneMapping;
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFSoftShadowMap;
    const gen=new T.PMREMGenerator(renderer),room=new RoomEnvironment();
    env=gen.fromScene(room,.04);
    room.dispose();gen.dispose();
  }
  renderer.toneMappingExposure=kind==='D'?.86:.62;
  S.environment=env.texture;
  S.environmentIntensity=.64;
  const add=(parent,obj,x=0,y=0,z=0)=>{
    parent.add(obj);obj.position.set(x,y,z);return obj;
  };
  const key=add(S,new T.DirectionalLight(0xffefdc,2.3),-5,8,5);
  key.castShadow=true;
  key.shadow.mapSize.set(1536,1536);
  Object.assign(key.shadow.camera,{left:-5,right:5,bottom:-5,top:5,near:1,far:24});
  key.shadow.normalBias=.008;key.shadow.bias=-.0002;
  add(S,new T.DirectionalLight(kind==='D'?0x89cfff:0xffd581,4),4,4,-5);
  const {stackMotion,mesh,lathe,ring,map,die,token,paint,white,onyx,gold}=victoryPieces(S);
  let move=kind==='A'?stackMotion(cam):()=>{};
  if(kind==='B'){
    cam.position.set(0,7.9,6.1);cam.lookAt(0,0,0);
    const tray=add(S,new T.Group());tray.rotation.y=-.28;
    mesh(tray,new RoundedBoxGeometry(4.11,.23,4.11,4,.06),paint(0x713515,.1,.36),0,-.14,0);
    mesh(tray,new RoundedBoxGeometry(4,.065,4,4,.025),gold,0,-.035,0);
    const mat=paint(0xffffff,0,.7);
    mat.map=map(1500,g=>{
      printTrack(g,0,100,'NG');
      for(let i=0;i<4;i++){
        g.save();g.translate(i===1||i===2?1200:300,i>=2?1200:300);
        g.fillStyle='#0001';g.fillRect(-278,-278,556,556);
        for(let a=0;a<4;a++){
          g.beginPath();g.arc(a%2*229-115,(a>>1)*229-115,90,0,Math.PI*2);
          g.fillStyle='#fffcef';g.fill();
          g.lineWidth=6;g.strokeStyle='#0003';g.stroke();
        }
        g.restore();
      }
    });
    mesh(tray,new T.PlaneGeometry(3.9,3.9),mat,0,.004,0).rotation.x=-Math.PI/2;
    let last;
    seats.forEach(({positions},i)=>positions.forEach((pos,n)=>{
      let [x,z]=ludoCell(i,pos,n);
      if(pos===56){x=6.5+(i===1||i===2?1:0);z=6.5+(i>=2?1:0);}
      const height=positions.slice(0,n).filter(p=>p===pos).length;
      const obj=token(tray,i,n+1,(x-7)*.26,.009+height*.039,(z-7)*.26,.119);
      if(i===0&&n===3)last=obj;
    }));
    const a=die(-1.62,.35,1.25,.53),b=die(1.43,.35,-.92,.51);
    a.rotation.y=.1;b.rotation.set(0,.13,Math.PI*.5);
    move=t=>{
      tray.rotation.y=-.28-.44*Math.exp(-3*t);
      last.position.y=.126+.94*Math.max(0,1-(t/.65)**2);
      last.rotation.y=.31+Math.PI*Math.max(0,1-t/.65);
    };
  }
  if(kind==='D'){
    cam.position.set(0,2.1,8.5);cam.lookAt(0,1.22,0);
    S.environmentIntensity=.34;
    key.intensity=2;
    const tiles=add(S,new T.Group());
    tiles.rotation.y=-.45;
    for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++)
      mesh(tiles,new T.BoxGeometry(.997,.1,.997),(i+j)%2===0?paint(0x43545b,.38):paint(0x10181d,.28),i,-.05,j);
    function king(x,z,material){
      const k=add(S,new T.Group(),x,0,z);
      lathe(k,[[0,0],[.58,0],[.61,.06],[.61,.12],[.585,.16],[.54,.19],[.54,.24],[.5,.31],[.4,.4],[.36,.45],[.38,.5],[.35,.55],[.3,.59],[.25,.79],[.215,1.06],[.209,1.3],[.24,1.46],[.28,1.5],[.33,1.55],[.335,1.59],[.3,1.64],[.43,1.68],[.44,1.75],[.4,1.81],[.26,1.83],[.23,1.93],[.265,2.03],[.41,2.34],[.42,2.425],[.38,2.46],[.23,2.49],[.15,2.58],[0,2.6]],material);
      ring(k,.577,.161,.018);ring(k,.415,2.358,.016);ring(k,.354,.534,.016);
      mesh(k,new RoundedBoxGeometry(.135,.49,.14,3,.025),material,0,2.79,0);
      mesh(k,new RoundedBoxGeometry(.44,.12,.14,3,.025),material,0,2.84,0);
      return k;
    }
    king(.48,-.58,white);
    const fallen=king(-1.42,.98,onyx);
    move=t=>{
      const angle=Math.min(1,(t/.91)**2)*1.655;
      fallen.rotation.z=-angle+.056*Math.sin(32*Math.max(0,t-.91))*Math.exp(-7*Math.max(0,t-.91));
      fallen.position.y=.61*Math.sin(angle);
    };
  }
  const output=canvas.getContext('2d');
  return {
    frame(t){
      move(t);renderer.render(S,cam);
      output.clearRect(0,0,canvas.width,canvas.height);
      output.drawImage(renderer.domElement,0,0,canvas.width,canvas.height);
    },
    dispose(){
      S.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose();o.shadow?.dispose();});
    }
  };
}
