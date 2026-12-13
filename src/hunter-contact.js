import * as THREE from 'three';

// An effect plays between two world positions sampled at the start of the
// tell. Leave the endpoint fixed so a successful dodge is visible.
export function contactEffect(scene){
  let current;
  function clear(){
    if(!current)return;
    scene.remove(current.group);
    current.group.traverse(o=>o.geometry?.dispose());
    current.material.dispose();
    current=null;
  }
  function start({kind,from,to,duration}){
    clear();
    const group=new THREE.Group(),web=kind==='spider',crab=kind==='crab';
    const material=new THREE.MeshStandardMaterial({
      color:web?0xe4faff:crab?0xff894e:0xcd659f,emissive:web?0x7292b5:0x621d2b,roughness:.38,
      transparent:true,side:THREE.DoubleSide,depthWrite:false
    });
    group.position.set(from[0],from[1]+(web?.97:1.19),from[2]);
    const end=new THREE.Vector3(to[0],to[1]+.82,to[2]);
    group.lookAt(end);
    const length=group.position.distanceTo(end),count=web?8:crab?2:4;
    function thread(points,radius,loop=false){
      const spline=new THREE.CatmullRomCurve3(points,loop);
      group.add(new THREE.Mesh(new THREE.TubeGeometry(spline,24,radius,web?4:8,loop),material));
    }
    const point=(a,t)=>{
      const phase=Math.sin(t*Math.PI);
      const r=web?.04+.61*t:crab?.25+.73*phase:.32+.38*phase;
      const angle=a+(web||crab?0:1.4*Math.sin(4.8*t));
      return new THREE.Vector3(r*Math.cos(angle),r*Math.sin(angle)+phase*(web?.12:.18),length*t);
    };
    for(let i=0;i<count;i++){
      const a=2*Math.PI*i/count;
      thread(Array.from({length:12},(_,j)=>point(a,j/11)),web?.014:.079);
    }
    if(web)for(const t of [.4,.65,.82,1]){
      thread(Array.from({length:8},(_,i)=>point(i*Math.PI/4,t)),.009,true);
    }
    scene.add(group);
    current={group,material,started:performance.now(),duration};
    update();
  }
  function update(){
    if(!current)return;
    const {group,material,started,duration}=current;
    const t=(performance.now()-started)/duration;
    if(t>=1.32){clear();return;}
    const k=Math.min(1,t/.97),width=.48+.52*Math.sin(k*2.52);
    group.scale.set(width,width,Math.max(.01,1-(1-k)**2));
    material.opacity=Math.min(1,(1.32-t)*3.125);
  }
  return {start,update,clear};
}
