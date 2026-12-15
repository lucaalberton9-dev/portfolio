/* STATUS demo layer: no sign-in, fictional plants instead of the master register. No real data. */
(function(){
 window.XLSX=window.XLSX||{};
 window.STATUS={ready:Promise.resolve(true),login:function(){},logout:function(){},
  loadMaster:function(){return new Promise(function(r){setTimeout(function(){r({data:null,modified:new Date().toISOString(),by:'Demo',url:null})},400)})}};
 var NAMES=[['Solar Farm Alpha','VENETO',45.30,11.85,'Fotovoltaico a terra',4200],['Campo Beta','VENETO',45.52,12.05,'Fotovoltaico a terra',1450],
  ['Agri-PV Gamma','EMILIA ROMAGNA',44.70,11.30,'Agrivoltaico',2600],['Tracker Delta','LAZIO',41.75,12.80,'Fotovoltaico a terra con tracker',6100],
  ['Tetto Nord','LOMBARDIA',45.55,9.30,'Fotovoltaico su copertura',350],['Tetto Sud','PUGLIA',41.05,16.95,'Fotovoltaico su copertura',420],
  ['Parco Epsilon','PUGLIA',40.95,17.10,'Fotovoltaico a terra',980],['Serra Zeta','PIEMONTE',44.90,7.85,'Fotovoltaico su serra',760],
  ['Campo Eta','LOMBARDIA',45.20,9.60,'Fotovoltaico a terra',1990],['Parco Theta','MARCHE',43.40,13.30,'Fotovoltaico a terra',3100],
  ['Solar Field Iota','CALABRIA',38.95,16.40,'Fotovoltaico a terra',2250],['Tetto Kappa','TOSCANA',43.70,10.80,'Fotovoltaico su copertura',510],
  ['Campo Lambda','SARDEGNA',40.10,9.00,'Fotovoltaico a terra',1800],['Parco Mu','SICILIA',37.60,14.20,'Fotovoltaico a terra',3500],
  ['Tetto Nu','VENETO',45.70,11.50,'Fotovoltaico su copertura',290],['Eolico Xi','BASILICATA',40.60,16.20,'Eolico',9000]];
 var PMS=['M. Rossi','S. Testa','E. Conti'];
 var SERV=[['Manutenzione Ordinaria'],['Manutenzione Verde'],['Lavaggio Moduli'],['Derattizzazione'],['Manutenzione Estintori'],['Manutenzione TVCC'],['Termografia con Drone']];
 var M=['Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno','Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'];
 var s=7,R=function(){s=(s*9301+49297)%233280;return s/233280};
 function clients(){
  return NAMES.map(function(n,k){
   var stato=k===13?['zona_grigia','Zona grigia — contratto O&M non attivato']:k===15?['proposta_non_firmata','Proposta commerciale non firmata']:['',''];
   var c={cliente:n[0],regione:n[1],tipologia:n[4],potenza:n[5],pm:PMS[k%3],pm2:PMS[(k+1)%3],pr:R()<.7?'Previsto':'Non previsto',pr_comment:'',
    stato_cat:stato[0],stato_label:stato[1],stato_dettaglio:stato[0]?'Dato di esempio':'',lat:n[2],lon:n[3],coord_raw:'',geo_precision:'esatta',riga:2+k*8,servizi:[],
    ettari:'',pod:'',referente:'',contratto:stato[0]?'':'O&M Full (demo)',decorrenza:'',corrispettivo:'',tempi:''};
   SERV.forEach(function(sv){
    var r=R(),freq=r<.2?'Non prevista':r<.55?'Semestrale':r<.8?'Annuale':'Quadrimestrale';
    var n=freq==='Semestrale'?2:freq==='Annuale'?1:freq==='Quadrimestrale'?3:0,u=['','',''];
    for(var j=0;j<n;j++){var q=R();u[j]=q<.55?M[Math.min(11,1+j*4+Math.floor(R()*3))]+' '+(1+Math.floor(R()*27)):q<.7?'X DA PROGRAMMARE':'Mese';}
    c.servizi.push({nome:sv[0],previsto:freq==='Non prevista'?'No':'Sì',frequenza:freq,u1:u[0],u2:u[1],u3:u[2],subtec:R()<.5?'Interno':'Subappalto (demo)',contatto:'',note:''});
   });
   c.servizi.push({nome:'Servizio di CCTV e vigilanza',previsto:R()<.5?'Sì':'No',frequenza:'',u1:'',u2:'',u3:'',subtec:'',contatto:'',note:''});
   return c;
  });
 }
 var hook=function(){if(window.STATUS_MASTER){window.STATUS_MASTER.parse=function(){return {clients:clients(),blocks:NAMES.length}}}};
 document.addEventListener('DOMContentLoaded',hook);
 Object.defineProperty(window,'STATUS_MASTER',{configurable:true,set:function(v){Object.defineProperty(window,'STATUS_MASTER',{value:v,writable:true,configurable:true});hook()},get:function(){return undefined}});
})();
