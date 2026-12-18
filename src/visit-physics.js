import RAPIER from '@dimforge/rapier3d-compat';
// Built games fetch Rapier's engine as a separate .wasm file (vite.config.js swaps it in).
const rapierWasm = new URL('../node_modules/@dimforge/rapier3d-compat/dist/rapier_wasm3d_bg.wasm',import.meta.url).href;
import { courtyardBounds } from './palm-court-layout.js';
import { eastEntry } from './east-junction-layout.js';

export const fixedStep = 1 / 60;

export async function createVisitPhysics(obstacles,slabs=[],slopes=[],terrains=[]) {
  globalThis.__RAPIER_WASM__ = rapierWasm;
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = fixedStep;

  function box(x, y, z, w, h, d) {
    world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(x, y, z));
  }

  function floor(x, z, w, d, top) {
    box(x, top - .16, z, w, .32, d);
  }

  // The collision floor follows the modeled asphalt, pavers and two kerbs.
  floor(0, 7, 80, 65, -.093);
  floor(0, 13.68, 40, 11.20, -.068);
  floor(0, 5.27, 42, 4.83, .004);
  floor(0, 7.72, 41.5, .19, .043);
  floor(0, 8.26, 41.5, .14, -.0015);
  floor(.41, 7.99, 2.42, .36, .017);
  floor(0, 20.53, 43, 3.20, -.0065);
  floor(0, 19.0, 41.5, .14, .0335);
  floor(.24, 4.88, 3.81, .40, .015);
  floor(.24, 4.49, 3.41, .49, .11);
  floor(.457, 2.79, 2.57, .39, .038);
  floor(.25, -2.57, 10.64, 10.72, -.003);
  // Junction Road west of the original street (see street-extension.js).
  floor(-53, 7, 26, 65, -.093);
  floor(-41, 13.68, 50, 11.20, -.068);
  floor(-43.5, 5.27, 45, 4.83, .004);
  floor(-43.25, 7.72, 45.5, .19, .043);
  floor(-43.25, 8.26, 45.5, .14, -.0015);
  floor(-44, 20.53, 44, 3.2, -.0065);
  floor(-43.25, 19.0, 45.5, .14, .0335);
  floor(24,29.8,19.8,22,.003);
  // Continuous subgrade below the atrium, gallery wing and surrounding
  // pavements. Keep it beneath the authored pavers, stairs and lift.
  floor(-24,46,90,58,-.12);
  const {left,right,front,back}=courtyardBounds;
  floor((left+right)/2,(front+back)/2,right-left,back-front,.003);
  const borders = [
    // West end of the walkable street; the businesses' own walls line both sides.
    [-64.45, 1.3, -2.3, .26, 3.2, 10.3],
    // Keep the Market Lane flank closed while Junction Road connects to East Junction.
    [25.15, 1.3, -7.75, 17.85, 3.2, .22],
    [33.86, 1.3, (eastEntry.back + 41) / 2, .26, 3.2, 41 - eastEntry.back],

    [0, 1.3, -8.00, 32.55, 3.2, .26],
  ];
  for (const [x,y,z,w,h,d] of borders) box(x,y,z,w,h,d);

  for (const { min, max } of obstacles) {
    box((min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2,
      max.x - min.x, max.y - min.y, max.z - min.z);
  }
  for(const {x,z,w,d,y,thickness} of slabs)box(x,y-thickness/2,z,w,thickness,d);
  for(const {vertices,indices} of terrains)world.createCollider(RAPIER.ColliderDesc.trimesh(vertices,indices));
  for(const {x0,y0,x1,y1,z,width} of slopes){
    const tilt=Math.atan((y1-y0)/(x1-x0)), thickness=.20;
    const desc=RAPIER.ColliderDesc.cuboid(Math.hypot(x1-x0,y1-y0)/2,thickness/2,width/2)
      .setTranslation((x0+x1)/2+Math.sin(tilt)*thickness/2,(y0+y1)/2-Math.cos(tilt)*thickness/2,z)
      .setRotation({x:0,y:0,z:Math.sin(tilt/2),w:Math.cos(tilt/2)});
    world.createCollider(desc);
  }

  function character(x, z, y = .035, radius = .25, pedestrian = false, { height = 1.68, follower = false } = {}) {
    let center = Math.max(radius, height / 2);
    // Pedestrians respect the visitor's capsule. They avoid one another in
    // steering and cannot push a stationary visitor away from a counter.
    const membership=follower?8:pedestrian?4:2;
    // Fixtures (1), local player (2), walkers (4), followers (8), peers (16).
    const targets=follower?11:pedestrian?3:(1|4|16);
    const movementGroups=(membership<<16)|targets;
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y + center, z));
    const shape = world.createCollider(RAPIER.ColliderDesc.capsule(center - radius, radius).setCollisionGroups((membership<<16)|0xffff), body);
    const controller = world.createCharacterController(.018);
    controller.enableAutostep(.18, .27, false);
    controller.enableSnapToGround(.20);
    controller.setMaxSlopeClimbAngle(Math.PI * .24);
    controller.setMinSlopeSlideAngle(Math.PI * .29);
    let verticalSpeed = 0;
    let grounded = false;
    // Keep a point back from the edge, rather than the last frame of
    // contact (where only the rim of the capsule can still touch).
    let safe={x,y:y+center+.017,z},candidate=safe;

    return {
      dispose() { world.removeCharacterController(controller); world.removeRigidBody(body); },
      resize(height,force=false){
        const nextCenter=Math.max(radius,height/2);
        if(nextCenter===center)return true;
        const at=body.translation(),position={x:at.x,y:at.y+nextCenter-center,z:at.z};
        if(!force&&nextCenter>center&&world.intersectionWithShape({...position,y:position.y+.035},upright,
          new RAPIER.Capsule(nextCenter-radius,radius),staticOnly))return false;
        safe.y+=nextCenter-center;
        if(candidate!==safe)candidate.y+=nextCenter-center;
        center=nextCenter;
        shape.setHalfHeight(center-radius);
        body.setTranslation(position,true);
        body.setNextKinematicTranslation(position);
        return true;
      },
      place(x,y,z){
        const next={x,y:y+center+.017,z};
        if(y> -1)safe=candidate=next;
        body.setTranslation(next,true);
        body.setNextKinematicTranslation(next);
        verticalSpeed=0;
        grounded=false;
      },
      jump() {
        if (!grounded) return false;
        verticalSpeed = 3.15;
        grounded = false;
        return true;
      },
      move(xSpeed, zSpeed) {
        verticalSpeed = Math.max(-6.2, verticalSpeed - 9.81 * fixedStep);
        const rising = verticalSpeed > 0;
        controller.computeColliderMovement(shape, {
          x: xSpeed * fixedStep,
          y: verticalSpeed * fixedStep,
          z: zSpeed * fixedStep,
        },undefined,movementGroups);
        let translated = controller.computedMovement();
        let onFloor=controller.computedGrounded();
        // The controller can return a short sideways step (often well under half) on flat
        // ground while it settles against the floor. Retry that step without the downward part.
        const wantX = xSpeed * fixedStep, wantZ = zSpeed * fixedStep, want = Math.hypot(wantX, wantZ);
        if (!rising && onFloor && want > 1e-4 && Math.hypot(translated.x, translated.z) < want * .6) {
          controller.computeColliderMovement(shape, { x: wantX, y: 0, z: wantZ }, undefined, movementGroups);
          const retry = controller.computedMovement();
          if (Math.hypot(retry.x, retry.z) > Math.hypot(translated.x, translated.z) + 1e-4) {
            // Keep a single collision-checked displacement, including step height.
            translated = retry;
            onFloor=controller.computedGrounded();
          }
        }
        const old = body.translation();
        const next = { x: old.x + translated.x, y: old.y + translated.y, z: old.z + translated.z };
        if(next.y-center < -2.5){
          body.setTranslation(safe,true);
          body.setNextKinematicTranslation(safe);
          verticalSpeed=0;grounded=false;
          return {x:safe.x,y:safe.y-center-.017,z:safe.z,grounded,verticalSpeed,recovered:true};
        }
        body.setNextKinematicTranslation(next);
        grounded = !rising && onFloor;
        if(grounded&&next.y-center> -1&&Math.hypot(next.x-candidate.x,next.z-candidate.z)>.7){
          safe=candidate;candidate=next;
        }
        if (grounded) verticalSpeed = -.20;
        else if (rising && translated.y < verticalSpeed * fixedStep * .5) verticalSpeed = 0;
        return { x: next.x, y: next.y - center - .017, z: next.z, grounded, verticalSpeed };
      },
    };
  }

  const upright = { x: 0, y: 0, z: 0, w: 1 };
  const staticOnly = RAPIER.QueryFilterFlags.ONLY_FIXED;
  function clearFollowerPath(from, to, radius, height) {
    // Clear small floor seams without ignoring the bases of street furniture.
    const base = Math.min(.07, height * .22);
    const center = Math.max(radius, (height - base) / 2);
    const shape = new RAPIER.Capsule(center - radius, radius);
    const start = { x: from.x, y: from.y + base + center, z: from.z };
    const delta = { x: to.x - from.x, y: 0, z: to.z - from.z };
    return !world.castShape(start, upright, delta, shape, .005, 1, false, staticOnly);
  }

  function clearSight(from,to){
    const ray=new RAPIER.Ray(from,{x:to.x-from.x,y:to.y-from.y,z:to.z-from.z});
    return !world.castRay(ray,1,true,staticOnly);
  }
  function followerSpawn(point, radius, height) {
    const ray = new RAPIER.Ray({ x: point.x, y: point.y + .32, z: point.z }, { x: 0, y: -1, z: 0 });
    const floor = world.castRay(ray, .82, false, staticOnly);
    if (!floor) return null;
    const y = ray.origin.y - floor.timeOfImpact;
    if (y > point.y + .19) return null;
    const center = Math.max(radius, height / 2);
    const shape = new RAPIER.Capsule(center - radius, radius);
    let occupied = false;
    world.intersectionsWithShape({ x: point.x, y: y + center + .04, z: point.z }, upright, shape, () => {
      occupied = true;
      return false;
    }, staticOnly);
    return occupied ? null : { x: point.x, y, z: point.z };
  }

  // Remote positions belong to the network. Only the local walker queries
  // this capsule, so contacts never push a peer or change NPC routes.
  function remoteCharacter(x,y,z) {
    const radius=.26;
    const body=world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased()
      .setTranslation(x,y+.84,z));
    const collider=world.createCollider(RAPIER.ColliderDesc.capsule(.84-radius,radius)
      .setCollisionGroups((16<<16)|2),body);
    let center=.84;
    return {
      place(x,y,z,height) {
        const next=Math.max(radius,height/2);
        if(next!==center){center=next;collider.setHalfHeight(center-radius);}
        body.setNextKinematicTranslation({x,y:y+center,z});
      },
      dispose(){world.removeRigidBody(body);}
    };
  }

  function movingObstacle(x,z,length,width,height,{visitorOnly=false}={}){
    const y=height/2;
    const body=world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x,y,z));
    const shape=RAPIER.ColliderDesc.cuboid(length/2,height/2,width/2);
    if(visitorOnly)shape.setCollisionGroups((1<<16)|2);
    world.createCollider(shape,body);
    return (nextX,nextZ,wrap=false,floor=0,yaw)=>{
      const next={x:nextX,y:y+floor,z:nextZ};
      if(yaw!==undefined)body.setNextKinematicRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)});
      if(wrap)body.setTranslation(next,true);
      body.setNextKinematicTranslation(next);
    };
  }
  // Dev check: the boxes (centre and half size) of every collider containing a point.
  const collidersAt = (x, y, z) => { const hits = []; world.intersectionsWithPoint({ x, y, z }, c => {
    const t = c.translation(), h = c.halfExtents?.(); hits.push({ at: [t.x, t.y, t.z].map(v => +v.toFixed(2)), half: h && [h.x, h.y, h.z].map(v => +v.toFixed(2)) }); return true; }); return hits; };
  function switchableObstacles(layout){
    const colliders=layout.map(([x,z,w,d,y,top])=>{
      const collider=world.createCollider(RAPIER.ColliderDesc.cuboid(w/2,(top-y)/2,d/2).setTranslation(x,(y+top)/2,z));
      collider.setEnabled(false);
      return collider;
    });
    return enabled=>{for(const collider of colliders)collider.setEnabled(enabled);};
  }
  return { character, clearSight, remoteCharacter, switchableObstacles, clearFollowerPath, followerSpawn, movingObstacle, collidersAt, step: () => world.step() };
}
