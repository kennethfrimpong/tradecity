import * as T from 'three';
import {haven,havenLocal,havenPoint,mallStoreAt} from './mall-layout.js';
import {buildHaven} from './nkuto-interior.js';
import {havenGuide} from './nkuto-guide.js';
import {actor} from './visit-people.js';
import {dressStreetPerson} from './street-wardrobe.js';
import {uiIcon} from './ui-icons.js';
import {h} from './business/kit.js';
import './nkuto-flagship.css';

// Use the city's camera, clock, collision, player, and networked visitors. Only
// an item close-up or a bag opens a dialog. The aisle stays in the city.
export async function flagshipStore(scene,retail,browse,chime,direct){
  const art=await buildHaven(direct);
  const root=new T.Group();
  root.userData.staticShop=true;
  root.name='Nkuto Haven • East Gallery';
  root.position.set(haven.x,.033,haven.z);root.rotation.y=-Math.PI/2;
  root.add(art.room,art.cart);scene.add(root);
  art.room.scale.set(haven.scaleX,.8,haven.scaleZ);
  const guide=havenGuide({...art,scene:root},haven.scaleX,haven.scaleZ);
  retail.attachHaven(art);
  const shelfPoints=art.targets.map(t=>{
    const v=t.area.getCenter(new T.Vector3());
    return {bay:t.bay,point:havenPoint(v.x,v.z),island:!!t.table};
  });

  // Customers browse opposite sides from the outset, each with a different
  // route and dwell time. The regular mall visitors can also visit the till.
  const shoppers=[],pending=[art.ready,guide.ready];
  for(const [i,side] of [-1,1].entries()){
    pending.push(actor(root,i?'browser':'reader','Idle',{relaxedStanding:true}).then(a=>{
      dressStreetPerson(a,{top:i?'#24716d':'#cf8242',bottom:i?'#332937':'#4a2725',
        hair:i?'crop':'puff',accessories:[i?'glasses':'earrings']});
      a.group.position.set(side*3.83,0,i?-1.75:2.55);
      a.group.rotation.y=-side*Math.PI/2;
      shoppers.push({a,side,stop:i,wait:3.8+2*i,route:i?[-1.75,2.9,.7,-3.1]:[2.55,-2.22,.8,3.46]});
    }));
  }
  const action=(icon,label,onclick)=>h('button',{type:'button',onclick},uiIcon(icon),h('span',label));
  const cart=action('trolley','Park cart',()=>setCart(!following));
  const bag=action('shoppingBag','Bag',()=>browse(undefined,true));
  const all=action('catalogue','Browse all',()=>browse());
  const hud=h('aside.haven-service',{hidden:true,'aria-label':'Nkuto Haven shopping'},all,cart,bag);
  document.body.append(hud);
  const location=document.querySelector('.visit-location');
  if(location){
    // The room, order, queue and FPS badges reflow with the language and safe area.
    const observer=new ResizeObserver(()=>{
      hud.style.setProperty('--room-end',Math.ceil(location.getBoundingClientRect().bottom+10)+'px');
    });
    observer.observe(location);
  }
  let refreshAt=0;
  let following=false,inside=false,near;
  function setCart(want){
    following=want;
    guide.set(want?'follow':'park');
    cart.lastElementChild.textContent=want?'Park cart':'Call Nhyira';
  }
  function tickShoppers(dt,visitor){
    for(const c of shoppers){
      const {a,route,side}=c,p=a.group.position;
      const step=route[c.stop]-p.z;
      const browsing=Math.abs(step)<.04;
      if(browsing&&(c.wait-=dt)<0){c.stop=(c.stop+1)%route.length;c.wait=3.9+1.17*c.stop;}
      const target=browsing?-side*Math.PI/2:step>0?Math.PI:0;
      const da=target-a.group.rotation.y;
      a.group.rotation.y+=T.MathUtils.clamp(Math.atan2(Math.sin(da),Math.cos(da)),-2.7*dt,2.7*dt);
      const yieldWay=Math.hypot(visitor.x*haven.scaleX-p.x,visitor.z*haven.scaleZ-(p.z+Math.sign(step)*.43))<.79;
      const speed=browsing||yieldWay?0:Math.min(.81,Math.abs(step)*3)*Math.max(0,Math.cos(da));
      p.z+=Math.sign(step)*speed*dt;a.animate(dt,speed,browsing?.15*Math.sin(c.wait):0,0,browsing?.15:0);
    }
  }
  return {
    root,ready:Promise.allSettled(pending),
    get inside(){return inside;},
    near:()=>near,
    pad(keys,previous){
      if(hud.hidden)return false;
      const edge=i=>keys[i]&&!previous[i];
      if(edge(5))setCart(!following);
      else if(edge(3))browse(undefined,true);
      else if(edge(2))browse();
      else return false;
      return true;
    },
    update(dt,p,free){
      const v=havenLocal(p.x,p.z);
      root.visible=p.y<4&&Math.abs(v.x)<16&&v.z>-10&&v.z<24;
      const here=Math.abs(p.y)<.55&&mallStoreAt(p.x,p.z,0);
      const entered=!!here?.flagship&&!here.real;
      if(entered&&!inside){
        chime();
        setCart(true);
      }else if(!entered&&inside)setCart(false);
      if(entered&&performance.now()>refreshAt){
        refreshAt=performance.now()+20000;
        retail.refreshHaven?.();
      }
      inside=entered;
      const hide=!inside||!free;
      if(hud.hidden!==hide)hud.hidden=hide;
      near=null;
      if(!root.visible)return;
      tickShoppers(dt,v);
      guide.tick(Math.min(.06,dt),v,Math.PI/2-p.yaw);
      if(!inside||!free)return;
      const label='Bag · '+retail.bag.count();
      if(bag.dataset.count!==label){bag.dataset.count=label;bag.lastElementChild.textContent=label;}
      let best=Infinity;
      for(const {bay,point:[x,z],island} of shelfPoints){
        const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz);
        const dot=(Math.sin(p.yaw)*dx-Math.cos(p.yaw)*dz)/(d||1);
        if(d>(island?1.35:2.12)||dot<-.16)continue;
        const score=d-.55*dot;
        if(score<best){best=score;near=bay;}
      }
    }
  };
}
