import * as THREE from 'three';

export function geometryGrid(rows,cols,sample,repeatX=1,repeatY=1) {
  const positions=[],uv=[],indices=[];
  for(let row=0;row<=rows;row++)for(let column=0;column<=cols;column++){
    const u=column/cols,t=row/rows;
    positions.push(...sample(u,t));uv.push(u*repeatX,t*repeatY);
    if(row&&column){
      const corner=row*(cols+1)+column;
      indices.push(corner-cols-2,corner-cols-1,corner,corner-cols-2,corner,corner-1);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  return geo;
}

export function mesh(geometry,material) {
  const part=new THREE.Mesh(geometry,material);
  part.castShadow=true;
  return part;
}

export function tube(points,radius,material,closed=false,segments=40) {
  return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points,closed),segments,radius,6,closed),material);
}
