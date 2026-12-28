import {SPEAR43} from './recruit43.mjs';
import {reserve42} from './roster42.mjs';
import {cards} from './combat.mjs';
import {cost} from './idle.mjs';
import {price46} from './bookLayout46.mjs';

// Adapt the existing illustrated book, preserving each reward id and all links.
export function lesson46(g,id,p){
 const send=(cta,page,target)=>Object.assign(p,{cta,page,target,alternative:undefined});
 const train=()=>send('Värvää','train41');
 switch(id){
  case 'recruit':
   p.story='Rajatien kello on vaiennut. Seppä Aino takoo kaksi keihäänkärkeä. Toinen jää portille, toinen lähtee etsimään sumuun kadonnutta kuormaa.';
   p.goal='Rakenna kasarmi ja värvää keihäsmiehiä.';
   p.note='Ensimmäinen erä tulee rakennuksen valmistuessa.';
   p.steps=['Valitse Värvää. Voit valita kansasi ennen ensimmäistä rakennusta. Avaa Keihäsmies ja rakenna Kasarmi.',
   'Kun työ on valmis, valitse + tai Max ja värvää vähintään kaksi. Joukot odottavat reservissä.',
   'Yksi kortti avaa lajin pysyvästi. Saat uuden erän joka seitsemäs oikea vuorokausi, et vuoroja lopettamalla.'];
   train();break;
  case 'reserve':
   p.steps[2]='Vedä koko pino tai jaa se: Shift + veto. Kosketuksella valitse pino, Valitse määrä ja kohde.';
   if(cards.some((_,i)=>reserve42(g,i)>0))send('Avaa reservi','drawer43');else train();break;
  case 'rows':
   p.steps[1]='Jos molemmat ovat samalla rivillä, vedä pino tyhjälle riville. Yksi jää vartioon.';
   p.steps[2]='Retkijoukko hakee täydennykset kaupungista. Puolustaja suojaa kylää myös retken aikana.';break;
  case 'castle':
   send('Avaa Kylä','house','castle');
   p.note=price46(cost(g,'castle'));
   p.steps=['Avaa kyläkeskus ja aloita päivitys. Hinta ja valmistumisaika näkyvät ennen tilausta.',
   'Kun keskus on valmis, voit korottaa myös Kasarmin tasolle T2.',
   'Kortin, värväysrakennuksen ja keskuksen on kaikkien oltava vähintään T2, jotta saat kahden tähden väkeä.'];break;
  case 'keep':
   send('Avaa Kylä','house','castle');
   p.steps=['Päivitys jatkuu myös pelin ollessa suljettuna. Voit ratsastaa sillä välin.',
   'Pirstalepöydässä kaksi lisäkorttia avaa toisen tähden ja viisi lisää kolmannen. Tähdet säilyvät kaudesta toiseen.',
   'Palaa kaupunkiin ja valitse Värvää → '+cards[SPEAR43].name+'. Korota vanha ryhmä maksamalla erotus.'];break;
  case 'dock':case 'smelt':
   p.steps[0]='Avaa rakennuksen esikatselu. Tarkista hinta ja aika, valitse vapaa tontti ja vahvista rakentaminen.';
   p.note=p.due?p.note:'Valmistuminen ei vaadi vuoron lopetusta.';break;
  case 'frontier':p.steps[1]='Vaihtoehto: valitse Muurit, tarkista tarvikkeet ja rakenna ensimmäinen muuri.';break;
 }
 return p;
}
