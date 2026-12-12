# Bitácora del proyecto — NexusERP

## Estado general
- **Repositorio GitHub:** `llabrespocovisl/mi-crm-erp-limpio` (rama `main`)
- **Despliegue:** Vercel activo conectado a `main`
- **Base de datos y autenticación:** Supabase (`NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`)
- **Administrador inicial:** `1b0d77d6-c34b-445d-be9a-08804916a4c6` (`llabrespocovisl@gmail.com`) con rol `admin`

## Roles y permisos
- **Administrador (`admin`):** acceso total a toda la aplicación (ver, crear, modificar, eliminar y administrar usuarios).
- **Jefe (`jefe`):** puede ver y crear; no puede modificar ni eliminar.
- **Operario (`operario`):** acceso limitado; solo puede ver los apartados/datos que se vayan indicando.

## Registro de avances
- **Paso 1 (Base):** proyecto Next.js + TypeScript + Tailwind + `lucide-react` configurado y desplegado en Vercel.
- **Paso 2 (Base de datos):** tabla `public.profiles` con RLS y usuario administrador registrado.
- **Paso 3 (Autenticación y subida):** inicio de sesión real con Supabase Auth, lectura del rol desde `public.profiles` y subida a GitHub/Vercel.
## Estructura de módulos y Portal del Empleado
- **Resumen principal (`app/page.tsx`):** pantalla inicial tras iniciar sesión, adaptada al rol activo.
- **Comercial y operaciones:** `clientes`, `obras`, `viabilidad`, `facturacion` (con `facturacion/presupuestos` y `facturacion/albaranes`).
- **Campo, flota y equipo:** `informes-diarios`, `vehiculos`, `operarios`, `control-de-horas`, `vacaciones`.
- **Finanzas:** `cobros`, `gastos`, `control-financiero`.
- **Portal del empleado (`portal-empleado`):** espacio enfocado a operarios y consulta personal sin recargarles con menús administrativos.
- **Nota de usuarios:** muchos usuarios tendrán correos ficticios (por ejemplo, `@nexuserp.local`) creados en Supabase Auth y vinculados en `public.profiles`.

## Registro de avances
- **Paso 4 (Estructura de rutas):** generadas las carpetas y `page.tsx` iniciales de módulos, facturación (`presupuestos` y `albaranes`) y `portal-empleado`.
## Estructura definitiva de carpetas (`app/`)
Se vuelve a la organización clásica de rutas del proyecto, sustituyendo `albaranes` por `informes-diarios`:
- `ajustes`
- `clientes`
- `facturacion`
- `fichajes`
- `gasoleo`
- `gastos`
- `informes-diarios`
- `iniciar-sesion`
- `obras`
- `operarios`
- `partes`
- `portal-empleado`
- `precios`
- `resumen`
- `vacaciones`
- `vehiculos`
- `viabilidad`

## Registro de avances
- **Paso 4 (Estructura definitiva):** restaurada la estructura clásica de 17 carpetas en `app/`, cambiando `albaranes` por `informes-diarios`, manteniendo los roles (`admin`: todo; `jefe`: ver y crear sin modificar ni borrar; `operario`: solo lectura en los apartados asignados).
GUARDADO / ESTADO ACTUAL - LLABRÉS POCOVÍ (12/12/2026)

- Base de datos (Supabase):
  * Trigger on_auth_user_created y función handle_new_user() actualizados para rellenar email y rol en public.profiles sin violar NOT NULL.
  * 13 operarios creados (OP.01 a OP.13) con correos @llabrespocovi.local y rol 'operario'.
  * Usuario de jefe creado (jefe@llabrespocovi.local) con rol 'jefe', además del usuario 'admin'.
  * Borrado / filtrado de fichajes de prueba para que cada operario vea solo lo suyo.

- Frontend (Next.js / VS Code):
  * ModuloShell.tsx: sin destello inicial de admin (usa cargandoRol), navegación filtrada por rol, nombre de la empresa "Llabrés Pocoví" y botón Cerrar sesión redirigiendo a /iniciar-sesion.
  * FichajesPage: filtra registros por usuario conectado, asigna el operario de sesión y oculta/restringe exportar CSV para operarios.
  * /iniciar-sesion (app/iniciar-sesion/page.tsx): sin correo previo ni "Nexus", con nombre de la empresa y redirección según rol.