
/* dopo "Aggiorna" la pagina si ricarica con questo segnale: la schermata di aggiornamento compare subito, prima del resto */
try{if(sessionStorage.getItem('imaps_refresh')==='1'){sessionStorage.removeItem('imaps_refresh');window.IMAPS_REFRESH=true;
  document.getElementById('gate').hidden=false;
  /* rosa dei venti come nella schermata iniziale, orientata sul nord dell'impianto che era aperto (salvato da aggiorna.js) */
  var nd=parseFloat(sessionStorage.getItem('imaps_refresh_nord'));sessionStorage.removeItem('imaps_refresh_nord');
  var C=200,P=function(r,a){return [C+r*Math.sin(a*Math.PI/180),C-r*Math.cos(a*Math.PI/180)];},f=function(v){return v.toFixed(1);},t='',k=function(a,c,o){var T=P(140,a),L=P(7,a-90),R=P(7,a+90);return '<path d="M'+f(T[0])+' '+f(T[1])+'L'+f(L[0])+' '+f(L[1])+'L'+C+' '+C+'L'+f(R[0])+' '+f(R[1])+'Z" fill="'+c+'" opacity="'+o+'"/>';};
  for(var a=0;a<360;a+=10){var l=a%90===0?18:a%30===0?11:6,A=P(186,a),B=P(186-l,a);t+='<line x1="'+f(A[0])+'" y1="'+f(A[1])+'" x2="'+f(B[0])+'" y2="'+f(B[1])+'"/>';}
  var lb=[['N',0],['E',90],['S',180],['O',270]].map(function(q){var X=P(158,q[1]);return '<text x="'+f(X[0])+'" y="'+f(X[1])+'" text-anchor="middle" dominant-baseline="central" transform="rotate('+q[1]+' '+f(X[0])+' '+f(X[1])+')" fill="'+(q[0]==='N'?'#17b3e8':'rgba(217,211,243,.6)')+'" font-size="'+(q[0]==='N'?26:20)+'" font-family="Syncopate,Inter,sans-serif">'+q[0]+'</text>';}).join('');
  var r=document.getElementById('gate-rose');r.style.setProperty('--n',(isNaN(nd)?0:nd)+'deg');
  r.innerHTML='<g class="rot" fill="none" stroke="rgba(206,198,245,.4)" stroke-width="1.6"><circle cx="200" cy="200" r="190"/><circle class="ring" cx="200" cy="200" r="120"/><g stroke-width="2">'+t+'</g>'
    +'<g class="needle" stroke="none">'+k(0,'#17b3e8',.95)+k(180,'#cec6f5',.35)+'</g><g stroke="none">'+k(90,'#cec6f5',.18)+k(270,'#cec6f5',.18)+'</g>'
    +'<circle cx="200" cy="200" r="7" fill="#100428" stroke="#17b3e8" stroke-width="2"/><g stroke="none">'+lb+'</g></g>';
  setTimeout(function(){var g=document.getElementById('gate');if(g)g.hidden=true;},25000);}}catch(e){}
