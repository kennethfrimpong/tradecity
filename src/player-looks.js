import { fitBuild } from './resident-fit.js';
import { fitPortrait } from './junction-portraits.js';
import { playerAvatar } from './visit-people.js';
import { addBoutiqueGarment, disposeBoutiqueGarment } from './boutique-garments.js';
import { dressStreetPerson } from './street-wardrobe.js';
import { petAvatar } from './pet-avatar.js';
import { playerLooks } from './player-look-catalog.js';
export { playerLooks, playerCharacters } from './player-look-catalog.js';

export const styleExtras=['glasses','earrings','backpack','satchel'];
export function defaultExtras(look){
  return styleExtras.reduce((mask,name,i)=>playerLooks[look]?.[2]?.accessories?.includes(name)?mask|(1<<i):mask,0);
}

export async function createDressedPlayer(scene, look, boutiqueOutfit, extras) {
  const [character, , outfit] = playerLooks[look] ?? playerLooks[0];
  // Boutique garments are cut for the human rigs; an animal wears its own pet outfit.
  if (outfit?.pet) return petAvatar(scene, outfit.pet);
  boutiqueOutfit ||= outfit?.garment;
  const avatar = await playerAvatar(scene, outfit?.id ?? character);
  const accessories=Number.isInteger(extras)?styleExtras.filter((_,i)=>extras&(1<<i)):outfit?.accessories;
  if (outfit||accessories) dressStreetPerson(avatar, boutiqueOutfit ? {
    hair: outfit?.hair,
    hairColor: outfit?.hairColor,
    accessories: accessories?.filter(item => item !== 'backpack' && item !== 'satchel'),
  } : {...outfit,accessories});
  if(outfit?.portrait)await fitPortrait(avatar.body,outfit.portrait);
  fitBuild(avatar,outfit?.build,Boolean(boutiqueOutfit));
  if (boutiqueOutfit) {
    try { await addBoutiqueGarment(avatar, boutiqueOutfit, boutiqueOutfit===outfit?.garment?{colors:[outfit.top]}:undefined); }
    catch (error) { avatar.dispose(); throw error; }
    const dispose = avatar.dispose;
    avatar.dispose = () => { disposeBoutiqueGarment(avatar); dispose(); };
  }
  return avatar;
}
