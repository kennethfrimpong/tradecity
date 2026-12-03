const portraits=import.meta.glob('./assets/cities/home/portraits/*.webp',{eager:true,query:'?url',import:'default'});
export const characterPortrait=look=>portraits[`./assets/cities/home/portraits/${look}.webp`];
