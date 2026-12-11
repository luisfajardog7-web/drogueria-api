---
marp: true
theme: default
paginate: true
size: 16:9
header: 'Droguería M&A — API REST'
footer: 'Node.js · Express · MySQL · JWT'
---

<style>
:root {
  --accent: #0f766e;
  --accent-soft: #ccfbf1;
  --ink: #0f172a;
  --muted: #475569;
}
section {
  font-size: 25px;
  color: var(--ink);
  padding: 56px 68px;
}
h1 {
  color: var(--accent);
  font-size: 46px;
  margin-bottom: 8px;
}
h2 {
  color: var(--accent);
  font-size: 36px;
  border-bottom: 3px solid var(--accent-soft);
  padding-bottom: 6px;
  margin-bottom: 22px;
}
h3 { color: var(--muted); font-size: 26px; }
strong { color: var(--accent); }
code { background: #f1f5f9; }
pre { font-size: 20px; line-height: 1.35; }
table { font-size: 21px; }
th { background: var(--accent-soft); color: var(--ink); }
blockquote {
  border-left: 6px solid var(--accent);
  background: #f8fafc;
  padding: 10px 18px;
  color: var(--muted);
}
section.lead {
  display: flex;
  flex-direction: column;
  justify-content: center;
  text-align: left;
  background: linear-gradient(135deg, #0f766e 0%, #134e4a 100%);
  color: #ffffff;
}
section.lead h1 { color: #ffffff; font-size: 56px; }
section.lead h3 { color: #99f6e4; }
section.lead footer, section.lead header { color: #ccfbf1; }
section.center { text-align: center; }
.small { font-size: 19px; color: var(--muted); }
.cols { display: grid; grid-template-columns: 1fr 1fr; gap: 28px; }
.card {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 16px 20px;
}
</style>

<!-- _class: lead -->
<!-- _paginate: false -->

# API Droguería M&A

### Backend REST con autenticación por roles, pedidos y facturación

**Node.js · Express · MySQL · JWT**

<!--
Saludo y presentación personal.
Una frase: "Es una API REST para administrar la operación de una droguería."
Duración total objetivo: 10–12 minutos.
-->

---

# Problema y objetivo

<div class="cols">
<div class="card">

### Situación inicial

- Procesos manuales y dispersos
- Sin control de quién puede hacer qué
- Sin trazabilidad de pedidos ni stock
- Facturación a proveedores sin registro

</div>
<div class="card">

### Lo que resuelve la API

- Centraliza la operación en un solo backend
- Autenticación y **4 roles**
- Pedidos con **control de stock**
- Facturación y reportes

</div>
</div>

> Objetivo: una API segura, documentada y ejecutable por cualquiera.

<!--
No leer la diapositiva. Explicar el dolor: "hoy se hace en cuadernos o Excel".
-->

---

# Alcance del proyecto

<div class="cols">
<div>

### ✅ Incluye

- Autenticación con JWT
- CRUD de 9 módulos de negocio
- Carrito y confirmación de pedidos
- Control de stock transaccional
- Facturas de proveedor
- Reporte de ventas
- Colección Postman + frontend

</div>
<div>

### ⛔ No incluye

- Pasarela de pagos real
- Notificaciones por correo/SMS
- Despliegue en la nube
- Aplicación móvil nativa

</div>
</div>

<!--
Ser honesto con los límites transmite madurez, no debilidad.
-->

---

# Arquitectura

```text
┌──────────────────────┐        HTTP / JSON        ┌───────────────────────────┐
│  Postman / api.html  │ ────────────────────────▶ │  Express (Node.js :3001)  │
└──────────────────────┘                           │                           │
                                                   │  1. Helmet + CORS         │
                                                   │  2. requiereAuth (JWT)    │
                                                   │  3. roles (permisos)      │
                                                   │  4. controladores         │
                                                   └─────────────┬─────────────┘
                                                                 │ SQL parametrizado
                                                                 ▼
                                                   ┌───────────────────────────┐
                                                   │   MySQL — 9 tablas        │
                                                   └───────────────────────────┘
```

**Flujo:** request → middlewares → controlador → MySQL → respuesta JSON.

<!--
Recorrer el diagrama de izquierda a derecha con el dedo/cursor.
-->

---

# Stack tecnológico

| Tecnología | Rol | Por qué |
|---|---|---|
| Node.js + Express | Servidor HTTP | Liviano, rápido y con gran ecosistema |
| MySQL + mysql2 | Persistencia | Datos relacionales e integridad con FK |
| JWT | Autenticación | Sin estado, ideal para API + frontend |
| bcryptjs | Contraseñas | Hash con salt, nunca texto plano |
| Helmet + CORS | Seguridad HTTP | Cabeceras seguras y origen controlado |
| morgan + dotenv | Operación | Logs y configuración por entorno |

```bash
npm ci          # dependencias reproducibles
npm run dev     # nodemon en http://localhost:3001
```

<!--
Una frase por tecnología. No entrar en detalle de cada librería.
-->

---

# Modelo de datos — 9 tablas

```text
usuarios ──1:N──▶ pedidos ──1:N──▶ detalle_pedido ◀──N:1── productos
   │                  │
   │                  └──N:1── cajas
   │
   └──1:N──▶ pqrs

proveedores ──1:N──▶ facturas_proveedor
```

<div class="cols">
<div class="card">

**Seguridad y personas**
`usuarios` · `clientes` · `proveedores`

</div>
<div class="card">

**Operación**
`productos` · `pedidos` · `detalle_pedido` · `facturas_proveedor` · `cajas` · `pqrs`

</div>
</div>

<!--
Destacar: claves foráneas y ON DELETE CASCADE donde aplica.
-->

---

# Seguridad y roles

<div class="cols">
<div>

### Autenticación

- Login → **JWT firmado** (expira en 8 h)
- Contraseñas con **bcrypt**
- Todas las rutas privadas pasan por `requiereAuth`

</div>
<div>

### Autorización (4 roles)

| Rol | Puede |
|---|---|
| `administrador` | Todo |
| `farmaceutico` | Operación |
| `proveedor` | Leer productos |
| `cliente` | Carrito, sus pedidos, PQRS |

</div>
</div>

**Buenas prácticas aplicadas**

- Consultas **parametrizadas** (`?`) → sin inyección SQL
- `.env` fuera de Git · `.env.example` publicado
- Mensajes de error claros: `401` no autenticado · `403` sin permiso

<!--
Mostrar la diferencia 401 vs 403; es una pregunta típica del jurado.
-->

---

# Catálogo de la API — 45 rutas

| Módulo | Rutas | Acceso |
|---|---|---|
| Auth | `/auth/register` · `/login` · `/me` | Público / autenticado |
| Productos | `GET` `POST` `PUT` `DELETE` `/productos` | Todos leen · staff escribe |
| Clientes · Proveedores | CRUD `/clientes` · `/proveedores` | Staff |
| Facturas · Cajas | CRUD `/facturas` · `/cajas` | Staff |
| Pedidos | `/pedidos` (carrito) | Cliente + staff |
| PQRS | `/pqrs` | Cliente crea · staff gestiona |
| Usuarios | CRUD `/usuarios` | Solo administrador |
| Reportes | `/reportes/ventas` | Staff |

> Base: `http://localhost:3001/api/v1` — verificación: `GET /health`

<!--
No enumerar las 45. Mostrar la tabla y decir: "están agrupadas por módulo".
-->

---

# Lógica destacada: carrito transaccional

<div class="cols">
<div>

### Pasos del servidor

1. Recibe `items[]`
2. Abre **transacción**
3. Bloquea productos (`FOR UPDATE`)
4. Valida **stock** y calcula total
5. Inserta pedido + detalle
6. **Descuenta stock**
7. `COMMIT` · si algo falla → `ROLLBACK`

</div>
<div>

```json
{
  "metodo_pago": "efectivo",
  "items": [
    {
      "producto_id": 31,
      "cantidad": 2,
      "presentacion": "unidad"
    }
  ]
}
```

**Resultado:** `201 Created`

</div>
</div>

> Si no hay stock suficiente → `400` y **no se modifica nada**.

<!--
Este es el punto más fuerte: no es un CRUD plano, hay integridad de datos.
-->

---

# Calidad del código

```text
src/
├── app.js            # Express + middlewares + manejo de errores
├── server.js         # arranque
├── config/           # env y pool de MySQL
├── routes/           # definición de endpoints
├── middlewares/      # auth (JWT) y roles
├── controllers/      # lógica de negocio + validación
└── utils/            # hash de contraseñas
```

- **Separación por capas** → fácil de mantener y probar
- **Controlador genérico** reutilizado por 4 módulos (DRY)
- **Manejo centralizado de errores** (FK, duplicados, 404, 500)
- **Validación de entrada** antes de tocar la base de datos

<!--
Mencionar que el error handler traduce errores de MySQL a mensajes claros.
-->

---

# Demo en vivo (5 min)

| # | Acción | Esperado |
|---|---|---|
| 1 | `GET /health` | `200` · base conectada |
| 2 | Login administrador | `200` · token guardado |
| 3 | `GET /productos` | `200` · lista |
| 4 | Crear usuario con rol | `201` |
| 5 | Login cliente | `200` |
| 6 | **Crear carrito** | `201` |
| 7 | Ver producto | stock descontado |
| 8 | Confirmar pedido (staff) | `200` |
| 9 | Sin token | **`401`** |
| 10 | Cliente en ruta admin | **`403`** |
| 11 | `GET /reportes/ventas` | `200` |

> Plan B: capturas o video de la demo por si falla la red.

<!--
Tener los tokens frescos y el environment de Postman seleccionado ANTES de empezar.
-->

---

# Resultados

<div class="cols">
<div class="card">

### Entregado

- API funcional con **45 rutas**
- **9 tablas** con integridad referencial
- **4 roles** y JWT
- Colección Postman documentada
- Frontend de prueba
- Script SQL limpio + `.env.example`

</div>
<div class="card">

### Verificado

- Instalación desde cero (`npm ci` + SQL)
- Login de los 4 roles
- Carrito con control de stock
- Facturas con proveedor y fecha
- Pruebas negativas `401` / `403`

</div>
</div>

<!--
Enfatizar que otra persona puede clonar y ejecutar siguiendo el README.
-->

---

# Aprendizajes y mejoras futuras

<div class="cols">
<div>

### Aprendizajes

- Diseñar primero el **modelo de datos**
- Validar en el backend, no confiar en el cliente
- **Transacciones** para operaciones críticas
- Errores claros = mejor experiencia

</div>
<div>

### Siguientes pasos

- Tests automatizados (Jest + Supertest)
- Documentación OpenAPI / Swagger
- Refresh tokens y bloqueo por intentos
- Despliegue con Docker
- Paginación y caché en reportes

</div>
</div>

<!--
Mostrar visión de crecimiento sin prometer lo que no está hecho.
-->

---

<!-- _class: lead -->

# Gracias

### Repositorio y documentación

**github.com/luisfajardog7-web/drogueria-api**

`main` → backend · `frontend` → interfaz

### ¿Preguntas?

<!--
Cerrar con el repo en pantalla, no con "¿preguntas?" en silencio.
Tener abiertas: repo, Postman y /health por si piden ver algo más.
-->
