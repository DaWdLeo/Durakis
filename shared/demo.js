'use strict';
const $=id=>document.getElementById(id);
const categories=['Ideen','Entwicklung','Besprechungen','Dokumentation','Experimente','Roadmap'];
const paths={users:'M8 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM2 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2m1-7h2a5 5 0 0 1 5 5v2',note:'M5 3h14v18H5zM8 8h8M8 12h8M8 16h5',code:'M8 6l-6 6 6 6m8-12 6 6-6 6m-3-15-2 18',book:'M12 5v15M3 4h4a5 5 0 0 1 5 3 5 5 0 0 1 5-3h4v15h-4a5 5 0 0 0-5 2 5 5 0 0 0-5-2H3z',bulb:'M8 16c0-3-3-3-3-7a7 7 0 0 1 14 0c0 4-3 4-3 7M9 19h6m-5 3h4',road:'M5 21V3m14 18V3M12 3v4m0 3v4m0 3v4',flask:'M9 3h6m-5 0v7L4 19a1 1 0 0 0 1 2h14a1 1 0 0 0 1-2l-6-9V3M7 15h10',game:'M7 6h10a5 5 0 0 1 4 4l1 6a3 3 0 0 1-5 3l-3-3h-4l-3 3a3 3 0 0 1-5-3l1-6a5 5 0 0 1 4-4Zm0 4v6m-3-3h6m6-1h.01m3 2h.01',spade:'M12 2C9 6 3 9 3 14a5 5 0 0 0 9 3l-2 5h4l-2-5a5 5 0 0 0 9-3c0-5-6-8-9-12Z',grid:'M3 3h18v18H3zM9 3v18m6-18v18M3 9h18M3 15h18',pong:'M4 4v16m16-16v16M12 12h.01'};
function svg(icon){return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[icon]}"/></svg>`;}
const groups=[
 {name:'Durak Liga',icon:'spade',apps:[
 {name:'Industrial Arcade · V1.3.1',icon:'spade',desc:'Dynamisches Rad und lokale Ligaverwaltung.',url:'apps/durak/versions/v1-3/'},
 {name:'Wheel · V1.2',icon:'grid',desc:'Navigation mit dem ORBIT-Rad.',url:'apps/durak/versions/v1-2/'},
 {name:'Quiet Paper · V1.1',icon:'note',desc:'Vereinfachte direkte Navigation.',url:'apps/durak/?version=quiet'},
 {name:'Classic · V1.0',icon:'game',desc:'Die ursprüngliche dunkle Oberfläche.',url:'apps/durak/versions/v1-0/'}]},
 {name:'Arcade',icon:'game',apps:[
 {name:'Tic-Tac-Toe',icon:'grid',desc:'Zwei Spieler am selben Gerät.',url:'apps/arcade/games/tictactoe/'},
 {name:'Pong',icon:'pong',desc:'Lokales Arcade-Spiel.',url:'apps/arcade/games/pong/'},
 {name:'2048',icon:'grid',desc:'Zahlen kombinieren.',url:'apps/arcade/games/2048/'}]}];
let selectedApp,topWheel,bottomWheel;
function openApp(){if(selectedApp)location.assign(selectedApp.url);}
const cfg={paper:true,step:14,wrap:false,flingMax:2,snapMs:240,snapPerStep:0,click:false,labels:false,stageHeight:'135px'};
const renderItem=it=>({tile:svg(it.icon),label:it.name});
bottomWheel=OrbitWheel.create({stage:$('bottomWheel'),app:'open-bottom',config:cfg,renderItem,onSelect(i,it){selectedApp=it;$('appName').textContent=it.name;$('appDesc').textContent=it.desc;$('appMeta').textContent='Anwendung · '+(i+1)+' von '+bottomWheel.N;},onActivate:openApp});
topWheel=OrbitWheel.create({stage:$('topWheel'),app:'open-top',config:{...cfg,mirror:true,wrap:true},renderItem,onSelect(i,it){$('groupName').textContent=it.name;bottomWheel.stopAnim();bottomWheel.setItems(it.apps,0);}});
topWheel.setItems(groups,0);
$('openApp').onclick=openApp;
