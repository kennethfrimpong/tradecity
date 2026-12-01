import * as THREE from 'three';

// Tower Bridge's 1894 exterior, built from simple meshes for the riverside preview.
export function towerBridge(scene, box, material, stonework) {
  const bridge = new THREE.Group();
  bridge.userData.staticPreview=true;
  bridge.position.set(36, 0, -39);
  bridge.rotation.y = 1.98;
  scene.add(bridge);

  const limestone = stonework, granite = '#777b81', trim = '#c3bba8';
  const steel = '#30719c', rail = '#639ab4', slate = '#424855';
  const window = '#a98d78', unlit = '#373d47';
  const part = (x,y,z,w,h,d,color) => box(x,y,z,w,h,d,color,bridge);
  const beam = (from,to,radius,color) => {
    const a=new THREE.Vector3(...from), b=new THREE.Vector3(...to);
    const span=b.clone().sub(a);
    const mesh=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,span.length(),8),material(color));
    mesh.position.copy(a.addScaledVector(span,.5));
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),span.normalize());
    bridge.add(mesh);
  };
  const cone=(x,y,z,radius,height,color,sides=4)=>{
    const mesh=new THREE.Mesh(new THREE.ConeGeometry(radius,height,sides),material(color));
    mesh.position.set(x,y,z);
    if(sides===4)mesh.rotation.y=Math.PI/4;
    bridge.add(mesh);
  };

  function lancet(x,y,z,width,height,face){
    const arch=new THREE.Shape();
    arch.moveTo(-width*.5,0);
    arch.lineTo(-width*.5,height*.62);
    arch.quadraticCurveTo(-width*.49,height*.82,0,height);
    arch.quadraticCurveTo(width*.49,height*.82,width*.5,height*.62);
    arch.lineTo(width*.5,0);
    const shape=new THREE.ShapeGeometry(arch);
    for(const [depth,scale,color] of [[0,1,trim],[.045,.81,face]]){
      const pane=new THREE.Mesh(shape,material(color));
      pane.position.set(x,y+(1-scale)*height*.34,z+Math.sign(z)*depth);
      pane.scale.set(scale,scale,1);
      if(z<0)pane.rotation.y=Math.PI;
      bridge.add(pane);
    }
    part(x,y+height*.38,z+Math.sign(z)*.068,.05,height*.64,.06,trim);
  }

  const towerOffset=13.1;
  for(const side of [-1,1]){
    const x=side*towerOffset;
    part(x,-.82,0,7.8,2.03,11.0,granite);
    part(x,.8,0,7.4,2.0,10.1,granite);
    part(x,2.14,0,6.96,.46,9.73,trim);
    for(const z of [-2.91,2.91]){
      part(x,9.68,z,5.24,14.55,3.42,limestone);
      for(const floor of [4.9,8.05,11.3,14.45]){
        part(x,floor-.91,z+Math.sign(z)*1.737,5.37,.13,.13,trim);
        for(const dx of [-1.15,0,1.15]){
          lancet(x+dx,floor-.68,z+Math.sign(z)*1.76,.60,1.46,floor===8.05||dx===0?window:unlit);
        }
      }
    }
    for(const dx of [-2.42,2.42])for(const z of [-4.1,4.1]){
      part(x+dx,10.7,z,1.07,17.0,1.07,limestone);
      for(const y of [3.44,6.3,10.1,14.31,17.97])part(x+dx,y,z,1.25,.16,1.26,trim);
      for(const face of [-1,1]){
        part(x+dx,18.64,z+face*.552,.25,.75,.061,trim);
        part(x+dx,18.65,z+face*.586,.12,.51,.042,unlit);
      }
      part(x+dx,19.17,z,1.13,.43,1.13,trim);
      part(x+dx,19.97,z,.87,1.06,.87,limestone);
      cone(x+dx,21.49,z,.904,2.54,slate);
      cone(x+dx,22.80,z,.057,.24,trim,8);
    }
    for(const y of [5.05,9.6,13.6,16.15,18.34,20.01])part(x,y,0,5.75,.24,8.57,trim);
    part(x,17.04,0,5.4,6.15,8.15,limestone);
    part(x,20.12,0,5.93,.29,8.51,trim);
    for(const sign of [-1,1]){
      const z=sign*4.112;
      for(const dx of [-2.22,2.22])part(x+dx,18.06,z,.21,3.85,.23,trim);
      for(const lower of [5.21,9.74,13.77])part(x,lower,z,4.34,.11,.15,granite);
    }
    for(const z of [-4.08,4.08]){
      for(const dx of [-1.42,0,1.42]) {
        lancet(x+dx,17.13,z+Math.sign(z)*.065,.83,2.22,unlit);
      }
      for(const dx of [-2.08,-1.04,0,1.04,2.08])part(x+dx,20.43,z,.36,.36,.37,limestone);
    }
    cone(x,21.9,0,3.68,3.55,slate);
    cone(x,23.69,0,.095,.55,trim,8);
  }

  const bridgeLamp=new THREE.MeshBasicMaterial({color:'#ffe0ab'});
  const span=2*towerOffset;
  part(0,3.34,0,76,.46,5.62,steel);
  part(0,3.65,0,76,.24,4.5,slate);
  part(0,3.797,0,.055,.027,4.2,granite);
  for(const z of [-2.71,2.71]){
    part(0,3.92,z,76,.15,.14,rail);
    part(0,4.69,z,76,.085,.096,rail);
    for(let x=-37;x<=37;x+=1.45)part(x,4.28,z,.068,.82,.084,rail);
    for(const x of [-36,-25,-16,0,16,25,36]){
      part(x,4.96,z,.095,2.64,.095,unlit);
      part(x,6.26,z,.22,.21,.25,bridgeLamp);
    }
    part(0,17.15,z,span,.52,1.66,steel);
    part(0,18.72,z,span,.25,1.65,rail);
    for(let x=-11.2;x<=11.2;x+=1.6){
      part(x,17.94,z, .074,1.49,1.63,rail);
      beam([x-.76,17.41,z+Math.sign(z)*.82],[x+.76,18.58,z+Math.sign(z)*.82],.049,steel);
    }
    for(const side of [-1,1]){
      const chain=t=>[side*(14.8+t*22.8),4.98+10.4*(1-t)**2.25,z];
      for(let i=0;i<16;i++){
        const a=chain(i/16), b=chain((i+1)/16);
        beam(a,b,.119,steel);
        if(i%2===1)beam(a,[a[0],4.72,z],.039,rail);
      }
    }
  }
  return bridge;
}
