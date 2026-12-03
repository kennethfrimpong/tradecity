export const talkHash = text => {
  let hash = 2166136261;
  for (const char of text) hash = Math.imul(hash ^ char.codePointAt(0), 16777619);
  return (hash >>> 0).toString(36);
};

export const talkCast = {
  crowd1: ['crowdF1', 'crowdM1'], crowd2: ['crowdF2', 'crowdM2'], staff: ['staffF', 'staffM'],
  traderF: ['traderF', 'traderF'], traderM: ['traderM', 'traderM'], fiifi: ['fiifi', 'fiifi'],
  ...Object.fromEntries(['kofi','akosua','yaw','abena'].map(voice=>['table-'+voice,[voice,voice]])),
  nkuto: ['nkuto', 'nkuto'], nkutoShopper: ['nkutoShopperF', 'nkutoShopperM'],
};

export const talkId = (text, voice, cast) => `talk-${talkCast[cast]?.[voice === 'm' ? 1 : 0] ?? 'crowdF1'}-${talkHash(text)}`;
