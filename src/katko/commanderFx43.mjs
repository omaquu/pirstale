import {book,registerSkills42} from './skills35.mjs';
import {prints43} from './usva43.mjs';

// Register after the original six so their replay IDs and seeds stay stable.
// This is renderer-only: the account rules must not import WebGL or Three.js.
export function registerCommanderFx43(){
  registerSkills42();
  for(const {id,attack,support,cues} of prints43){
    const names=[attack[0][0],attack[1][0],support[0],support[3]];
    cues.forEach((source,i)=>{
      const key=`leader:${id}:${i}`;
      if(book[key])return;
      const base=book[source],color=attack[i]?.[1];
      const a=color?[1,3,5].map(j=>parseInt(color.slice(j,j+2),16)/255):base.a;
      book[key]={...base,key,name:names[i],id:Object.keys(book).length,a};
    });
  }
}
