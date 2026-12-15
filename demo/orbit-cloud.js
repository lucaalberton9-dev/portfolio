/* ORBIT demo cloud layer: fictional plants, synthetic weekly series and synthetic satellite tiles. No real data. */
(function(){
 'use strict';
 var O=window.ORBIT={account:{name:'Demo User',username:'demo@example.com'},fonte:'automatico',versione:''};
 O.login=O.logout=function(){};
 var R=function(s){return function(){s=(s*9301+49297)%233280;return s/233280}}(42);
 var today=new Date();today.setHours(0,0,0,0);
 var iso=function(d){return d.toISOString().slice(0,10)};
 var P=[['Solar Farm Alpha','Cliente Demo Uno','VENETO','M. ROSSI',45.30,11.85,'rosso'],
  ['Campo Beta','Cliente Demo Uno','VENETO','M. ROSSI',45.52,12.05,'giallo'],
  ['Agri-PV Gamma','Cliente Demo Due','EMILIA-ROMAGNA','S. TESTA',44.70,11.30,'verde'],
  ['Tracker Delta','Cliente Demo Due','LAZIO','S. TESTA',41.75,12.80,'rosso'],
  ['Parco Epsilon','Cliente Demo Tre','PUGLIA','E. CONTI',40.95,17.10,'verde'],
  ['Serra Zeta','Cliente Demo Tre','PIEMONTE','E. CONTI',44.90,7.85,'giallo'],
  ['Campo Eta','Cliente Demo Uno','LOMBARDIA','M. ROSSI',45.20,9.60,'verde'],
  ['Parco Theta','Cliente Demo Due','MARCHE','S. TESTA',43.40,13.30,'giallo'],
  ['Solar Field Iota','Cliente Demo Tre','CALABRIA','E. CONTI',38.95,16.40,'verde']];
 var MOT={rosso:'Il verde ha superato il livello a cui di solito si taglia: conviene programmare lo sfalcio.',giallo:'Il verde ha superato la soglia di avviso: lo sfalcio va messo in calendario.',verde:'Il verde è sotto la soglia di avviso.'};
 var imp=P.map(function(p,k){
  var lat=p[4],lon=p[5],w=.006+R()*.004,h=.004+R()*.003;
  var poly=[[lon-w/2,lat-h/2],[lon+w/2,lat-h/2],[lon+w/2-.0012,lat+h/2],[lon-w/2+.001,lat+h/2],[lon-w/2,lat-h/2]];
  var bb=[lon-w*.75,lat-h*.9,lon+w*.75,lat+h*.9];
  var serie=[],sf=[],v=.35,start=new Date(today);start.setMonth(start.getMonth()-18);
  var ref=.62+R()*.08,gial=ref-.08,min=.33+R()*.05;
  for(var d=new Date(start);d<=today;d.setDate(d.getDate()+6+Math.floor(R()*5))){
   var m=d.getMonth(),grow=(m>=2&&m<=9)?.035:.008;v+=grow*(0.6+R()*.8);
   if(v>ref+.03&&R()<.5){sf.push({da:iso(d),a:iso(new Date(+d+2*864e5)),fonte:'Rapportino di intervento (demo)'});v=min+R()*.04;}
   v=Math.min(.86,Math.max(.2,v+(R()-.5)*.02));serie.push([iso(d),+v.toFixed(3)]);
  }
  var target={rosso:ref+.04,giallo:(ref+gial)/2,verde:min+.06}[p[6]];
  var last=serie.length-1;for(var j=Math.max(0,last-5);j<=last;j++){serie[j][1]=+(serie[j][1]+(target-serie[j][1])*((j-last+6)/6)).toFixed(3);}
  var nd=serie[last][1],lv=Math.round((nd-min)/(ref-min)*100);
  return {id:'demo-'+k,nome:p[0],cliente:p[1],regione:p[2],pm:p[3],centro:[lat,lon],sfalcio:k===8?'su richiesta':'',
   geometria:{type:'Polygon',coordinates:[poly]},immagine:'img/demo-'+k+'.png',immagine_bbox:bb,ha_analizzati:+(w*111*Math.cos(lat*Math.PI/180)*h*111*100*.9).toFixed(1),
   metodo_area:'Recinzione tracciata a mano (demo)',affidabilita_area:'Alta',serie:serie,sfalci:sf,
   stato:{semaforo:p[6],ndvi:nd,riferimento:+ref.toFixed(3),soglia_gialla:+gial.toFixed(3),minimo_60gg:+min.toFixed(3),livello_pct:lv,
    giorni_alla_soglia:p[6]==='verde'?10+Math.floor(R()*20):3,data_immagine:serie[last][0],motivo:MOT[p[6]],fonte_riferimento:'sfalci documentati (demo)'}};
 });
 var D={aggiornato:new Date().toISOString(),impianti:imp};
 O.getJSON=function(){return Promise.resolve(JSON.parse(JSON.stringify(D)))};
 function tile(i){
  var c=document.createElement('canvas');c.width=c.height=512;var x=c.getContext('2d');
  var g=x.createLinearGradient(0,0,512,512);g.addColorStop(0,'#6b6a4a');g.addColorStop(1,'#59603e');x.fillStyle=g;x.fillRect(0,0,512,512);
  for(var n=0;n<9;n++){x.fillStyle=['#7d7652','#5f6b3c','#8a7c55','#4f5d36','#6e6d48'][n%5];x.globalAlpha=.55;x.beginPath();var a=R()*512,b=R()*512;x.moveTo(a,b);x.lineTo(a+150+R()*200,b+R()*60);x.lineTo(a+120+R()*200,b+160+R()*120);x.lineTo(a-R()*60,b+140);x.fill();}
  x.globalAlpha=1;
  var bb=i.immagine_bbox,pr=function(c){return [(c[0]-bb[0])/(bb[2]-bb[0])*512,(bb[3]-c[1])/(bb[3]-bb[1])*512]};
  var pts=i.geometria.coordinates[0].map(pr);x.save();x.beginPath();pts.forEach(function(p,k){k?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1])});x.clip();
  var gr={rosso:'#3f7d2c',giallo:'#55822f',verde:'#7b8a45'}[i.stato.semaforo];x.fillStyle=gr;x.fillRect(0,0,512,512);
  for(var y=0;y<512;y+=14){x.fillStyle='#1d2a3c';x.fillRect(0,y,512,7);x.fillStyle='#2e3f58';x.fillRect(0,y,512,2);}
  x.restore();
  var im=x.getImageData(0,0,512,512),dd=im.data;for(var p=0;p<dd.length;p+=4){var e=(R()-.5)*18;dd[p]+=e;dd[p+1]+=e;dd[p+2]+=e;}x.putImageData(im,0,0);
  return new Promise(function(r){c.toBlob(function(b){r(URL.createObjectURL(b))},'image/png')});
 }
 var IMG={};
 O.imgURL=function(rel){if(IMG[rel])return IMG[rel];var id=rel.replace(/^.*img\//,'').replace('.png','');var i=imp.find(function(x){return x.id===id});return IMG[rel]=i?tile(i):Promise.resolve(null)};
 O.ready=Promise.resolve(true);
})();
