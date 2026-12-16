const tabby=new URL('./assets/pets/tabby.glb',import.meta.url).href;
const chihuahua=new URL('./assets/pets/chihuahua.glb',import.meta.url).href;

const basePets=[
  { name:'Milo',breed:'Brown mackerel tabby',color:'#a28668',asset:tabby,scale:2.15,yaw:.66,centerX:.038,lookYaw:-.59,floor:.008,
    hips:[0,.237,-.142],neck:[-.010,.269,.125],head:[-.007,.328,.168],
    fore:[[.058,.211,.119],[.058,.115,.112],[.057,.020,.124]],
    hind:[[.063,.215,-.132],[.064,.090,-.122],[.059,.019,-.159]],
    tail:[.003,.265,-.168],jaw:[-.007,.303,.194],ear:[.038,.373,.173],
    lines:['Is that mango for me? I’ve been waiting by the stall.','Meet me by the park gate. I know a shortcut.'] },
  { name:'Bella',breed:'Cream Chihuahua',color:'#b2a08b',asset:chihuahua,scale:.49,yaw:0,floor:-.907,
    hips:[0,-.142,-.552],neck:[0,.015,.369],head:[0,.305,.595],
    fore:[[.214,-.224,.225],[.219,-.552,.252],[.204,-.837,.282]],
    hind:[[.216,-.198,-.568],[.219,-.590,-.748],[.190,-.843,-.724]],
    tail:[.002,.046,-.723],jaw:[0,.244,.773],ear:[.206,.542,.555],
    lines:['Wait for me. My legs are shorter than yours.','I’ll race you to that bench. Ready?'] },
];

export const cityPets=[
  basePets[0],
  {...basePets[0],name:'Luna',breed:'Black shorthair',color:'#5c5759',coat:'black',
    lines:['I called next at the Mancala table. Are you coming?','I think they saved us a seat under the light.']},
  basePets[1],
  {...basePets[1],name:'Max',breed:'Black-and-tan Chihuahua',color:'#72574a',coat:'black-and-tan',
    lines:['Hold on. I want to see what they’re selling.','That bench over there is free. Come on.']},
  // Grown from the same two base meshes: reshaped ears, muzzle and tail, and their own coats.
  {...basePets[1],name:'Charlie',breed:'Beagle',color:'#aa785d',coat:'beagle',shape:'beagle',
    lines:['I can smell lunch from here.','Want to go around the block?']},
  {...basePets[0],name:'Daisy',breed:'Calico shorthair',color:'#a98a6e',coat:'calico',
    lines:['The sunny table by the railing is mine.','I’ll meet you at the corner.']},
  {...basePets[1],name:'Coco',breed:'Lop-eared rabbit',color:'#ada193',coat:'rabbit',shape:'rabbit',
    lines:['I heard there’s a garden behind the shops.','Can we stop at the fruit stall?']},
  {...basePets[1],name:'Rocky',breed:'Red squirrel',color:'#986249',coat:'squirrel',shape:'squirrel',
    lines:['I’ll race you to the park gate.','I know where the big trees are.']},
];
