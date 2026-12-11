/* ============================================================================
   Droguería M&A · Frontend
   Base: http://localhost:3001/api/v1
   Token JWT en localStorage con la clave "drog_token".
   ========================================================================== */

'use strict';

const BASE = 'http://localhost:3001/api/v1';
const CLAVE_TOKEN = 'drog_token';

const $ = (id) => document.getElementById(id);

let usuario = null;
let carrito = [];

/* --------------------------------------------------------------- utilidades */

function esc(valor) {
  return String(valor === null || valor === undefined ? '' : valor)
    .replace(/[&<>"']/g, (c) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[c]));
}

function money(valor) {
  const n = Number(valor || 0);
  return '$' + n.toLocaleString('es-CO', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  });
}

function fecha(valor) {
  if (!valor) return '—';
  const s = String(valor);
  return s.indexOf('T') >= 0 ? s.slice(0, 16).replace('T', ' ') : s.slice(0, 10);
}

function badge(valor) {
  const s = String(valor === null || valor === undefined ? '' : valor);
  if (!s) return '—';
  return '<span class="badge ' + esc(s) + '">' + esc(s.split('_').join(' ')) + '</span>';
}

function nombreRol(rol) {
  const mapa = {
    administrador: 'Administrador',
    farmaceutico: 'Farmacéutico',
    proveedor: 'Proveedor',
    cliente: 'Cliente'
  };
  return mapa[rol] || rol || '';
}

function descripcionRol(rol) {
  const mapa = {
    administrador: 'Administrador: acceso total, incluida la gestión de usuarios y roles.',
    farmaceutico: 'Farmacéutico: operación completa de la droguería, sin gestión de usuarios.',
    proveedor: 'Proveedor: consulta de productos y precios en modo lectura.',
    cliente: 'Cliente: compra en línea, revisa tus pedidos y gestiona tus PQRS.'
  };
  return mapa[rol] || '';
}

let toastTimer = null;
function toast(tipo, texto) {
  const caja = $('toast');
  const icono = tipo === 'ok' ? '✓ ' : tipo === 'err' ? '✕ ' : '';
  caja.textContent = icono + texto;
  caja.className = 'toast ' + (tipo === 'ok' ? 'ok' : tipo === 'err' ? 'err' : '');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => caja.classList.add('oculto'), 4500);
}

function mensajeAuth(texto, ok) {
  const caja = $('auth-msg');
  if (!texto) {
    caja.textContent = '';
    caja.classList.add('oculto');
    return;
  }
  caja.textContent = texto;
  caja.className = 'mensaje' + (ok ? ' ok' : '');
}

/* -------------------------------------------------------------------- API */

async function api(ruta, opciones) {
  opciones = opciones || {};

  const cabeceras = {};
  if (opciones.body) cabeceras['Content-Type'] = 'application/json';

  const token = localStorage.getItem(CLAVE_TOKEN);
  if (token) cabeceras.Authorization = 'Bearer ' + token;

  let respuesta;
  try {
    respuesta = await fetch(BASE + ruta, {
      method: opciones.method || 'GET',
      body: opciones.body,
      headers: cabeceras
    });
  } catch (e) {
    throw new Error('No se pudo conectar con la API. Verifica que esté encendida en el puerto 3001.');
  }

  let json = {};
  try {
    json = await respuesta.json();
  } catch (e) {
    json = {};
  }

  if (
    respuesta.status === 401 &&
    token &&
    ruta.indexOf('/auth/login') !== 0 &&
    ruta.indexOf('/auth/register') !== 0
  ) {
    limpiarSesion();
    throw new Error(json.message || 'Tu sesión expiró. Inicia sesión de nuevo.');
  }

  if (!respuesta.ok) {
    throw new Error(json.message || ('Error HTTP ' + respuesta.status));
  }

  return json;
}

/* ------------------------------------------------------------------ vistas */

function mostrarVista(cual) {
  ['landing', 'auth', 'app'].forEach((v) => {
    $('vista-' + v).classList.toggle('oculto', v !== cual);
  });
  window.scrollTo(0, 0);
}

function mostrarTab(cual) {
  $('tab-login').classList.toggle('activo', cual === 'login');
  $('tab-registro').classList.toggle('activo', cual === 'registro');
  $('form-login').classList.toggle('oculto', cual !== 'login');
  $('form-registro').classList.toggle('oculto', cual !== 'registro');
  mensajeAuth('');
}

/* ------------------------------------------------------------ autenticación */

async function entrar(evento) {
  evento.preventDefault();

  const boton = evento.target.querySelector('button[type="submit"]');
  const email = $('login-email').value.trim();
  const password = $('login-password').value;

  if (!email || !password) {
    mensajeAuth('Escribe tu correo y tu contraseña.');
    return;
  }

  boton.disabled = true;

  try {
    const j = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: email, password: password })
    });

    localStorage.setItem(CLAVE_TOKEN, j.token);
    usuario = j.usuario;
    evento.target.reset();
    mensajeAuth('');
    renderApp();
    toast('ok', 'Bienvenido, ' + usuario.nombre + '.');
  } catch (e) {
    mensajeAuth(e.message);
  } finally {
    boton.disabled = false;
  }
}

async function registrarse(evento) {
  evento.preventDefault();

  const boton = evento.target.querySelector('button[type="submit"]');
  const nombre = $('registro-nombre').value.trim();
  const email = $('registro-email').value.trim();
  const password = $('registro-password').value;

  if (!nombre || !email || password.length < 6) {
    mensajeAuth('Completa los datos. La contraseña debe tener al menos 6 caracteres.');
    return;
  }

  boton.disabled = true;

  try {
    const j = await api('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ nombre: nombre, email: email, password: password })
    });

    localStorage.setItem(CLAVE_TOKEN, j.token);
    usuario = j.usuario;
    evento.target.reset();
    mensajeAuth('');
    renderApp();
    toast('ok', 'Cuenta creada. Bienvenido, ' + usuario.nombre + '.');
  } catch (e) {
    mensajeAuth(e.message);
  } finally {
    boton.disabled = false;
  }
}

function salir() {
  limpiarSesion();
  toast('ok', 'Sesión cerrada.');
}

function limpiarSesion() {
  localStorage.removeItem(CLAVE_TOKEN);
  usuario = null;
  carrito = [];
  mostrarVista('landing');
}

async function restaurarSesion() {
  const token = localStorage.getItem(CLAVE_TOKEN);
  if (!token) {
    mostrarVista('landing');
    return;
  }

  try {
    const j = await api('/auth/me');
    usuario = j.usuario;
    renderApp();
  } catch (e) {
    limpiarSesion();
    toast('err', 'Tu sesión expiró. Inicia sesión de nuevo.');
  }
}

/* --------------------------------------------------------------- navegación */

const MENUS = {
  administrador: [
    ['inicio', 'Inicio', '🏠'],
    ['productos', 'Productos', '💊'],
    ['usuarios', 'Usuarios', '👥'],
    ['pedidos', 'Pedidos', '🧾'],
    ['pqrs', 'PQRS', '📩'],
    ['clientes', 'Clientes', '🙋'],
    ['proveedores', 'Proveedores', '🚚'],
    ['facturas', 'Facturas', '📄'],
    ['cajas', 'Cajas', '💵'],
    ['reportes', 'Reportes', '📊']
  ],
  farmaceutico: [
    ['inicio', 'Inicio', '🏠'],
    ['productos', 'Productos', '💊'],
    ['pedidos', 'Pedidos', '🧾'],
    ['pqrs', 'PQRS', '📩'],
    ['clientes', 'Clientes', '🙋'],
    ['proveedores', 'Proveedores', '🚚'],
    ['facturas', 'Facturas', '📄'],
    ['cajas', 'Cajas', '💵'],
    ['reportes', 'Reportes', '📊']
  ],
  cliente: [
    ['inicio', 'Inicio', '🏠'],
    ['catalogo', 'Catálogo', '💊'],
    ['mis-pedidos', 'Mis pedidos', '🧾'],
    ['mis-pqrs', 'Mis PQRS', '📩']
  ],
  proveedor: [
    ['inicio', 'Inicio', '🏠'],
    ['catalogo', 'Catálogo', '💊']
  ]
};

function renderApp() {
  $('user-nombre').textContent = usuario.nombre;
  $('user-rol').textContent = nombreRol(usuario.rol);
  renderMenu();
  mostrarVista('app');
  ir('inicio');
}

function renderMenu() {
  const items = MENUS[usuario.rol] || [];
  $('menu').innerHTML = items.map((i) =>
    '<button type="button" data-panel="' + i[0] + '">' +
      '<span>' + i[2] + '</span>' + esc(i[1]) +
    '</button>'
  ).join('');
}

function ir(panel) {
  const botones = document.querySelectorAll('#menu button[data-panel]');
  for (let i = 0; i < botones.length; i++) {
    botones[i].classList.toggle('activo', botones[i].getAttribute('data-panel') === panel);
  }

  $('contenido').innerHTML = '<p class="carrito-vacio" style="padding:10px 0">Cargando…</p>';

  if (panel === 'inicio') return panelInicio();
  if (panel === 'catalogo') return panelCatalogo(usuario.rol === 'proveedor');
  if (panel === 'mis-pedidos') return panelMisPedidos();
  if (panel === 'mis-pqrs') return panelMisPqrs();
  if (panel === 'pedidos') return panelPedidos();
  if (panel === 'reportes') return panelReportes();
  if (MODULOS[panel]) return panelCrud(panel);

  $('contenido').innerHTML = '<p class="carrito-vacio">Módulo no disponible.</p>';
}

/* -------------------------------------------------------------- definiciones */

const MODULOS = {
  productos: {
    titulo: 'Productos',
    singular: 'producto',
    ruta: '/productos',
    nota: 'Inventario y precios. El administrador y el farmacéutico pueden modificarlos.',
    columnas: [
      ['id', 'ID'],
      ['nombre', 'Nombre'],
      ['categoria', 'Categoría'],
      ['precio', 'Precio', money],
      ['stock', 'Stock']
    ],
    campos: [
      { k: 'nombre', l: 'Nombre', req: true },
      { k: 'codigo_barras', l: 'Código de barras' },
      { k: 'categoria', l: 'Categoría' },
      { k: 'precio', l: 'Precio', t: 'number', step: '0.01', req: true },
      { k: 'precio_caja', l: 'Precio por caja', t: 'number', step: '0.01' },
      { k: 'unidades_por_caja', l: 'Unidades por caja', t: 'number', step: '1' },
      { k: 'stock', l: 'Stock', t: 'number', step: '1', req: true },
      { k: 'proveedor_id', l: 'ID proveedor', t: 'number', step: '1' },
      { k: 'fecha_vencimiento', l: 'Fecha de vencimiento', t: 'date' },
      { k: 'ubicacion', l: 'Ubicación' },
      { k: 'descripcion', l: 'Descripción', t: 'textarea', ancho: true }
    ]
  },
  clientes: {
    titulo: 'Clientes',
    singular: 'cliente',
    ruta: '/clientes',
    nota: 'Registro de clientes de la droguería.',
    columnas: [
      ['id', 'ID'],
      ['nombre', 'Nombre'],
      ['identificacion', 'Identificación'],
      ['telefono', 'Teléfono'],
      ['email', 'Correo']
    ],
    campos: [
      { k: 'nombre', l: 'Nombre', req: true },
      { k: 'identificacion', l: 'Identificación' },
      { k: 'telefono', l: 'Teléfono' },
      { k: 'email', l: 'Correo', t: 'email' },
      { k: 'direccion', l: 'Dirección', ancho: true }
    ]
  },
  proveedores: {
    titulo: 'Proveedores',
    singular: 'proveedor',
    ruta: '/proveedores',
    nota: 'Empresas que abastecen la droguería.',
    columnas: [
      ['id', 'ID'],
      ['nombre', 'Nombre'],
      ['nit', 'NIT'],
      ['telefono', 'Teléfono'],
      ['email', 'Correo']
    ],
    campos: [
      { k: 'nombre', l: 'Nombre', req: true },
      { k: 'nit', l: 'NIT' },
      { k: 'telefono', l: 'Teléfono' },
      { k: 'email', l: 'Correo', t: 'email' },
      { k: 'direccion', l: 'Dirección', ancho: true }
    ]
  },
  facturas: {
    titulo: 'Facturas de proveedor',
    singular: 'factura',
    ruta: '/facturas',
    nota: 'Cuentas por pagar a proveedores.',
    columnas: [
      ['id', 'ID'],
      ['numero', 'Número'],
      ['fecha', 'Fecha', fecha],
      ['monto', 'Monto', money],
      ['estado', 'Estado', badge]
    ],
    campos: [
      { k: 'numero', l: 'Número de factura', req: true },
      { k: 'proveedor_id', l: 'ID proveedor', t: 'number', step: '1', req: true },
      { k: 'fecha', l: 'Fecha', t: 'date' },
      { k: 'monto', l: 'Monto', t: 'number', step: '0.01', req: true },
      { k: 'estado', l: 'Estado', t: 'select', opciones: [['pendiente', 'Pendiente'], ['pagada', 'Pagada']] },
      { k: 'fecha_pago', l: 'Fecha de pago', t: 'date' },
      { k: 'notas', l: 'Notas', t: 'textarea', ancho: true }
    ]
  },
  cajas: {
    titulo: 'Cajas',
    singular: 'caja',
    ruta: '/cajas',
    nota: 'Apertura y cierre de caja.',
    columnas: [
      ['id', 'ID'],
      ['nombre', 'Nombre'],
      ['base_inicial', 'Base', money],
      ['estado', 'Estado', badge]
    ],
    campos: [
      { k: 'nombre', l: 'Nombre', req: true },
      { k: 'base_inicial', l: 'Base inicial', t: 'number', step: '0.01', req: true },
      { k: 'usuario_id', l: 'ID usuario', t: 'number', step: '1' },
      { k: 'efectivo_contado', l: 'Efectivo contado', t: 'number', step: '0.01' },
      { k: 'nequi_contado', l: 'Nequi contado', t: 'number', step: '0.01' },
      { k: 'estado', l: 'Estado', t: 'select', opciones: [['abierta', 'Abierta'], ['cerrada', 'Cerrada']] },
      { k: 'observaciones', l: 'Observaciones', t: 'textarea', ancho: true }
    ]
  },
  pqrs: {
    titulo: 'PQRS',
    singular: 'PQRS',
    ruta: '/pqrs',
    nota: 'Peticiones, quejas, reclamos y sugerencias de los clientes.',
    columnas: [
      ['id', 'ID'],
      ['fecha_registro', 'Fecha', fecha],
      ['tipo', 'Tipo'],
      ['nombre', 'Cliente'],
      ['asunto', 'Asunto'],
      ['estado', 'Estado', badge]
    ],
    campos: [
      { k: 'tipo', l: 'Tipo', t: 'select', opciones: [['peticion', 'Petición'], ['queja', 'Queja'], ['reclamo', 'Reclamo'], ['sugerencia', 'Sugerencia']] },
      { k: 'nombre', l: 'Nombre', req: true },
      { k: 'email', l: 'Correo', t: 'email' },
      { k: 'telefono', l: 'Teléfono' },
      { k: 'asunto', l: 'Asunto', req: true },
      { k: 'estado', l: 'Estado', t: 'select', opciones: [['pendiente', 'Pendiente'], ['en_proceso', 'En proceso'], ['resuelto', 'Resuelto']] },
      { k: 'descripcion', l: 'Descripción', t: 'textarea', req: true, ancho: true },
      { k: 'respuesta', l: 'Respuesta', t: 'textarea', ancho: true }
    ]
  },
  usuarios: {
    titulo: 'Usuarios',
    singular: 'usuario',
    ruta: '/usuarios',
    nota: 'Solo el administrador crea cuentas y asigna roles.',
    columnas: [
      ['id', 'ID'],
      ['nombre', 'Nombre'],
      ['email', 'Correo'],
      ['rol', 'Rol', (v) => esc(nombreRol(v))],
      ['activo', 'Activo', (v) => (Number(v) === 1
        ? '<span class="badge entregado">Activo</span>'
        : '<span class="badge cancelado">Inactivo</span>')]
    ],
    campos: [
      { k: 'nombre', l: 'Nombre', req: true },
      { k: 'email', l: 'Correo', t: 'email', req: true },
      { k: 'password', l: 'Contraseña (mín. 6, vacía al editar) ', t: 'password' },
      {
        k: 'rol',
        l: 'Rol',
        t: 'select',
        req: true,
        opciones: [
          ['cliente', 'Cliente'],
          ['farmaceutico', 'Farmacéutico'],
          ['proveedor', 'Proveedor'],
          ['administrador', 'Administrador']
        ]
      },
      { k: 'activo', l: 'Estado', t: 'select', opciones: [['1', 'Activo'], ['0', 'Inactivo']] }
    ]
  }
};

/* ------------------------------------------------------------------ inicio */

function panelInicio() {
  const rol = usuario.rol;
  let acciones;

  if (rol === 'cliente') {
    acciones = [
      ['catalogo', '💊', 'Catálogo', 'Consulta productos y arma tu pedido.'],
      ['mis-pedidos', '🧾', 'Mis pedidos', 'Revisa el estado de tus compras.'],
      ['mis-pqrs', '📩', 'Mis PQRS', 'Crea y sigue tus solicitudes.']
    ];
  } else if (rol === 'proveedor') {
    acciones = [
      ['catalogo', '💊', 'Catálogo', 'Productos y precios en modo lectura.']
    ];
  } else {
    acciones = [
      ['productos', '💊', 'Productos', 'Inventario y precios.'],
      ['pedidos', '🧾', 'Pedidos', 'Confirma, envía o cancela pedidos.'],
      ['pqrs', '📩', 'PQRS', 'Atiende las solicitudes de los clientes.']
    ];
    if (rol === 'administrador') {
      acciones.push(['usuarios', '👥', 'Usuarios', 'Crea cuentas y asigna roles.']);
    }
  }

  $('contenido').innerHTML =
    '<div class="tarjeta" style="margin-bottom:20px">' +
      '<h2 style="margin:0 0 6px">Hola, ' + esc(usuario.nombre) + ' 👋</h2>' +
      '<p style="margin:0;color:#64748b">' + esc(descripcionRol(rol)) + '</p>' +
    '</div>' +
    '<div class="tarjetas">' +
      acciones.map((a) =>
        '<article class="tarjeta accion" data-panel="' + a[0] + '">' +
          '<strong>' + a[1] + '</strong>' +
          '<span style="display:block;font-weight:700;margin:6px 0 4px">' + esc(a[2]) + '</span>' +
          '<small>' + esc(a[3]) + '</small>' +
        '</article>'
      ).join('') +
    '</div>';

  const tarjetas = $('contenido').querySelectorAll('[data-panel]');
  for (let i = 0; i < tarjetas.length; i++) {
    tarjetas[i].addEventListener('click', function () {
      ir(this.getAttribute('data-panel'));
    });
  }
}

/* ------------------------------------------------------------------- CRUD */

function esAdmin() {
  return Boolean(usuario && usuario.rol === 'administrador');
}

function panelCrud(key) {
  const m = MODULOS[key];
  if (!m) return;

  $('contenido').innerHTML =
    '<div class="titulo-panel">' +
      '<div><h2>' + esc(m.titulo) + '</h2><p>' + esc(m.nota || '') + '</p></div>' +
      '<button type="button" class="btn btn-primario" id="btn-nuevo">+ Nuevo</button>' +
    '</div>' +
    '<div id="form-caja"></div>' +
    '<div class="barra-busqueda">' +
      '<input id="buscar" placeholder="Buscar…">' +
      '<button type="button" class="btn btn-borde" id="btn-refrescar">Actualizar</button>' +
    '</div>' +
    '<p id="crud-info" class="carrito-vacio"></p>' +
    '<div id="tabla" class="tabla-caja"><p class="carrito-vacio" style="padding:16px">Cargando…</p></div>';

  $('btn-nuevo').addEventListener('click', () => abrirFormulario(key));
  $('btn-refrescar').addEventListener('click', () => cargarTabla(key));
  $('buscar').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      cargarTabla(key);
    }
  });

  cargarTabla(key);
}

function campoHTML(campo, valor) {
  const id = 'crud-' + campo.k;
  const valorTexto = valor === null || valor === undefined ? '' : String(valor);
  const requerido = campo.req ? ' required' : '';
  const clase = 'campo' + (campo.ancho ? ' ancho' : '');
  const etiqueta = '<span>' + esc(campo.l) + (campo.req ? ' *' : '') + '</span>';

  if (campo.t === 'textarea') {
    return '<label class="' + clase + '">' + etiqueta +
      '<textarea id="' + id + '"' + requerido + '>' + esc(valorTexto) + '</textarea></label>';
  }

  if (campo.t === 'select') {
    const opciones = (campo.opciones || []).map((o) => {
      const v = Array.isArray(o) ? o[0] : o;
      const l = Array.isArray(o) ? o[1] : o;
      return '<option value="' + esc(v) + '"' +
        (String(v) === valorTexto ? ' selected' : '') + '>' + esc(l) + '</option>';
    }).join('');

    return '<label class="' + clase + '">' + etiqueta +
      '<select id="' + id + '"' + requerido + '>' + opciones + '</select></label>';
  }

  return '<label class="' + clase + '">' + etiqueta +
    '<input id="' + id + '" type="' + (campo.t || 'text') + '" step="' + (campo.step || '') +
    '" value="' + esc(valorTexto) + '"' + requerido + '></label>';
}

function abrirFormulario(key, datos) {
  const m = MODULOS[key];
  const editando = Boolean(datos && datos.id);
  const campos = m.campos.map((c) => campoHTML(c, datos ? datos[c.k] : '')).join('');

  $('form-caja').innerHTML =
    '<form class="formulario-crud" id="form-crud">' +
      '<h3>' + (editando ? 'Editar ' : 'Nuevo ') + esc(m.singular || m.titulo) +
        (editando ? ' <span style="color:#64748b;font-weight:400">#' + esc(datos.id) + '</span>' : '') +
      '</h3>' +
      '<input type="hidden" id="crud-id" value="' + (editando ? esc(datos.id) : '') + '">' +
      '<div class="campos-grid">' + campos + '</div>' +
      '<div class="acciones-form">' +
        '<button type="submit" class="btn btn-primario">Guardar</button>' +
        '<button type="button" class="btn btn-ghost" id="btn-cancelar">Cancelar</button>' +
      '</div>' +
    '</form>';

  $('btn-cancelar').addEventListener('click', () => {
    $('form-caja').innerHTML = '';
  });

  $('form-crud').addEventListener('submit', (e) => guardarCrud(e, key));

  const primero = $('form-crud').querySelector('input:not([type="hidden"]), select, textarea');
  if (primero) primero.focus();
}

async function guardarCrud(evento, key) {
  evento.preventDefault();

  const m = MODULOS[key];
  const id = $('crud-id').value;
  const cuerpo = {};

  for (const campo of m.campos) {
    const elemento = $('crud-' + campo.k);
    if (!elemento) continue;

    let valor = elemento.value.trim();

    if (valor === '') {
      if (campo.req) {
        toast('err', 'El campo "' + campo.l + '" es obligatorio.');
        return;
      }
      continue;
    }

    if (campo.t === 'number') valor = Number(valor);
    cuerpo[campo.k] = valor;
  }

  if (key === 'usuarios' && !id && !cuerpo.password) {
    toast('err', 'La contraseña es obligatoria para crear un usuario.');
    return;
  }

  if (key === 'usuarios' && cuerpo.password && String(cuerpo.password).length < 6) {
    toast('err', 'La contraseña debe tener al menos 6 caracteres.');
    return;
  }

  const boton = evento.target.querySelector('button[type="submit"]');
  boton.disabled = true;

  try {
    if (id) {
      await api(m.ruta + '/' + id, { method: 'PUT', body: JSON.stringify(cuerpo) });
      toast('ok', 'Registro actualizado.');
    } else {
      await api(m.ruta, { method: 'POST', body: JSON.stringify(cuerpo) });
      toast('ok', 'Registro creado.');
    }

    $('form-caja').innerHTML = '';
    cargarTabla(key);
  } catch (e) {
    toast('err', e.message);
  } finally {
    boton.disabled = false;
  }
}

function celda(fila, columna) {
  const valor = fila[columna[0]];
  const formato = columna[2];

  if (typeof formato === 'function') return formato(valor, fila);
  if (valor === null || valor === undefined || valor === '') {
    return '<span style="color:#94a3b8">—</span>';
  }
  return esc(valor);
}

async function cargarTabla(key) {
  const m = MODULOS[key];
  const contenedor = $('tabla');
  if (!contenedor) return;

  const buscar = $('buscar') ? $('buscar').value.trim() : '';
  const params = new URLSearchParams({ limit: '50' });
  if (buscar) params.set('search', buscar);

  contenedor.innerHTML = '<p class="carrito-vacio" style="padding:16px">Cargando…</p>';

  try {
    const j = await api(m.ruta + '?' + params.toString());
    if (!document.contains(contenedor)) return;

    if ($('crud-info')) {
      $('crud-info').textContent = j.pagination.total + ' registro(s).';
    }

    if (!j.data.length) {
      contenedor.innerHTML = '<p class="carrito-vacio" style="padding:16px">No hay registros.</p>';
      return;
    }

    const cabecera = m.columnas.map((c) => '<th>' + esc(c[1]) + '</th>').join('') + '<th>Acciones</th>';

    const filas = j.data.map((fila) => {
      const celdas = m.columnas.map((c) => '<td>' + celda(fila, c) + '</td>').join('');
      const borrar = esAdmin()
        ? '<button type="button" class="btn-mini peligro" data-borrar="' + fila.id + '">Borrar</button>'
        : '';
      return '<tr>' + celdas +
        '<td><div class="acciones-fila">' +
          '<button type="button" class="btn-mini" data-editar="' + fila.id + '">Editar</button>' +
          borrar +
        '</div></td></tr>';
    }).join('');

    contenedor.innerHTML = '<table><thead><tr>' + cabecera + '</tr></thead><tbody>' + filas + '</tbody></table>';

    const editar = contenedor.querySelectorAll('[data-editar]');
    for (let i = 0; i < editar.length; i++) {
      editar[i].addEventListener('click', async function () {
        try {
          const r = await api(m.ruta + '/' + this.getAttribute('data-editar'));
          abrirFormulario(key, r.data);
        } catch (e) {
          toast('err', e.message);
        }
      });
    }

    const borrar = contenedor.querySelectorAll('[data-borrar]');
    for (let i = 0; i < borrar.length; i++) {
      borrar[i].addEventListener('click', async function () {
        const id = this.getAttribute('data-borrar');
        if (!confirm('¿Eliminar el registro #' + id + ' de ' + m.titulo + '?')) return;

        try {
          await api(m.ruta + '/' + id, { method: 'DELETE' });
          toast('ok', 'Registro eliminado.');
          cargarTabla(key);
        } catch (e) {
          toast('err', e.message);
        }
      });
    }
  } catch (e) {
    contenedor.innerHTML = '';
    toast('err', e.message);
  }
}

/* ---------------------------------------------------------------- catálogo */

async function panelCatalogo(soloLectura) {
  $('contenido').innerHTML =
    '<div class="titulo-panel">' +
      '<div><h2>Catálogo</h2><p>' +
        (soloLectura
          ? 'Consulta de productos y precios (solo lectura).'
          : 'Agrega productos al carrito y confirma tu pedido.') +
      '</p></div>' +
    '</div>' +
    '<div class="catalogo-layout">' +
      '<div>' +
        '<div class="barra-busqueda">' +
          '<input id="buscar-prod" placeholder="Buscar producto…">' +
          '<button type="button" class="btn btn-borde" id="btn-buscar-prod">Buscar</button>' +
        '</div>' +
        '<div id="grid-prod" class="grid-productos"></div>' +
      '</div>' +
      (soloLectura ? '' : '<aside class="carrito" id="carrito"></aside>') +
    '</div>';

  $('btn-buscar-prod').addEventListener('click', () => cargarProductos(soloLectura));
  $('buscar-prod').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      cargarProductos(soloLectura);
    }
  });

  await cargarProductos(soloLectura);
  if (!soloLectura) renderCarrito();
}

async function cargarProductos(soloLectura) {
  const grid = $('grid-prod');
  if (!grid) return;

  const buscar = $('buscar-prod').value.trim();
  const params = new URLSearchParams({ limit: '50' });
  if (buscar) params.set('search', buscar);

  grid.innerHTML = '<p class="carrito-vacio">Cargando productos…</p>';

  try {
    const j = await api('/productos?' + params.toString());
    if (!document.contains(grid)) return;

    if (!j.data.length) {
      grid.innerHTML = '<p class="carrito-vacio">No se encontraron productos.</p>';
      return;
    }

    grid.innerHTML = j.data.map((p) => {
      const stock = Number(p.stock) || 0;
      const boton = soloLectura
        ? ''
        : '<button type="button" class="btn btn-primario btn-ancho" data-agregar="' + p.id + '"' +
          (stock <= 0 ? ' disabled' : '') + '>Agregar al carrito</button>';

      return '<article class="producto-card">' +
        '<span class="producto-categoria">' + esc(p.categoria || 'General') + '</span>' +
        '<h3>' + esc(p.nombre) + '</h3>' +
        '<div class="producto-precio">' + money(p.precio) + '</div>' +
        '<div class="producto-stock">' + (stock > 0 ? 'Disponible: ' + stock : 'Agotado') + '</div>' +
        boton +
      '</article>';
    }).join('');

    if (!soloLectura) {
      const botones = grid.querySelectorAll('[data-agregar]');
      for (let i = 0; i < botones.length; i++) {
        const id = Number(botones[i].getAttribute('data-agregar'));
        const producto = j.data.filter((p) => Number(p.id) === id)[0];
        botones[i].addEventListener('click', () => agregarAlCarrito(producto));
      }
    }
  } catch (e) {
    grid.innerHTML = '';
    toast('err', e.message);
  }
}

function agregarAlCarrito(producto) {
  const stock = Number(producto.stock) || 0;
  const existente = carrito.filter((i) => i.id === Number(producto.id))[0];

  if (existente) {
    if (existente.cantidad + 1 > stock) {
      toast('err', 'No hay más stock de ' + producto.nombre + '.');
      return;
    }
    existente.cantidad += 1;
  } else {
    if (stock < 1) {
      toast('err', 'Producto agotado.');
      return;
    }
    carrito.push({
      id: Number(producto.id),
      nombre: producto.nombre,
      precio: Number(producto.precio) || 0,
      stock: stock,
      cantidad: 1
    });
  }

  renderCarrito();
  toast('ok', producto.nombre + ' agregado al carrito.');
}

function renderCarrito() {
  const caja = $('carrito');
  if (!caja) return;

  if (!carrito.length) {
    caja.innerHTML = '<h3>Carrito</h3><p class="carrito-vacio">Tu carrito está vacío.</p>';
    return;
  }

  const total = carrito.reduce((suma, i) => suma + i.precio * i.cantidad, 0);

  caja.innerHTML =
    '<h3>Carrito</h3>' +
    carrito.map((i) =>
      '<div class="carrito-item">' +
        '<div><strong>' + esc(i.nombre) + '</strong>' +
          '<small>' + money(i.precio) + ' c/u</small></div>' +
        '<div class="carrito-cantidad">' +
          '<button type="button" data-menos="' + i.id + '">−</button>' +
          '<span>' + i.cantidad + '</span>' +
          '<button type="button" data-mas="' + i.id + '">+</button>' +
          '<button type="button" data-quitar="' + i.id + '" title="Quitar">✕</button>' +
        '</div>' +
      '</div>'
    ).join('') +
    '<div class="carrito-total"><span>Total</span><strong>' + money(total) + '</strong></div>' +
    '<button type="button" class="btn btn-primario btn-ancho" id="btn-pedido">Confirmar pedido</button>' +
    '<p class="nota">El pedido queda en estado <strong>pendiente</strong> hasta que la droguería lo confirme.</p>';

  caja.querySelectorAll('[data-mas]').forEach((b) => {
    b.addEventListener('click', () => cambiarCantidad(b.getAttribute('data-mas'), 1));
  });
  caja.querySelectorAll('[data-menos]').forEach((b) => {
    b.addEventListener('click', () => cambiarCantidad(b.getAttribute('data-menos'), -1));
  });
  caja.querySelectorAll('[data-quitar]').forEach((b) => {
    b.addEventListener('click', () => {
      carrito = carrito.filter((i) => i.id !== Number(b.getAttribute('data-quitar')));
      renderCarrito();
    });
  });

  $('btn-pedido').addEventListener('click', confirmarPedido);
}

function cambiarCantidad(id, delta) {
  const item = carrito.filter((i) => i.id === Number(id))[0];
  if (!item) return;

  const nueva = item.cantidad + delta;

  if (nueva < 1) {
    carrito = carrito.filter((i) => i.id !== Number(id));
    renderCarrito();
    return;
  }

  if (nueva > item.stock) {
    toast('err', 'No hay más stock de ' + item.nombre + '.');
    return;
  }

  item.cantidad = nueva;
  renderCarrito();
}

async function confirmarPedido() {
  if (!carrito.length) return;

  const boton = $('btn-pedido');
  boton.disabled = true;

  const cuerpo = {
    metodo_pago: 'efectivo',
    items: carrito.map((i) => ({
      producto_id: i.id,
      cantidad: i.cantidad,
      presentacion: 'unidad'
    }))
  };

  try {
    const j = await api('/pedidos', { method: 'POST', body: JSON.stringify(cuerpo) });
    carrito = [];
    toast('ok', 'Pedido #' + j.data.id + ' creado por ' + money(j.data.total) + '.');
    ir('mis-pedidos');
  } catch (e) {
    toast('err', e.message);
    boton.disabled = false;
  }
}

/* --------------------------------------------------------------- mis pedidos */

const ESTADOS_PEDIDO = [
  ['pending', 'Pendiente'],
  ['confirmado', 'Confirmado'],
  ['enviado', 'Enviado'],
  ['entregado', 'Entregado'],
  ['cancelado', 'Cancelado']
];

function opcionesEstado(actual) {
  return ESTADOS_PEDIDO.map((e) =>
    '<option value="' + e[0] + '"' + (e[0] === actual ? ' selected' : '') + '>' + e[1] + '</option>'
  ).join('');
}

function tablaDetalle(detalle) {
  if (!detalle || !detalle.length) {
    return '<p class="carrito-vacio">Sin líneas de detalle.</p>';
  }

  return '<div class="tabla-caja"><table>' +
    '<thead><tr><th>Producto</th><th>Cantidad</th><th>Presentación</th><th>Unidades</th><th>Precio unit.</th><th>Subtotal</th></tr></thead>' +
    '<tbody>' +
    detalle.map((d) =>
      '<tr>' +
        '<td>' + esc(d.producto_nombre || ('Producto ' + d.producto_id)) + '</td>' +
        '<td>' + d.cantidad + '</td>' +
        '<td>' + esc(d.presentacion) + '</td>' +
        '<td>' + d.unidades + '</td>' +
        '<td>' + money(d.precio_unitario) + '</td>' +
        '<td>' + money(d.subtotal) + '</td>' +
      '</tr>'
    ).join('') +
    '</tbody></table></div>';
}

async function mostrarDetallePedido(id, editable, contenedorId) {
  const caja = $(contenedorId);
  if (!caja) return;

  caja.innerHTML = '<p class="carrito-vacio" style="padding:12px 0">Cargando detalle…</p>';

  try {
    const j = await api('/pedidos/' + id);
    if (!document.contains(caja)) return;

       const p = j.data;
        const control = editable
      ? '<div class="barra-busqueda" style="margin-top:16px;align-items:flex-end">' +
          '<label class="campo" style="margin:0"><span>Cambiar estado</span>' +
            '<select id="nuevo-estado">' + opcionesEstado(p.estado) + '</select>' +
          '</label>' +
          '<button type="button" class="btn btn-primario" id="btn-estado">Guardar estado</button>' +
          (p.estado === 'cancelado'
            ? ''
            : '<button type="button" class="btn btn-peligro" id="btn-cancelar-pedido">Cancelar pedido</button>') +
        '</div>'
      : '';

    const cancelar = !editable && usuario && usuario.rol === 'cliente' &&
      (p.estado === 'pending' || p.estado === 'confirmado')
      ? '<div class="acciones-form">' +
          '<button type="button" class="btn btn-peligro" id="btn-cancelar-pedido">Cancelar pedido</button>' +
        '</div>'
      : '';

    caja.innerHTML =
      '<div class="detalle-caja">' +
        '<h3>Pedido #' + p.id + '</h3>' +
        '<div class="detalle-meta">' +
          '<span>Cliente: <strong>' + esc(p.cliente) + '</strong></span>' +
          '<span>Estado: ' + badge(p.estado) + '</span>' +
          '<span>Fecha: ' + fecha(p.fecha_total) + '</span>' +
          '<span>Pago: ' + esc(p.metodo_pago) + '</span>' +
          '<span>Total: <strong>' + money(p.total) + '</strong></span>' +
        '</div>' +
        tablaDetalle(p.detalle) +
        control +
        cancelar +
      '</div>';

    if (editable) {
      $('btn-estado').addEventListener('click', async () => {
        const estado = $('nuevo-estado').value;
        if (!confirm('¿Cambiar el pedido #' + p.id + ' a "' + estado + '"?')) return;

        try {
          await api('/pedidos/' + p.id, {
            method: 'PUT',
            body: JSON.stringify({ estado: estado })
          });
          toast('ok', 'Estado actualizado a ' + estado + '.');
          await cargarPedidosStaff();
          await mostrarDetallePedido(p.id, true, contenedorId);
        } catch (e) {
          toast('err', e.message);
        }
      });
    }

    const btnCancelar = $('btn-cancelar-pedido');
    if (btnCancelar) {
      btnCancelar.addEventListener('click', async () => {
        if (!confirm('¿Cancelar el pedido #' + p.id + '? El stock volverá a la droguería.')) return;

        btnCancelar.disabled = true;

        try {
          await api('/pedidos/' + p.id, {
            method: 'PUT',
            body: JSON.stringify({ estado: 'cancelado' })
          });
                    toast('ok', 'Pedido cancelado y stock restaurado.');

          if (editable) {
            await cargarPedidosStaff();
            await mostrarDetallePedido(p.id, true, contenedorId);
          } else {
            ir('mis-pedidos');
          }
        } catch (e) {
          toast('err', e.message);
          btnCancelar.disabled = false;
        }
      });
    }

  } catch (e) {
    caja.innerHTML = '';
    toast('err', e.message);
  }
}

async function panelMisPedidos() {
  $('contenido').innerHTML =
    '<div class="titulo-panel"><div><h2>Mis pedidos</h2><p>Historial y estado de tus pedidos.</p></div></div>' +
    '<div id="tabla-mis-pedidos" class="tabla-caja">' +
      '<p class="carrito-vacio" style="padding:16px">Cargando…</p>' +
    '</div>' +
    '<div id="detalle-pedido"></div>';

  const contenedor = $('tabla-mis-pedidos');

  try {
    const j = await api('/pedidos?limit=50');
    if (!document.contains(contenedor)) return;

    if (!j.data.length) {
      contenedor.innerHTML = '<p class="carrito-vacio" style="padding:16px">' +
        'Todavía no tienes pedidos. Ve al catálogo para crear el primero.</p>';
      return;
    }

    contenedor.innerHTML =
      '<table><thead><tr><th>Pedido</th><th>Fecha</th><th>Total</th><th>Estado</th><th>Líneas</th><th></th></tr></thead><tbody>' +
      j.data.map((p) =>
        '<tr>' +
          '<td>#' + p.id + '</td>' +
          '<td>' + fecha(p.fecha_total) + '</td>' +
          '<td>' + money(p.total) + '</td>' +
          '<td>' + badge(p.estado) + '</td>' +
          '<td>' + p.items + '</td>' +
          '<td><button type="button" class="btn-mini" data-detalle="' + p.id + '">Ver detalle</button></td>' +
        '</tr>'
      ).join('') +
      '</tbody></table>';

    contenedor.querySelectorAll('[data-detalle]').forEach((b) => {
      b.addEventListener('click', () => {
        mostrarDetallePedido(b.getAttribute('data-detalle'), false, 'detalle-pedido');
      });
    });
  } catch (e) {
    toast('err', e.message);
  }
}

/* ------------------------------------------------------------- pedidos staff */

async function panelPedidos() {
  $('contenido').innerHTML =
    '<div class="titulo-panel">' +
      '<div><h2>Pedidos</h2><p>Confirma, envía o cancela pedidos. Al cancelar se devuelve el stock.</p></div>' +
    '</div>' +
    '<div class="barra-busqueda">' +
      '<input id="buscar-pedido" placeholder="Buscar por cliente o estado…">' +
      '<button type="button" class="btn btn-borde" id="btn-buscar-pedido">Buscar</button>' +
    '</div>' +
    '<p id="pedidos-info" class="carrito-vacio"></p>' +
    '<div id="tabla-pedidos" class="tabla-caja">' +
      '<p class="carrito-vacio" style="padding:16px">Cargando…</p>' +
    '</div>' +
    '<div id="detalle-pedido"></div>';

  $('btn-buscar-pedido').addEventListener('click', cargarPedidosStaff);
  $('buscar-pedido').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      cargarPedidosStaff();
    }
  });

  await cargarPedidosStaff();
}

async function cargarPedidosStaff() {
  const contenedor = $('tabla-pedidos');
  if (!contenedor) return;

  const buscar = $('buscar-pedido') ? $('buscar-pedido').value.trim() : '';
  const params = new URLSearchParams({ limit: '50' });
  if (buscar) params.set('search', buscar);

  contenedor.innerHTML = '<p class="carrito-vacio" style="padding:16px">Cargando…</p>';

  try {
    const j = await api('/pedidos?' + params.toString());
    if (!document.contains(contenedor)) return;

    if ($('pedidos-info')) {
      $('pedidos-info').textContent = j.pagination.total + ' pedido(s).';
    }

    if (!j.data.length) {
      contenedor.innerHTML = '<p class="carrito-vacio" style="padding:16px">No hay pedidos.</p>';
      return;
    }

    contenedor.innerHTML =
      '<table><thead><tr><th>ID</th><th>Cliente</th><th>Total</th><th>Estado</th><th>Fecha</th><th>Líneas</th><th></th></tr></thead><tbody>' +
      j.data.map((p) =>
        '<tr>' +
          '<td>#' + p.id + '</td>' +
          '<td>' + esc(p.cliente) + '</td>' +
          '<td>' + money(p.total) + '</td>' +
          '<td>' + badge(p.estado) + '</td>' +
          '<td>' + fecha(p.fecha_total) + '</td>' +
          '<td>' + p.items + '</td>' +
          '<td><button type="button" class="btn-mini" data-detalle="' + p.id + '">Ver detalle</button></td>' +
        '</tr>'
      ).join('') +
      '</tbody></table>';

    contenedor.querySelectorAll('[data-detalle]').forEach((b) => {
      b.addEventListener('click', () => {
        mostrarDetallePedido(b.getAttribute('data-detalle'), true, 'detalle-pedido');
      });
    });
  } catch (e) {
    contenedor.innerHTML = '';
    toast('err', e.message);
  }
}

/* --------------------------------------------------------------- mis PQRS */

async function panelMisPqrs() {
  $('contenido').innerHTML =
    '<div class="titulo-panel">' +
      '<div><h2>Mis PQRS</h2><p>Crea una solicitud y revisa su estado y respuesta.</p></div>' +
    '</div>' +
    '<form class="formulario-crud" id="form-pqrs">' +
      '<h3>Nueva PQRS</h3>' +
      '<div class="campos-grid">' +
        '<label class="campo"><span>Tipo</span><select id="pqrs-tipo">' +
          '<option value="peticion">Petición</option>' +
          '<option value="queja">Queja</option>' +
          '<option value="reclamo">Reclamo</option>' +
          '<option value="sugerencia">Sugerencia</option>' +
        '</select></label>' +
        '<label class="campo"><span>Asunto *</span><input id="pqrs-asunto" required placeholder="Resumen de tu solicitud"></label>' +
        '<label class="campo ancho"><span>Descripción *</span><textarea id="pqrs-descripcion" required placeholder="Cuéntanos qué sucede"></textarea></label>' +
      '</div>' +
      '<div class="acciones-form"><button type="submit" class="btn btn-primario">Enviar PQRS</button></div>' +
    '</form>' +
    '<div id="tabla-pqrs" class="tabla-caja">' +
      '<p class="carrito-vacio" style="padding:16px">Cargando…</p>' +
    '</div>';

  $('form-pqrs').addEventListener('submit', async (e) => {
    e.preventDefault();

    const tipo = $('pqrs-tipo').value;
    const asunto = $('pqrs-asunto').value.trim();
    const descripcion = $('pqrs-descripcion').value.trim();

    if (!asunto || !descripcion) {
      toast('err', 'Asunto y descripción son obligatorios.');
      return;
    }

    const boton = e.target.querySelector('button[type="submit"]');
    boton.disabled = true;

    try {
      await api('/pqrs', {
        method: 'POST',
        body: JSON.stringify({ tipo: tipo, asunto: asunto, descripcion: descripcion })
      });
      e.target.reset();
      toast('ok', 'PQRS enviada. Puedes seguir su estado aquí abajo.');
      await cargarMisPqrs();
    } catch (err) {
      toast('err', err.message);
    } finally {
      boton.disabled = false;
    }
  });

  await cargarMisPqrs();
}

async function cargarMisPqrs() {
  const contenedor = $('tabla-pqrs');
  if (!contenedor) return;

  try {
    const j = await api('/pqrs?limit=50');
    if (!document.contains(contenedor)) return;

    if (!j.data.length) {
      contenedor.innerHTML = '<p class="carrito-vacio" style="padding:16px">Aún no has creado PQRS.</p>';
      return;
    }

    contenedor.innerHTML =
      '<table><thead><tr><th>ID</th><th>Fecha</th><th>Tipo</th><th>Asunto</th><th>Estado</th><th>Respuesta</th></tr></thead><tbody>' +
      j.data.map((p) =>
        '<tr>' +
          '<td>#' + p.id + '</td>' +
          '<td>' + fecha(p.fecha_registro) + '</td>' +
          '<td>' + esc(p.tipo) + '</td>' +
          '<td>' + esc(p.asunto) + '</td>' +
          '<td>' + badge(p.estado) + '</td>' +
          '<td>' + esc(p.respuesta || 'Sin respuesta todavía') + '</td>' +
        '</tr>'
      ).join('') +
      '</tbody></table>';
  } catch (e) {
    contenedor.innerHTML = '';
    toast('err', e.message);
  }
}

/* ---------------------------------------------------------------- reportes */

async function panelReportes() {
  const hoy = new Date();
  const primero = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  const iso = (d) => d.toISOString().slice(0, 10);

  $('contenido').innerHTML =
    '<div class="titulo-panel">' +
      '<div><h2>Reportes</h2><p>Resumen de ventas y estado general.</p></div>' +
    '</div>' +
    '<div class="barra-busqueda" style="align-items:flex-end">' +
      '<label class="campo" style="margin:0"><span>Desde</span>' +
        '<input type="date" id="rep-desde" value="' + iso(primero) + '"></label>' +
      '<label class="campo" style="margin:0"><span>Hasta</span>' +
        '<input type="date" id="rep-hasta" value="' + iso(hoy) + '"></label>' +
      '<button type="button" class="btn btn-primario" id="btn-reporte">Generar</button>' +
    '</div>' +
    '<div id="reporte"></div>';

  $('btn-reporte').addEventListener('click', cargarReporte);
  await cargarReporte();
}

async function cargarReporte() {
  const caja = $('reporte');
  if (!caja) return;

  const desde = $('rep-desde').value;
  const hasta = $('rep-hasta').value;

  if (!desde || !hasta) {
    toast('err', 'Selecciona las fechas del reporte.');
    return;
  }

  caja.innerHTML = '<p class="carrito-vacio">Generando reporte…</p>';

  try {
    const j = await api('/reportes/ventas?desde=' + encodeURIComponent(desde) + '&hasta=' + encodeURIComponent(hasta));
    if (!document.contains(caja)) return;

    const d = j.data;
    const top = d.topProductos && d.topProductos.length
      ? '<div class="tabla-caja"><table>' +
          '<thead><tr><th>Producto</th><th>Unidades</th><th>Total</th></tr></thead><tbody>' +
          d.topProductos.map((p) =>
            '<tr><td>' + esc(p.nombre) + '</td><td>' + p.unidades + '</td><td>' + money(p.total) + '</td></tr>'
          ).join('') +
        '</tbody></table></div>'
      : '<p class="carrito-vacio">Sin ventas en el periodo.</p>';

    caja.innerHTML =
      '<div class="tarjetas">' +
        tarjetaReporte(d.pedidos.total, 'Pedidos') +
        tarjetaReporte(money(d.pedidos.ingresos), 'Ingresos') +
        tarjetaReporte(money(d.facturasPendientes.monto), 'Facturas pendientes') +
        tarjetaReporte(d.productosStockBajo, 'Stock bajo') +
        tarjetaReporte(d.pqrsPendientes, 'PQRS pendientes') +
      '</div>' +
      '<h3 style="margin:0 0 12px">Top productos</h3>' +
      top;
  } catch (e) {
    caja.innerHTML = '';
    toast('err', e.message);
  }
}

function tarjetaReporte(valor, etiqueta) {
  return '<div class="tarjeta"><strong>' + esc(valor) + '</strong>' +
    '<small>' + esc(etiqueta) + '</small></div>';
}

/* ------------------------------------------------------------ inicialización */

function iniciar() {
  const botonesIr = document.querySelectorAll('[data-ir]');
  for (let i = 0; i < botonesIr.length; i++) {
    botonesIr[i].addEventListener('click', function () {
      const destino = this.getAttribute('data-ir');
      if (destino === 'landing') {
        mostrarVista('landing');
        return;
      }
      mostrarVista('auth');
      mostrarTab(destino);
    });
  }

  $('tab-login').addEventListener('click', () => mostrarTab('login'));
  $('tab-registro').addEventListener('click', () => mostrarTab('registro'));
  $('form-login').addEventListener('submit', entrar);
  $('form-registro').addEventListener('submit', registrarse);
  $('btn-salir').addEventListener('click', salir);

  $('menu').addEventListener('click', (e) => {
    const boton = e.target.closest('button[data-panel]');
    if (boton) ir(boton.getAttribute('data-panel'));
  });

  const marcaApp = document.querySelector('.app-top .marca');
  if (marcaApp) {
    marcaApp.addEventListener('click', () => ir('inicio'));
  }

  restaurarSesion();
}

iniciar();