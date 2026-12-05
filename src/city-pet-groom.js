import * as THREE from 'three';

const { clamp,smoothstep }=THREE.MathUtils;

function seededRandom(seed) {
  return ()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
}

export function addDogGroom(parent,body,material) {
  const source=body.geometry;
  const p=source.getAttribute('position'),n=source.getAttribute('normal'),uv=source.getAttribute('uv');
  const rest=source.getAttribute('petRest'),skin=source.getAttribute('skinIndex'),weight=source.getAttribute('skinWeight');
  const faces=source.index;
  const coords=[],normals=[],colors=[],uvs=[],local=[],joints=[],weights=[];
  const a=new THREE.Vector3(),ab=new THREE.Vector3(),ac=new THREE.Vector3();
  const root=new THREE.Vector3(),tip=new THREE.Vector3(),normal=new THREE.Vector3(),flow=new THREE.Vector3();
  const width=new THREE.Vector3(),left=new THREE.Vector3(),right=new THREE.Vector3();
  const rand=seededRandom(7192);

  for(let i=0;i<faces.count;i+=3){
    const ai=faces.getX(i),bi=faces.getX(i+1),ci=faces.getX(i+2);
    a.fromBufferAttribute(p,ai);
    ab.fromBufferAttribute(p,bi).sub(a);
    ac.fromBufferAttribute(p,ci).sub(a);
    const area=normal.crossVectors(ab,ac).length()*.5;
    const count=Math.floor(area*20500+rand());
    for(let strand=0;strand<count;strand++){
      let u=rand(),v=rand();
      if(u+v>1){u=1-u;v=1-v;}
      const w=1-u-v;
      const x=w*rest.getX(ai)+u*rest.getX(bi)+v*rest.getX(ci);
      const y=w*rest.getY(ai)+u*rest.getY(bi)+v*rest.getY(ci);
      const z=w*rest.getZ(ai)+u*rest.getZ(bi)+v*rest.getZ(ci);
      const face=smoothstep(z,.54,.79)*smoothstep(y,.13,.34);
      const eyelid=(Math.abs(x)-.137)**2/.073**2+(y-.43)**2/.057**2<1&&z>.75;
      const nose=z>.854&&Math.abs(x)<.072&&y>.265&&y<.38;
      if(eyelid||nose)continue;
      const velvet=smoothstep(y,.44,.65)*smoothstep(z,.35,.63);
      const length=(.0094-face*.0065-velvet*.0043)*(.44+.83*rand());
      if(length<.0013)continue;
      const nearest=w>=u&&w>=v?ai:u>=v?bi:ci;

      normal.fromBufferAttribute(n,nearest).normalize();
      root.copy(a).addScaledVector(ab,u).addScaledVector(ac,v).addScaledVector(normal,.00017);
      const legs=1-smoothstep(y,-.59,-.38);
      const ear=smoothstep(y,.44,.68);
      flow.set(x*.48+.2*(rand()-.5),-.82-legs*.48+ear*.69+face*.36,-.21-face*.61);
      flow.addScaledVector(normal,-flow.dot(normal)).normalize();
      tip.copy(root).addScaledVector(flow,length).addScaledVector(normal,length*(.18+.24*rand()));
      width.crossVectors(normal,flow).multiplyScalar(.00012+.00019*rand());
      left.copy(root).sub(width);right.copy(root).add(width);
      coords.push(...right,...left,...tip);
      const red=clamp(.85+.34*rand(),.75,1.15);
      colors.push(red*.87,red*.87,red*.86,red*.87,red*.87,red*.86,red*1.14,red*1.14,red*1.12);
      const texX=w*uv.getX(ai)+u*uv.getX(bi)+v*uv.getX(ci);
      const texY=w*uv.getY(ai)+u*uv.getY(bi)+v*uv.getY(ci);
      for(let vtx=0;vtx<3;vtx++){
        normals.push(...normal);uvs.push(texX,texY);local.push(x,y,z);
        joints.push(skin.getX(nearest),skin.getY(nearest),skin.getZ(nearest),skin.getW(nearest));
        weights.push(weight.getX(nearest),weight.getY(nearest),weight.getZ(nearest),weight.getW(nearest));
      }
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));
  geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  geometry.setAttribute('petRest',new THREE.Float32BufferAttribute(local,3));
  geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(joints,4));
  geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
  const fur=new THREE.SkinnedMesh(geometry,material);
  fur.bind(body.skeleton,body.bindMatrix);
  fur.frustumCulled=false;
  parent.add(fur);
  return fur;
}

export function addDogWhiskers(head,origin,scale,dark,shape=null) {
  const points=[];
  const rand=seededRandom(1915);
  for(const side of [-1,1])for(let i=0;i<6;i++){
    const start=new THREE.Vector3(side*(.074+i*.009),.272-i*.009,.866-i*.006);
    const tip=new THREE.Vector3(side*(.183+i*.013+rand()*.018),.276-i*.013+rand()*.027,.844-i*.012);
    const middle=start.clone().lerp(tip,.49).add(new THREE.Vector3(0,.010,.016));
    // A reshaped muzzle carries its whiskers with it.
    if(shape)for(const p of [start,middle,tip])shape(p,p);
    for(const p of [start,middle,middle,tip])points.push(p.x*scale-origin.x,p.y*scale-origin.y,p.z*scale-origin.z);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  const material=new THREE.LineBasicMaterial({color:dark?0x6f5c4b:0xa89d8a,opacity:.48,transparent:true,depthWrite:false});
  head.add(new THREE.LineSegments(geometry,material));
}
