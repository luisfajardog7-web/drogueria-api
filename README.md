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

2. Servir este front-end en el puerto `8012`:

   ```powershell
   php -S localhost:8012
   ```

   O con Node:

   ```powershell
   npx serve . -l 8012
   ```

3. Abrir: `http://localhost:8012/api.html`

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
