// Shared by the 3D scene, map, and walking routes.
export const parkCommons = {
  id:'park-commons', name:'Park Walk Commons', location:'Park Walk', category:'Park recreation',
  point:[-2,75.75], look:[-3.4,79.8], keywords:'commons plaza fountain seats pavilion rest park walk',
  summary:'Meet at the fountain or sit under the pavilion beside Park Walk.',
  activity:'Meet at the fountain',
};
export const commonsBounds={left:-16.8,right:8,front:69.6,back:89.6};
export const commonsGate={front:74,back:80};
export const inParkCommons=(x,z)=>x>commonsBounds.left&&x<commonsBounds.right&&z>commonsBounds.front&&z<commonsBounds.back;

export const commonsTrees=[
  [-13.4,72.45,5.8],[-5.3,72.3,6.8,true],[-13.8,86.55,6.2,true],[-5.8,87.2,5.9],[5.45,86.2,5.7],
];
