const fs=require('fs'),path=require('path');
const auth={key:'Authorization',value:'Bearer {{token}}'};
const json={key:'Content-Type',value:'application/json'};
const body=o=>({mode:'raw',raw:JSON.stringify(o,null,2),options:{raw:{language:'json'}}});
const modulos=[
 ['Clientes','clientes',{nombre:'Ana Pérez',identificacion:'123456789',telefono:'3001234567'},{telefono:'3009999999'}],
 ['Proveedores','proveedores',{nombre:'Lab Farmacéutico',nit:'900123456',telefono:'6015551234'},{telefono:'6015550000'}],
 ['PQRS','pqrs',{tipo:'peticion',nombre:'Juan Pérez',email:'juan@correo.com',asunto:'Consulta',descripcion:'Estado de mi pedido.'},{estado:'en_proceso'}],
 ['Usuarios','usuarios',{nombre:'Usuario Prueba',email:'prueba@correo.com',password:'123456',rol:'administrador',activo:1},{activo:0}],
 ['Pedidos','pedidos',{cliente:'Ana Pérez',total:45000,metodo_pago:'efectivo',estado:'pending'},{estado:'confirmado'}],
 ['Facturas','facturas',{numero:'F-001',monto:120000,estado:'pendiente'},{estado:'pagada'}],
 ['Cajas','cajas',{nombre:'Caja principal',base_inicial:100000,estado:'abierta'},{estado:'cerrada'}]
];
const req=(name,method,url,headers,b)=>({name,request:{method,header:headers||[auth],url,...(b?{body:body(b)}:{})}});
const guardar=[{listen:'test',script:{type:'text/javascript',exec:["if(pm.response.code===201){pm.collectionVariables.set('id',pm.response.json().data.id)}"]}}];
const login={name:'Login',request:{method:'POST',header:[json],body:body({email:'admin@drogueria.com',password:'password'}),url:'{{baseUrl}}/auth/login'},event:[{listen:'test',script:{type:'text/javascript',exec:["if(pm.response.code===200){pm.collectionVariables.set('token',pm.response.json().token)}"]}}]};
const carpetas=modulos.map(m=>({name:m[0],item:[
  req('Listar','GET','{{baseUrl}}/'+m[1]+'?limit=50'),
  Object.assign(req('Crear','POST','{{baseUrl}}/'+m[1],[json,auth],m[2]),{event:guardar}),
  req('Actualizar','PUT','{{baseUrl}}/'+m[1]+'/{{id}}',[json,auth],m[3]),
  req('Borrar','DELETE','{{baseUrl}}/'+m[1]+'/{{id}}')
]}));
const c={info:{name:'Droguería M&A API - Módulos',description:'Fase 2: clientes, proveedores, PQRS, usuarios, pedidos, facturas, cajas y reportes.',schema:'https://schema.getpostman.com/json/collection/v2.1.0/collection.json'},
variable:[{key:'baseUrl',value:'http://localhost:3001/api/v1'},{key:'token',value:''},{key:'id',value:'1'}],
item:[login,...carpetas,{name:'Reportes',item:[req('Ventas','GET','{{baseUrl}}/reportes/ventas?desde=2026-01-01&hasta=2026-12-31')]}]};
fs.writeFileSync(path.join(__dirname,'Drogueria.modulos.postman_collection.json'),JSON.stringify(c,null,2),'utf8');
console.log('OK: colección generada');