# Droguería M&A — API REST (Node.js + Express + MySQL)

API REST para el proyecto **Droguería M&A**, con autenticación **JWT**, permisos por **rol** y un front-end web que consume la API.

La API usa la **misma base de datos** del proyecto PHP: `sistema_drogueria`. No se duplican datos.

Incluye:

- Registro e inicio de sesión de usuarios.
- Autenticación con **JWT**.
- **4 roles**: `administrador`, `farmaceutico`, `proveedor`, `cliente`.
- **CORS** configurado para el front-end en `http://localhost:8012`.
- CRUD de productos, clientes, proveedores, PQRS, usuarios, pedidos, facturas y cajas.
- **Pedidos con carrito**: el servidor calcula el total y descuenta el stock.
- **PQRS por usuario**: el cliente crea y ve solo las suyas.
- Reportes de ventas.
- Front-end por roles con landing, catálogo, carrito y cancelación de pedidos.
- Documentación y pruebas en **Postman**.

---

## Requisitos

| Componente      | Versión                                     |
| --------------- | -------------------------------------------- |
| Node.js         | 18 o superior                                |
| MySQL / MariaDB | 5.7 / 10.1 o superior                        |
| XAMPP           | Apache en puerto `8012`, MySQL en `3306` |

---


## 1. Base de datos

El repositorio incluye `database/sistema_drogueria.sql` con las **9 tablas** y datos de ejemplo.
No se incluyen datos personales: solo un administrador de prueba y 3 productos.

Importar estructura y datos:

```bash
mysql -u root -p < database/sistema_drogueria.sql
```

O en phpMyAdmin: **Import** → `database/sistema_drogueria.sql` → **Go**.

> En PowerShell el operador `<` no funciona. Alternativa:
> ```powershell
> & "C:\xampp\mysql\bin\mysql.exe" -u root -p -e "source database/sistema_drogueria.sql"
> ```
> Ajusta la ruta del `mysql.exe` si tu MySQL/MariaDB está en otra carpeta.

Credenciales del administrador de prueba:

```text
Email:    admin@drogueria.com
Password: password
```

> El script incluye `DROP TABLE IF EXISTS`, así que **reemplaza** las tablas si la base ya existe.
> No lo importes sobre una base con datos que quieras conservar.

## 2. Instalación

```powershell
cd C:\xampp\htdocs\back-end\5-TRIMESTRE\drogueria-api
npm install
Copy-Item .env.example .env
```

Edita `.env`:

```env
PORT=3001
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=tu_contrasena_real
DB_NAME=sistema_drogueria
JWT_SECRET=cambia_esta_clave_por_una_frase_larga_y_aleatoria
JWT_EXPIRES=8h
CORS_ORIGIN=http://localhost:8012
```

> No subir `.env` a Git. Sí subir `.env.example`.

---

## 3. Ejecutar

```powershell
npm run dev
```

Salida esperada:

```text
MySQL conectada.
API en http://localhost:3001
```

Verificación rápida:

```powershell
curl.exe -s http://localhost:3001/api/v1/health
```

Respuesta:

```json
{
  "ok": true,
  "service": "drogueria-api",
  "db": "conectada"
}
```

> El mensaje `injected env (9) from .env` que muestra nodemon no es un error.

---

## 4. Roles y permisos

Los permisos se aplican **en el servidor** (middlewares `roles.js`), no solo ocultando botones en el front-end.

| Acción                                                  | administrador | farmaceutico | proveedor | cliente |
| -------------------------------------------------------- | :-----------: | :----------: | :-------: | :-----: |
| Iniciar sesión                                          |      ✔      |      ✔      |    ✔    |   ✔   |
| Ver productos y precios                                  |      ✔      |      ✔      |    ✔    |   ✔   |
| Crear / editar productos                                 |      ✔      |      ✔      |    ✘    |   ✘   |
| Eliminar productos                                       |      ✔      |      ✘      |    ✘    |   ✘   |
| Clientes, proveedores, facturas y cajas (CRUD)           |      ✔      |      ✔      |    ✘    |   ✘   |
| Eliminar registros internos                              |      ✔      |      ✘      |    ✘    |   ✘   |
| Usuarios: crear cuentas y asignar roles                  |      ✔      |      ✘      |    ✘    |   ✘   |
| Pedidos: ver todos                                       |      ✔      |      ✔      |    ✘    |   ✘   |
| Pedidos: ver solo los propios                            |      —      |      —      |    —    |   ✔   |
| Pedidos: crear (carrito)                                 |      ✔      |      ✔      |    ✘    |   ✔   |
| Pedidos: cambiar estado                                  |      ✔      |      ✔      |    ✘    |   ✘   |
| Pedidos: cancelar cualquiera                             |      ✔      |      ✔      |    ✘    |   ✘   |
| Pedidos: cancelar el propio (`pending`/`confirmado`) |      —      |      —      |    —    |   ✔   |
| PQRS: crear                                              |      ✔      |      ✔      |    ✘    |   ✔   |
| PQRS: ver todas                                          |      ✔      |      ✔      |    ✘    |   ✘   |
| PQRS: ver solo las propias                               |      —      |      —      |    —    |   ✔   |
| PQRS: responder / actualizar                             |      ✔      |      ✔      |    ✘    |   ✘   |
| Reportes de ventas                                       |      ✔      |      ✔      |    ✘    |   ✘   |

### Reglas de seguridad

- El **registro público** (`POST /auth/register`) siempre crea un `cliente`; si se envía otro `rol`, se **ignora**.
- Solo un `administrador` puede crear cuentas con otro rol mediante `POST /auth/register-admin` o `POST /usuarios`.
- El `cliente` solo puede **cancelar su propio pedido** y solo si está en `pending` o `confirmado`. Al cancelar se devuelve el stock.
- El `cliente` solo puede crear PQRS y ver **las suyas**.
- El `proveedor` solo puede **consultar** productos y precios.

---

## 5. Seguridad

### JWT

El login y el registro devuelven un token:

```json
{
  "ok": true,
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "usuario": {
    "id": 1,
    "nombre": "Administrador",
    "email": "admin@drogueria.com",
    "rol": "administrador",
    "activo": 1
  }
}
```

Para las rutas protegidas, enviar la cabecera:

```text
Authorization: Bearer <token>
```

El token vence según `JWT_EXPIRES` (por defecto `8h`).

### CORS

Solo se permite el origen configurado en `.env`:

```env
CORS_ORIGIN=http://localhost:8012
```

Respuesta real verificada:

```text
Access-Control-Allow-Origin: http://localhost:8012
```

Si Apache se cambia al puerto `80`, cambiar también:

```env
CORS_ORIGIN=http://localhost
```

### Contraseñas

Se usa `bcryptjs`. Los hashes son compatibles en ambos sentidos:

- Node genera hashes `$2a$` que PHP valida con `password_verify()`.
- PHP genera hashes `$2y$` que Node valida normalizando a `$2a$`.

### Llaves foráneas

Si se envía un `proveedor_id`, `usuario_id` o `caja_id` que no existe, MySQL rechaza el registro.
La API lo devuelve como **`400 Bad Request`** con un mensaje claro:

```json
{
  "ok": false,
  "message": "El ID relacionado no existe. Revisa el proveedor, usuario o caja."
}
```

No se guardan datos a medias.

---

## 6. Endpoints

Base URL:

```text
http://localhost:3001/api/v1
```

### 6.1 Autenticación

| Método  | Ruta                     | Auth        | Descripción                                          |
| -------- | ------------------------ | ----------- | ----------------------------------------------------- |
| `POST` | `/auth/register`       | No          | Registro público. **Siempre crea `cliente`** |
| `POST` | `/auth/register-admin` | Sí (admin) | Crea farmacéutico, proveedor o administrador         |
| `POST` | `/auth/login`          | No          | Inicia sesión y devuelve el token                    |
| `GET`  | `/auth/me`             | Sí         | Devuelve el usuario autenticado                       |

### 6.2 Productos

| Método    | Ruta               | Roles permitidos             |
| ---------- | ------------------ | ---------------------------- |
| `GET`    | `/productos`     | todos                        |
| `GET`    | `/productos/:id` | todos                        |
| `POST`   | `/productos`     | administrador, farmacéutico |
| `PUT`    | `/productos/:id` | administrador, farmacéutico |
| `DELETE` | `/productos/:id` | administrador                |

### 6.3 Módulos internos

Aplica a `clientes`, `proveedores`, `facturas` y `cajas`:

| Método    | Ruta              | Roles permitidos             |
| ---------- | ----------------- | ---------------------------- |
| `GET`    | `/{modulo}`     | administrador, farmacéutico |
| `GET`    | `/{modulo}/:id` | administrador, farmacéutico |
| `POST`   | `/{modulo}`     | administrador, farmacéutico |
| `PUT`    | `/{modulo}/:id` | administrador, farmacéutico |
| `DELETE` | `/{modulo}/:id` | administrador                |

### 6.4 Usuarios

Solo `administrador`:

| Método    | Ruta              | Descripción                   |
| ---------- | ----------------- | ------------------------------ |
| `GET`    | `/usuarios`     | Listar usuarios                |
| `GET`    | `/usuarios/:id` | Ver un usuario                 |
| `POST`   | `/usuarios`     | Crear usuario y asignar rol    |
| `PUT`    | `/usuarios/:id` | Actualizar datos, rol o estado |
| `DELETE` | `/usuarios/:id` | Eliminar usuario               |

### 6.5 Pedidos (carrito)

| Método    | Ruta             | Roles permitidos                                    |
| ---------- | ---------------- | --------------------------------------------------- |
| `GET`    | `/pedidos`     | admin, farmacéutico (todos) · cliente (los suyos) |
| `GET`    | `/pedidos/:id` | admin, farmacéutico · cliente (solo el suyo)      |
| `POST`   | `/pedidos`     | admin, farmacéutico, cliente                       |
| `PUT`    | `/pedidos/:id` | admin, farmacéutico · cliente (solo cancelar)     |
| `DELETE` | `/pedidos/:id` | administrador                                       |

Crear un pedido (carrito):

```json
{
  "metodo_pago": "efectivo",
  "items": [
    { "producto_id": 31, "cantidad": 2, "presentacion": "unidad" }
  ]
}
```

- `presentacion`: `unidad` o `caja`.
- El **total se calcula en el servidor**; no se envía desde el cliente.
- El stock se **descuenta** al crear el pedido y se **devuelve** al cancelarlo.
- El cliente no puede enviar `usuario_id`, `estado` ni `cliente`: el servidor los ignora y usa su propio usuario.

### 6.6 PQRS

| Método    | Ruta          | Roles permitidos                                         |
| ---------- | ------------- | -------------------------------------------------------- |
| `GET`    | `/pqrs`     | admin, farmacéutico (todas) · cliente (solo las suyas) |
| `GET`    | `/pqrs/:id` | admin, farmacéutico · cliente (solo la suya)           |
| `POST`   | `/pqrs`     | admin, farmacéutico, cliente                            |
| `PUT`    | `/pqrs/:id` | admin, farmacéutico                                     |
| `DELETE` | `/pqrs/:id` | administrador                                            |

El cliente solo envía `tipo`, `asunto` y `descripcion`. El estado queda en `pendiente` y el `usuario_id` se toma del token.

### 6.7 Reportes

| Método | Ruta                 | Roles permitidos             |
| ------- | -------------------- | ---------------------------- |
| `GET` | `/reportes/ventas` | administrador, farmacéutico |

```text
GET /api/v1/reportes/ventas?desde=2026-01-01&hasta=2026-12-31
```

Devuelve:

```json
{
  "ok": true,
  "data": {
    "desde": "2026-01-01",
    "hasta": "2026-12-31",
    "pedidos": { "total": 0, "ingresos": 0 },
    "facturasPendientes": { "total": 0, "monto": 0 },
    "productosStockBajo": 0,
    "pqrsPendientes": 0,
    "topProductos": []
  }
}
```

### 6.8 Health

| Método | Ruta        | Auth | Descripción                   |
| ------- | ----------- | ---- | ------------------------------ |
| `GET` | `/health` | No   | Estado del servicio y de la BD |

---

## 7. Campos por módulo

| Módulo         | Tabla                  | Obligatorios                                  | Otros campos                                                                                                                                                                            |
| --------------- | ---------------------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `clientes`    | `clientes`           | `nombre`                                    | `identificacion`, `telefono`, `email`, `direccion`                                                                                                                              |
| `proveedores` | `proveedores`        | `nombre`                                    | `nit`, `telefono`, `email`, `direccion`, `factura_foto`                                                                                                                       |
| `pqrs`        | `pqrs`               | `asunto`, `descripcion`                   | `tipo`, `nombre`, `email`, `telefono`, `estado`, `respuesta`, `usuario_id`                                                                                                |
| `usuarios`    | `usuarios`           | `nombre`, `email`, `password` (mín. 6) | `rol`, `activo`                                                                                                                                                                     |
| `pedidos`     | `pedidos` + detalle  | `items` (al menos 1)                        | `metodo_pago`, `caja_id`, `pago_con`, `comprobante_pago`                                                                                                                        |
| `facturas`    | `facturas_proveedor` | `numero`, `monto`                         | `proveedor_id`, `fecha`, `estado`, `fecha_pago`, `foto`, `notas`                                                                                                            |
| `cajas`       | `cajas`              | `nombre`, `base_inicial`                  | `usuario_id`, `efectivo_contado`, `monedas_contado`, `nequi_contado`, `helados_contado`, `diferencia`, `diferencia_nequi`, `entregado_a`, `observaciones`, `estado` |

Valores permitidos en `estado`:

```text
Roles:      administrador | farmaceutico | proveedor | cliente
PQRS:       pendiente | en_proceso | resuelto
Pedidos:    pending | confirmado | enviado | entregado | cancelado
Facturas:   pendiente | pagada
Cajas:      abierta | cerrada
```

---

## 8. Paginación y búsqueda

Parámetros disponibles al listar:

```text
page     número de página (desde 1)
limit    registros por página (máximo 50)
search   texto para buscar en los campos configurados
estado   filtro por estado (en módulos que lo tienen)
```

Ejemplo:

```text
GET /api/v1/clientes?page=1&limit=10&search=ana
```

Respuesta:

```json
{
  "ok": true,
  "data": [],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 0,
    "pages": 0
  }
}
```

---

## 9. Códigos HTTP

| Código | Significado           | Cuándo se usa                                                             |
| ------- | --------------------- | -------------------------------------------------------------------------- |
| `200` | OK                    | Login, listar, ver, actualizar, eliminar, health, reportes                 |
| `201` | Created               | Registro y creación de registros en cualquier módulo                     |
| `400` | Bad Request           | Campos obligatorios vacíos, datos inválidos o llave foránea inexistente |
| `401` | Unauthorized          | Token ausente, inválido o vencido; credenciales incorrectas               |
| `403` | Forbidden             | Sin permiso por rol o usuario desactivado                                  |
| `404` | Not Found             | Ruta inexistente o registro no encontrado                                  |
| `409` | Conflict              | Correo, código de barras o valor único duplicado                         |
| `500` | Internal Server Error | Error no controlado, capturado por el manejador global                     |

Formato de error:

```json
{
  "ok": false,
  "message": "Correo o contraseña incorrectos."
}
```

---

## 10. Documentación y pruebas con Postman

Hay **dos colecciones** en `postman/`:

| Archivo                                       | Contenido                                                                        |
| --------------------------------------------- | -------------------------------------------------------------------------------- |
| `Drogueria.postman_collection.json`         | Fase 1: Health, Auth y Productos                                                 |
| `Drogueria.modulos.postman_collection.json` | Fase 2 ampliada: autenticación, roles, módulos, pedidos con carrito y reportes |

### Estructura de la colección de módulos

```text
Droguería M&A API - Módulos
├── Autenticacion y roles (11)
│   ├── Login administrador
│   ├── Crear farmaceutico (solo admin)
│   ├── Crear proveedor (solo admin)
│   ├── Crear administrador (solo admin)
│   ├── Registro publico (siempre cliente)
│   ├── Login farmaceutico
│   ├── Login proveedor
│   ├── Login cliente
│   ├── register-admin SIN token debe fallar (401)
│   ├── register-admin con token cliente debe fallar (403)
│   └── Mi perfil (me)
├── Login
├── Clientes (4)
├── Proveedores (4)
├── PQRS (4)
├── Usuarios (solo administrador) (7)
│   ├── Listar
│   ├── Crear cliente
│   ├── Crear farmaceutico
│   ├── Crear proveedor
│   ├── Crear administrador
│   ├── Actualizar (rol y estado)
│   └── Borrar
├── Pedidos y carrito (9)
│   ├── Listar
│   ├── Ver producto antes (stock inicial)
│   ├── Crear carrito (cliente)
│   ├── Ver detalle (cliente)
│   ├── Confirmar pedido (staff)
│   ├── Cancelar mi pedido (cliente)
│   ├── Verificar stock restaurado
│   ├── Cliente no puede cambiar a otro estado (403)
│   └── Borrar (admin)
├── Facturas (4)
├── Cajas (4)
└── Reportes (1)
```

### Variables de la colección

| Variable              | Valor / uso                                        |
| --------------------- | -------------------------------------------------- |
| `baseUrl`           | `http://localhost:3001/api/v1`                   |
| `token`             | Token del administrador (lo guarda el Login)       |
| `tokenAdmin`        | Token del administrador                            |
| `tokenCliente`      | Token del cliente                                  |
| `tokenFarmaceutico` | Token del farmacéutico                            |
| `tokenProveedor`    | Token del proveedor                                |
| `emailCliente`      | Correo del cliente de prueba                       |
| `emailFarmaceutico` | Correo del farmacéutico de prueba                 |
| `emailProveedor`    | Correo del proveedor de prueba                     |
| `emailNuevo`        | Correo generado por el registro público           |
| `emailUsuario`      | Correo generado al crear usuarios                  |
| `idUsuario`         | ID del último usuario creado                      |
| `idPedido`          | ID del pedido creado por el carrito                |
| `stockAntes`        | Stock del producto antes de crear el pedido        |
| `productoId`        | `31` (producto real con stock; se puede cambiar) |
| `passwordPrueba`    | `123456`                                         |
| `id`                | ID genérico de los CRUD                           |

> Los correos de prueba se generan con marca de tiempo en cada ejecución, así se evita el error `409` por correo duplicado.

### Importar

```text
Postman → Import → Files → seleccionar el archivo → Import
```

> El archivo no incluye `_postman_id`, así que Postman lo importa como colección nueva. Si ya existía una versión anterior, bórrala para no tener duplicados.

### Orden recomendado

Para las pruebas nuevas, ejecutar en **una sola corrida** del Collection Runner, en este orden:

1. `Autenticacion y roles` → crea los usuarios de cada rol y guarda los tokens.
2. `Pedidos y carrito` → crea el pedido, lo confirma, lo cancela y verifica el stock.

Resultados esperados:

- Registro público con `rol: administrador` → **201** con rol `cliente`.
- `register-admin` sin token → **401**.
- `register-admin` con token de cliente → **403**.
- Cliente intenta cambiar el pedido a `entregado` → **403**.
- Stock antes y después de cancelar → **igual**.

---

## 11. Estructura del proyecto

```text
drogueria-api/
  .env.example
  .gitignore
  package.json
  package-lock.json
  README.md
  database/
    sistema_drogueria.sql
  postman/
    Drogueria.postman_collection.json
    Drogueria.modulos.postman_collection.json
    generar-modulos.js
  src/
    app.js
    server.js
    config/
      env.js
      db.js
    controllers/
      auth.controller.js
      productos.controller.js
      generico.controller.js
      clientes.controller.js
      proveedores.controller.js
      pqrs.controller.js
      usuarios.controller.js
      pedidos.controller.js
      facturas.controller.js
      cajas.controller.js
      reportes.controller.js
    middlewares/
      auth.js
      roles.js
    routes/
      auth.routes.js
      modulos.routes.js
    utils/
      password.js
```

---

## 12. Front-end

La vista que consume esta API está en el proyecto frontend, en la rama `frontend`
de este mismo repositorio (separada del backend).

Ruta local actual:

```text
C:\xampp\htdocs\back-end\5-TRIMESTRE\frontend\api.html
```

URL con el Apache de XAMPP (puerto `8012`):

```text
http://localhost:8012/back-end/5-TRIMESTRE/frontend/api.html
```

Para obtenerlo desde GitHub:

```powershell
git clone -b frontend https://github.com/luisfajardog7-web/drogueria-api.git drogueria-frontend
```

Las instrucciones completas para ejecutarlo están en el `README.md` de la rama `frontend`.

Características:

- Landing **“Bienvenidos a Droguería M&A”** con botones **Entrar** y **Registrarse**.
- Tema visual azul turquesa.
- Registro público que crea solo `cliente`.
- Token guardado en `localStorage` con la clave `drog_token`.
- Menús distintos según el rol:
  - **Administrador**: inicio, productos, usuarios, pedidos, PQRS, clientes, proveedores, facturas, cajas, reportes.
  - **Farmacéutico**: todo excepto usuarios.
  - **Cliente**: inicio, catálogo, mis pedidos, mis PQRS.
  - **Proveedor**: inicio y catálogo en modo lectura.
- **Catálogo** con búsqueda, precio y stock.
- **Carrito** completo: agregar, cambiar cantidad, quitar y confirmar pedido.
- **Mis pedidos**: historial, detalle y botón **Cancelar pedido** cuando está `pending` o `confirmado`.
- **Mis PQRS**: crear una PQRS y ver estado y respuesta.
- Panel de **usuarios** solo para el administrador (crear cuentas y asignar rol).
- Reportes con tarjetas y top de productos.

Uso:

1. Abrir la URL.
2. Clic en **Entrar** o **Registrarse**.
3. Según el rol, usar el menú lateral.
4. Si un cambio no se ve, recargar con **Ctrl + F5**.

---

## 13. Cambios en la base de datos

Además de las tablas del proyecto PHP, esta API requiere:

```sql
-- 4 roles en usuarios (por defecto cliente)
ALTER TABLE usuarios
  MODIFY rol ENUM('administrador', 'farmaceutico', 'proveedor', 'cliente')
  NOT NULL DEFAULT 'cliente';

-- Relación de PQRS con el usuario que la crea
ALTER TABLE pqrs
  ADD COLUMN usuario_id INT NULL,
  ADD INDEX idx_pqrs_usuario (usuario_id);
```

Notas:

- El script `database/sistema_drogueria.sql` **ya incluye** estos cambios; no hace falta ejecutar los `ALTER` por separado al importarlo.
- `detalle_pedido.subtotal` es una columna `VIRTUAL GENERATED (cantidad * precio_unitario)`: **no se inserta**, la calcula MySQL.
- `detalle_pedido` tiene llave foránea a `pedidos` con `ON DELETE CASCADE`.

---

## 14. Git

Repositorio: `https://github.com/luisfajardog7-web/drogueria-api`

Ramas:

| Rama | Contenido |
| --- | --- |
| `main` | Solo el backend (API, `database/`, `postman/`) |
| `frontend` | Solo el front-end (`api.html`, `css/`, `js/`) |

Las ramas no comparten archivos: el backend y el front-end se entregan separados.

No subir:

```text
.env
node_modules/
vendor/
*.db
```

Sí se sube: `database/sistema_drogueria.sql` (estructura + datos de ejemplo, sin datos personales).

---

## 15. Problemas comunes

| Síntoma                                         | Causa                                                                 | Solución                                                      |
| ------------------------------------------------ | --------------------------------------------------------------------- | -------------------------------------------------------------- |
| `Token inválido o vencido`                    | Token de más de 8 horas o `JWT_SECRET` cambió                     | Ejecutar **Login** de nuevo y actualizar `{{token}}`   |
| `No tienes permiso para realizar esta acción` | El rol del usuario no permite esa ruta                                | Usar una cuenta con el rol correcto                            |
| `Solo puedes cancelar tu pedido`               | El cliente intentó otro cambio o el pedido no es suyo                | El cliente solo cancela `pending`/`confirmado` y los suyos |
| `Este pedido ya no se puede cancelar`          | El pedido está `enviado`, `entregado` o `cancelado`            | Solo admin/farmacéutico pueden cambiarlo                      |
| `Cannot add or update a child row`             | `proveedor_id`, `usuario_id` o `caja_id` inexistente            | Usar un ID real o dejar el campo vacío (si es opcional)       |
| `404` en módulos nuevos                       | La API corriendo es una versión vieja                                | Detener con `Ctrl + C` y ejecutar `npm run dev`            |
| `EADDRINUSE` en el puerto 3001                 | Ya hay otro proceso Node escuchando                                   | Cerrar la otra ventana o reiniciar el equipo                   |
| El front-end no conecta                          | API apagada o CORS distinto                                           | Verificar `/health` y `CORS_ORIGIN=http://localhost:8012`  |
| No aparece el botón **Cancelar pedido**   | El pedido ya no está `pending`/`confirmado` o es de otro usuario | Revisar el estado del pedido y el rol                          |

---

## 16. Checklist de entrega

- [X] API REST con Node.js + Express + MySQL.
- [X] Autenticación con JWT.
- [X] 4 roles con permisos aplicados en el servidor.
- [X] Registro público solo crea `cliente`.
- [X] Solo el administrador crea cuentas y asigna roles.
- [X] CORS configurado.
- [X] Códigos `200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`.
- [X] CRUD de 8 módulos.
- [X] Pedidos con carrito, total calculado y control de stock.
- [X] Cancelación de pedidos por cliente y por admin/farmacéutico.
- [X] PQRS por usuario (el cliente ve solo las suyas).
- [X] Reportes de ventas.
- [X] Front-end por roles con landing, catálogo, carrito y PQRS.
- [X] Colección Postman ampliada con roles, carrito y cancelación.
- [X] `.env`, `node_modules` y base de datos fuera de Git.

---

## 17. Presentación

La presentación del proyecto está en [`docs/presentacion.md`](docs/presentacion.md) (fuente), [`docs/presentacion.pdf`](docs/presentacion.pdf) y [`docs/presentacion.pptx`](docs/presentacion.pptx) (listas para exponer). Usa [Marp](https://marp.app/) (Markdown a PDF/PowerPoint).

- **VS Code:** instala la extensión **Marp for VS Code**, abre `docs/presentacion.md` y usa **Export slide deck** para generar PDF o PPTX.
- **CLI:** `npx @marp-team/marp-cli docs/presentacion.md -o docs/presentacion.pdf`
