/* Portfolio demo: storage fallback for sandboxed frames, brand-neutral look. Fictional data only. */
(function(){
 function mem(){var d={};return {getItem:function(k){return k in d?d[k]:null},setItem:function(k,v){d[k]=String(v)},removeItem:function(k){delete d[k]},clear:function(){d={}},key:function(i){return Object.keys(d)[i]||null},get length(){return Object.keys(d).length}}}
 ['localStorage','sessionStorage'].forEach(function(n){try{var s=window[n];s.setItem('__t','1');s.removeItem('__t')}catch(e){try{Object.defineProperty(window,n,{value:mem(),configurable:true})}catch(x){}}});
 var st=document.createElement('style');
 st.textContent='img.logo,img.gate-logo,img.brand,img.sp-logo,img.mapmark,.brand>img,.gate-box>img,.brand-divider,.links{display:none!important}';
 (document.head||document.documentElement).appendChild(st);
})();
