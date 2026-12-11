# Droguería M&A — Front-end

Front-end web (HTML + CSS + JavaScript puro) que consume la API REST del
proyecto **Droguería M&A**.

> Este front-end se entrega **separado del backend**. Vive en la rama
> `frontend` del repositorio `drogueria-api`; la rama `main` contiene solo la API.

## Requisitos

- La API corriendo en `http://localhost:3001` (rama `main` del mismo repositorio).
- Un servidor estático en el puerto `8012` (el que espera el CORS del backend).

## Ejecutar

1. Levantar la API (en otra carpeta, rama `main`):

   ```powershell
   npm install
   npm run dev
   ```
2. Servir este front-end. **La forma más simple es con el Apache de XAMPP**,
   que ya escucha en el puerto `8012` y sirve desde `C:\xampp\htdocs`.
   Copia esta carpeta dentro de `htdocs` (por ejemplo
   `C:\xampp\htdocs\drogueria-frontend`) y abre:

   ```text
   http://localhost:8012/drogueria-frontend/api.html
   ```

   Si la carpeta está dentro de otra ruta de `htdocs`, la URL sigue esa ruta.
   Ejemplo con este proyecto en `htdocs\back-end\5-TRIMESTRE\frontend`:

   ```text
   http://localhost:8012/back-end/5-TRIMESTRE/frontend/api.html
   ```

   Alternativa solo si el puerto `8012` está libre (Apache detenido):

   ```powershell
   php -S localhost:8012
   ```

   En ese caso la URL sí sería `http://localhost:8012/api.html`.
3. Con la API corriendo en `http://localhost:3001`, entrar con el usuario de prueba.

> Si abres `http://localhost:8012/api.html` y no carga, es porque Apache busca
> `C:\xampp\htdocs\api.html`. Revisa la ruta de la URL: debe incluir la carpeta
> donde está `api.html`.

## Usuario de prueba

```text
Email:    admin@drogueria.com
Password: password
```

También se puede usar **Registrarse**: el registro público crea únicamente
usuarios con rol `cliente`.

## Archivos

```text
api.html      Interfaz (landing, login, catálogo, carrito, paneles por rol)
css/api.css   Estilos
js/api.js     Lógica: llamadas a la API y manejo del token JWT
```

## Notas

- La URL de la API está en `js/api.js`: `const BASE = 'http://localhost:3001/api/v1';`
- El token JWT se guarda en `localStorage` con la clave `drog_token`.
- Si un cambio no se refleja, recargar con **Ctrl + F5**.
