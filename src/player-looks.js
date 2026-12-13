import { playerAvatar } from './visit-people.js';
import { addBoutiqueGarment, disposeBoutiqueGarment } from './boutique-garments.js';
import { dressStreetPerson } from './street-wardrobe.js';
import { petAvatar } from './pet-avatar.js';
import { playerLooks } from './player-look-catalog.js';
export { playerLooks, playerCharacters } from './player-look-catalog.js';

export async function createDressedPlayer(scene, look, boutiqueOutfit) {
  const [character, , outfit] = playerLooks[look] ?? playerLooks[0];
  // Boutique garments are cut for the human rigs; an animal wears its own pet outfit.
  if (outfit?.pet) return petAvatar(scene, outfit.pet);
  const avatar = await playerAvatar(scene, outfit?.id ?? character);
  if (outfit) dressStreetPerson(avatar, boutiqueOutfit ? {
    hair: outfit.hair,
    hairColor: outfit.hairColor,
    accessories: outfit.accessories?.filter(item => item !== 'backpack' && item !== 'satchel'),
  } : outfit);
  if (boutiqueOutfit) {
    try { await addBoutiqueGarment(avatar, boutiqueOutfit); }
    catch (error) { avatar.dispose(); throw error; }
    const dispose = avatar.dispose;
    avatar.dispose = () => { disposeBoutiqueGarment(avatar); dispose(); };
  }
  return avatar;
}
