import { Line2 } from 'three/addons/lines/Line2.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import * as THREE from 'three';
import {ballRadius,golfHeight,golfSurface,golfWorldPoint} from './lakeside-golf-rules.js';

export function ballPoint(hole,x,z,y=golfHeight(hole,x,z)){
  const [wx,wz]=golfWorldPoint(hole,x,z);
  return new THREE.Vector3(wx,y+ballRadius,wz);
}

function line(color,opacity,segments=false){
  const material=new THREE.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false});
  return segments?new THREE.LineSegments(new THREE.BufferGeometry(),material):new THREE.Line(new THREE.BufferGeometry(),material);
}
function ribbon(color,width){
  const mesh=new Line2(new LineGeometry(),new LineMaterial({color,linewidth:width,transparent:true,opacity:.96,depthWrite:false}));
  mesh.frustumCulled=false;
  return mesh;
}
function points(mesh,values){
  if(mesh.isLine2){
    mesh.visible=values.length>1;
    if(mesh.visible){
      mesh.geometry.dispose();
      mesh.geometry=new LineGeometry().setPositions(values.flatMap(p=>p.toArray()));
    }
    return;
  }
  mesh.geometry.dispose();
  mesh.geometry=new THREE.BufferGeometry().setFromPoints(values);
  mesh.visible=values.length>1;
}

export function shotArt(parent){
  const preview=new THREE.Group(),arc=ribbon(0xffea98,4.5),roll=ribbon(0x66ffd0,4),contour=line(0xa7e0d1,.48,true);
  const tracer=line(0xfff4ce,.87);
  const history=new THREE.Float32BufferAttribute(new Float32Array(13*3),3);
  history.setUsage(THREE.DynamicDrawUsage);tracer.geometry.setAttribute('position',history);
  tracer.geometry.setDrawRange(0,0);tracer.frustumCulled=false;
  const ring=(r,color)=>new THREE.Mesh(new THREE.RingGeometry(r-.11,r,56).rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide,transparent:true,opacity:.9,depthWrite:false}));
  const landing=ring(.96,0xffdf83),finish=ring(.57,0x99f5ce);
  preview.add(arc,roll,contour,landing,finish);parent.add(preview,tracer);
  const particles=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.035,0),new THREE.MeshBasicMaterial(),20);
  parent.add(particles);particles.count=0;particles.frustumCulled=false;
  const particle=new THREE.Object3D(),color=new THREE.Color();
  let cloud=null;
  return {
    preview,
    plot(hole,sim,putt){
      const path=sim.frames.map(([x,y,z])=>ballPoint(hole,x,z,y+.035));
      const impact=sim.events.find(e=>['bounce','sand','water','out','cup'].includes(e.kind));
      const cut=putt?0:impact?sim.frames.findIndex(f=>f[3]>=impact.t):path.length-1;
      points(arc,path.slice(0,cut+1));points(roll,path.slice(Math.max(0,cut)));
      landing.visible=!putt;landing.position.copy(path[Math.max(0,cut)]);
      finish.position.copy(path.at(-1));finish.material.color.set(sim.penalty?0xed886d:0x99f5ce);
      const grid=[];
      if(putt){
        const [cx,cz]=hole.cup;
        for(let x=-10;x<10;x++)for(let z=-7;z<7;z++){
          const a=cx+x,b=cz+z;
          if(golfSurface(hole,a,b)!=='green')continue;
          for(const [dx,dz] of [[1,0],[0,1]])if(golfSurface(hole,a+dx,b+dz)==='green'){
            grid.push(ballPoint(hole,a,b),ballPoint(hole,a+dx,b+dz));
          }
        }
      }
      points(contour,grid);
    },
    trail(hole,frames,index,ball){
      let count=0;
      for(let i=Math.max(0,index-11);i<=index;i++){
        const [x,y,z]=frames[i];
        history.setXYZ(count++,hole.origin[0]+x*hole.direction,y+ballRadius,hole.origin[1]+z);
      }
      history.setXYZ(count++,ball.x,ball.y,ball.z);history.needsUpdate=true;
      tracer.geometry.setDrawRange(0,count);tracer.visible=true;
    },
    clearTrail(){tracer.visible=false;},
    burst(kind,position){
      const tint={water:0x93dfe9,sand:0xe7ce94,bounce:0x759254,turf:0x587639};
      if(!tint[kind])return;
      cloud={position:position.clone(),start:performance.now(),height:kind==='water'?2.4:1.55};
      particles.count=kind==='bounce'?5:18;
      color.set(tint[kind]);for(let i=0;i<particles.count;i++)particles.setColorAt(i,color);
      particles.instanceColor.needsUpdate=true;
    },
    tick(now){
      if(!cloud)return;
      const t=(now-cloud.start)/1000;
      if(t>.5){particles.count=0;cloud=null;return;}
      for(let i=0;i<particles.count;i++){
        const speed=.5+(i%5)*.2,theta=i*2.4;
        particle.position.copy(cloud.position);
        particle.position.x+=Math.cos(theta)*speed*t;particle.position.z+=Math.sin(theta)*speed*t;
        particle.position.y+=Math.max(0,cloud.height*(.65+(i%4)*.12)*t-4.9*t*t);
        particle.scale.setScalar(1-t*1.9);particle.updateMatrix();
        particles.setMatrixAt(i,particle.matrix);
      }
      particles.instanceMatrix.needsUpdate=true;
    },
  };
}
