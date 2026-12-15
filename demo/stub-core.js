/* DEMO: Microsoft sign-in and SharePoint simulated in memory. Fictional data only. */
(function(){
 var ACC={username:'demo@example.com',name:'Demo User',homeAccountId:'demo',localAccountId:'demo',tenantId:'demo',environment:'demo'};
 function PCA(){}
 PCA.prototype.initialize=function(){return Promise.resolve()};
 PCA.prototype.handleRedirectPromise=function(){return Promise.resolve(null)};
 PCA.prototype.getAllAccounts=function(){return [ACC]};
 PCA.prototype.getActiveAccount=function(){return ACC};
 PCA.prototype.setActiveAccount=function(){};
 PCA.prototype.addEventCallback=function(){};
 var tok=function(){return Promise.resolve({accessToken:'demo',account:ACC,idTokenClaims:{name:ACC.name}})};
 ['loginPopup','loginRedirect','acquireTokenSilent','acquireTokenPopup','acquireTokenRedirect','ssoSilent'].forEach(function(k){PCA.prototype[k]=tok});
 PCA.prototype.logoutPopup=PCA.prototype.logoutRedirect=function(){return Promise.resolve()};
 window.msal={PublicClientApplication:PCA,InteractionRequiredAuthError:Error,BrowserAuthError:Error,EventType:{}};
 var FILES=window.DEMO_FILES||{};var ver={};
 function find(path){path=decodeURIComponent(path);for(var k in FILES){if(path.indexOf(k)>=0)return k}return null}
 function J(o,st,h){return new Response(o==null?null:(typeof o==='string'?o:JSON.stringify(o)),{status:st||200,headers:Object.assign({'Content-Type':'application/json',ETag:'"e1"'},h||{})})}
 var of=window.fetch.bind(window);
 window.fetch=function(u,opt){
  u=String(u&&u.url||u);opt=opt||{};var m=(opt.method||'GET').toUpperCase();
  if(u.indexOf('graph.microsoft.com')<0)return (window.DEMO_FETCH&&window.DEMO_FETCH(u,opt))||of(u,opt);
  var p=u.split('/v1.0')[1]||'';
  return new Promise(function(res){setTimeout(function(){res(route(p,m,opt))},60)});
 };
 function route(p,m,opt){
  if(window.DEMO_ROUTE){var r=window.DEMO_ROUTE(p,m,opt);if(r)return r}
  if(/^\/me\b/.test(p))return J({displayName:'Demo User',mail:'demo@example.com',userPrincipalName:'demo@example.com'});
  if(/^\/sites\/[^/]+:/.test(p))return J({id:'demo-site'});
  var k=find(p);
  if(k){
   var e='"v'+(ver[k]||1)+'"';
   if(m==='PUT'){ver[k]=(ver[k]||1)+1;try{FILES[k]=JSON.parse(opt.body)}catch(x){FILES[k]=opt.body}return J({id:'f',eTag:'"v'+ver[k]+'"',name:k},200)}
   if(/:\/content/.test(p)){var v=FILES[k];return typeof v==='function'?v():J(v,200,{ETag:e})}
   return J({id:'f-'+k,eTag:e,name:k,size:1000,lastModifiedDateTime:new Date().toISOString(),file:{}},200,{ETag:e});
  }
  if(/children/.test(p))return J({value:[]});
  return J({error:{code:'itemNotFound',message:'demo'}},404);
 }
})();
