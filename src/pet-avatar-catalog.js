import { cityPets } from './city-pet-catalog.js';

// Order matters: each pet's place here is its look number (after the 12 human looks) on the room server
// and in saved profiles. Names are popular pet names (renamed from Sena, Kweku, Kofi, Afua, Koko, Miso,
// Nana and Pip on 2026-12-07).
export const playablePets=['Bella','Max','Milo','Luna','Charlie','Daisy','Coco','Rocky'];

// Every pet walks the street fully dressed, using the pet studio's wardrobe (city-pet-wardrobe.js).
export const petOutfits={
  Bella:{label:'Rose Bow',outfit:{dress:'floral',head:'bow-bob',chain:'rose-gem'}},
  Max:{label:'Cobalt & locs',outfit:{dress:'cobalt',head:'locs',scarf:'brick',chain:'silver'}},
  Milo:{label:'Indigo & cap',outfit:{dress:'indigo',head:'cap',scarf:'jade',chain:'brass'}},
  Luna:{label:'Midnight Crown',outfit:{dress:'midnight',head:'dark-curls',face:'rose-gloss',chain:'rose-gem'}},
  // No hat on the beagle (the cap floats over its ears) or wig on the rabbit (it hides the face).
  Charlie:{label:'Oxblood & jade',outfit:{dress:'oxblood',scarf:'jade',chain:'silver'}},
  Daisy:{label:'Golden Hour',outfit:{dress:'champagne',head:'honey',face:'soft-glam',chain:'brass'}},
  Coco:{label:'Lilac & sapphire',outfit:{dress:'lilac',scarf:'brick',face:'soft-glam',chain:'sapphire'}},
  Rocky:{label:'Indigo & locs',outfit:{dress:'indigo',head:'locs',scarf:'brick',chain:'brass'}},
};

export function petInfo(name) {
  return cityPets.find(pet=>pet.name===name);
}
