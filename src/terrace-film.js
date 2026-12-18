// The optional shareable highlight uses the same security cast as the live room.
import * as T from 'three';
import {arm} from './character-poses.js';
import {beats} from './escort-motion.js';
import {grasp,resist} from './escort-performance.js';
import {playerAvatar} from './visit-people.js';
import {fitBuild} from './resident-fit.js';
import {dressStreetPerson} from './street-wardrobe.js';
import {createDressedPlayer} from './player-looks.js';
import badge from './assets/terrace-security.svg';

const smooth=T.MathUtils.smoothstep;
const clamp=x=>Math.max(0,Math.min(1,x));
const gold=0xffba45;
import {guards} from './venue-cast.js';
export async function security(scene,i,index=i){
  const g=guards[index];
  const p=await playerAvatar(scene,g.model);
  const base=new Set();
  p.body.traverse(o=>{if(o.isMesh)base.add(o);});
  dressStreetPerson(p,{top:g.top,bottom:'#151a28',hair:g.hair,hairColor:g.hairColor,
    accessories:g.accessory?[g.accessory]:[],mark:{url:badge,height:1.32}});
  // The clothing material, hair and glasses are individual. The body,
  // tailored geometry, shirt logo and metal earring finish are shared.
  const owned=new Set([p.body.getObjectByName('Clothing').material]);
  p.body.traverse(o=>{
    if(!o.isMesh||base.has(o))return;
    owned.add(o.geometry);
    if(g.accessory!=='earrings'||o.parent.isBone)owned.add(o.material);
  });
  const release=p.dispose;
  p.dispose=()=>{for(const resource of owned)resource.dispose();release();};
  fitBuild(p,'security');
  p.reach=arm(p,i?'Left':'Right',undefined,1.18);
  return p;
}

function marquee(win,venue){
  const c=document.createElement('canvas');c.width=1024;c.height=192;
  const g=c.getContext('2d');
  g.fillStyle='#171330';g.fillRect(0,0,1024,192);
  g.strokeStyle=win?'#ffd472':'#ff926e';g.lineWidth=6;g.strokeRect(7,7,1010,178);
  g.textAlign='center';g.fillStyle='#fff0bd';g.shadowBlur=14;g.shadowColor='#ff9131';
  g.font='900 100px sans-serif';g.fillText(win?'CHAMPION':venue,512,131,910);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  return map;
}

export async function terraceFilm({win,look,level,lead:primary=0,partner=1,venue='GAMES TERRACE',compact=false}){
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(36,16/9,.02,34);
  const cast=await Promise.allSettled([createDressedPlayer(scene,look),...[0,1].map(i=>
    win?createDressedPlayer(scene,i?2:4):security(scene,i,i?partner:primary))]);
  const people=cast.filter(p=>p.status==='fulfilled').map(p=>p.value);
  let renderer;
  const materials=new Set(),shapes=new Set();
  function dispose(){
    people.forEach(p=>p.dispose());
    for(const mat of materials){mat.map?.dispose();mat.dispose();}
    for(const geo of shapes)geo.dispose();
    renderer?.dispose();renderer?.forceContextLoss();
  }
  if(people.length!==3){dispose();throw Error('Cast unavailable');}
  try{
    renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});
    renderer.setSize(compact?384:768,compact?216:432,false);
    const [lead,...sides]=people;
    for(const p of people){scene.add(p.group);p.group.rotation.y=0;}
    scene.fog=new T.FogExp2(0x341d49,.068);
    const key=new T.DirectionalLight(0xffedd8,2.35);key.position.set(3,4,-5);
    const rim=new T.DirectionalLight(win?0xffb243:0xff5541,3.7);rim.position.set(-2,2,3);
    scene.add(key,rim,new T.HemisphereLight(0xf1edff,0xffc9b0,1.9));
    const box=new T.BoxGeometry(),pipe=new T.CylinderGeometry(1,1,1,16),orb=new T.SphereGeometry(1,12,8);
    const palette=new Map();
    function prop(shape,color,x,y,z,w,h,d,lit=false){
      const id=String(color)+lit;
      if(!palette.has(id))palette.set(id,lit?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color,roughness:.52,metalness:.28}));
      const mat=palette.get(id);materials.add(mat);shapes.add(shape);
      const mesh=new T.Mesh(shape,mat);mesh.position.set(x,y,z);mesh.scale.set(w,h,d);scene.add(mesh);return mesh;
    }
    prop(box,0x41314c,0,-.062,1,28,.12,34);
    prop(box,win?0x43279b:0x951e3c,0,.002,0,3.28,.008,13);
    const map=marquee(win,venue),sign=new T.MeshBasicMaterial({map});
    const panel=new T.PlaneGeometry(5.15,.96);
    materials.add(sign);shapes.add(panel);
    const entrance=new T.Mesh(panel,sign);entrance.position.set(0,2.82,3.2);entrance.rotation.y=Math.PI;scene.add(entrance);
    for(const side of [-1,1]){
      prop(box,gold,1.57*side,.009,0,.027,.008,13);
      prop(box,0x28203b,side*2.52,1.44,3.23,.18,2.88,.22);
      prop(box,gold,side*2.52,1.17,3.1,.04,2.31,.01,true);
      for(let i=0;i<6;i++){
        const z=i*1.27-2.3,x=side*1.77;
        prop(pipe,gold,x,.42,z,.023,.83,.023);
        prop(pipe,0xb08145,x,.05,z,.135,.08,.135);
        prop(orb,0xffe892,x,.86,z,.068,.068,.068,true);
        if(i===5)continue;
        const line=new T.CatmullRomCurve3([new T.Vector3(x,.8,z),new T.Vector3(x,.57,z+.635),new T.Vector3(x,.8,z+1.27)]);
        prop(new T.TubeGeometry(line,12,.033,7),0xb82644,0,0,0,1,1,1);
      }
    }
    let last=-1,emote=0;
    function frame(t){
      const dt=last<0?.04:Math.min(.085,t-last);last=t;
      const walk=smooth(t,.12,2.5),lift=smooth(t,1.78,2.32);
      const beat=beats(t,-.06,level,primary);
      const flight=clamp(beat.thrown/(.72+.115*level)),arc=4*flight*(1-flight);
      const exit=flight*(1+level*.94);
      if(!win&&beat.landed>0&&!emote){
        sides[0].playEmote?.(primary%2?'wave':'laugh');
        sides[1].playEmote?.(partner%2?'clap':'thumbs');emote++;
      }
      const z=win?0:1.38-2.07*walk;
      const walkSpeed=win?0:1.32*Math.sin(Math.PI*clamp((t-.12)/2.38));
      const dancing=t>.16&&emote===0||t>2.35&&emote===1;
      if(win&&dancing){
        lead.playEmote?.(emote?'wave':'dance');
        sides.forEach(p=>p.playEmote?.('clap'));emote++;
      }
      lead.group.position.set(win?0:-.32*arc,win?0:.23*lift*(1-flight)+arc*(.24+.12*level),z-.08-exit);
      lead.animate(dt,win?0:walkSpeed*(1-lift),.22*Math.sin(t*4),0,win?0:.15+lift*.16);
      if(!win)resist(lead,t,beat,primary);
      sides.forEach((p,i)=>{
        const side=i?1:-1;
        p.group.position.set(side*(win?.91:.99-.29*walk),0,z+(win?.29:0));
        p.group.rotation.y=side*(win?.67:.11);
        p.animate(dt,walkSpeed,side*-.19,0,.05);
        if(!win&&beat.thrown<.72)grasp(p,lead,i,t,beat,false);
      });
      camera.position.set(.33*Math.sin(t*1.45),1.24+.19*walk,win?-4.24+.42*smooth(t,.1,3.8):-2.93-1.45*walk-exit*.94);
      camera.lookAt(0,1.13+(win?.145:arc*(.38+.105*level)),z-exit*.85);
      renderer.render(scene,camera);
      return renderer.domElement;
    }
    return {frame,dispose};
  }catch(error){dispose();throw error;}
}
