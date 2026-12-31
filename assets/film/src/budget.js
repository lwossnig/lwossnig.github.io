import {counts as usual} from './film.js';
// Pearls per scene: [ground or figure, moving sand and sky].
const crowd={
  high:{8:[5400000,400000],9:[4400000,400000],16:[2400000,2800000],17:[2400000,2800000],18:[2400000,500000],19:[2400000,500000]},
  fair:{8:[1700000,180000],9:[1500000,180000],16:[900000,900000],17:[900000,900000],18:[900000,250000],19:[900000,250000]},
  medium:{8:[440000,50000],9:[420000,50000],16:[220000,180000],17:[220000,180000],18:[220000,90000],19:[220000,90000]},
  low:{8:[150000,20000],9:[150000,20000]}
};
export function cast(id,quality) {
  const n=usual[quality],main=Math.floor(n*.54);
  const [subject,air]=crowd[quality]?.[id]||[main,n-main];
  return {subject,air,total:subject+air,
    // Finer pearls when more of them share the same surface.
    fine:(main/subject)**.36};
}
