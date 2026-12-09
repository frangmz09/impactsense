# Despliegue en la nube y CI

Objetivo: que backend y portal estén online para la defensa (link para el jurado, sin depender de la PC) y que
cada cambio corra todas las pruebas solo.

| Pieza | Dónde | Plan | A tener en cuenta |
|---|---|---|---|
| Base de datos | **Neon** (Postgres) | Free: sin vencimiento, 1 GB por proyecto | Se suspende a los 5 min sin uso y vuelve en menos de un segundo |
| Backend | **Render**, web service con Docker | Free: 512 MB | **Se duerme a los 15 min sin tráfico**; la primera petición después tarda cerca de un minuto |
| Portal | **Render**, sitio estático | Free | No se duerme |
| CI | **GitHub Actions** | Gratis en repos públicos y con minutos incluidos en privados | — |

Por qué Neon y no la Postgres de Render: la Postgres gratis de Render vence a los 30 días de creada.

Configuración en el repo: `render.yaml` (blueprint de Render) y el workflow de CI en `docs/ci-github-actions.yml`.
Hay que copiarlo a mano a `.github/workflows/ci.yml`:

```powershell
mkdir .github\workflows -Force
copy docs\ci-github-actions.yml .github\workflows\ci.yml
```

## 1. Subir el repo a GitHub

1. En github.com → **New repository** → nombre `TFG-Telemetria-IoT`, **Private**, sin README ni .gitignore.
2. En la carpeta del repo:

```powershell
git remote add origin https://github.com/<tu-usuario>/TFG-Telemetria-IoT.git
git push -u origin master
```

Con el primer push arranca el CI (pestaña **Actions**). Corre cuatro trabajos:

- `mvn test` del backend;
- el backend levantado con H2 más `emular-corredor.mjs` (seis historias y reglas de acceso);
- las pruebas del simulador y del plan;
- el build del portal.

El `.env` de la app y `node_modules` no se suben: están en `.gitignore`.

## 2. Base de datos en Neon

1. neon.com → **Sign up** → **New project**: nombre `impactsense`, Postgres 17, región **AWS US East (N. Virginia)**
   (la misma zona que el backend en Render, para que las consultas no crucen el continente).
2. **Connect** → copiá los datos de conexión. Neon los muestra como
   `postgresql://USUARIO:CLAVE@HOST/BASE?sslmode=require`. Spring los necesita separados:
   - `DATABASE_URL` = `jdbc:postgresql://HOST/BASE?sslmode=require`
   - `DATABASE_USERNAME` = `USUARIO`
   - `DATABASE_PASSWORD` = `CLAVE`

Las tablas las crea el backend al arrancar (`ddl-auto: update`).

## 3. Backend y portal en Render

1. render.com → **Sign up with GitHub** y dale acceso al repo.
2. **New → Blueprint** → elegí el repo. Render lee `render.yaml` y propone dos servicios:
   `impactsense-api` y `impactsense-portal`.
3. Te pide los valores marcados como secretos:
   - `DATABASE_URL`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`: los de Neon.
   - `IMPACTSENSE_CORS_ORIGENES`: `https://impactsense-portal.onrender.com`
   - `VITE_API_URL`: `https://impactsense-api.onrender.com`
   - `IMPACTSENSE_JWT_SECRET` se genera solo.
4. **Apply**. El backend tarda unos minutos la primera vez (compila con Maven adentro del Docker).

Si Render le agrega un sufijo a algún nombre (porque `impactsense-api` ya existe), corregí las dos URLs en
**Environment** de cada servicio y volvé a desplegar el portal: `VITE_API_URL` se fija al compilarlo.

## 4. Verificar

- `https://impactsense-api.onrender.com/actuator/health` → `{"status":"UP"}`
- El portal en `https://impactsense-portal.onrender.com` → crear una cuenta de profesional.
- Opcional, para tener datos de muestra (quedan marcados `[SIMULADO]`):

```powershell
cd backend-api
node scripts/emular-corredor.mjs --url https://impactsense-api.onrender.com
```

## 5. La app apuntando a la nube

En `app-mobile/.env`: `EXPO_PUBLIC_API_URL=https://impactsense-api.onrender.com`. Así funciona desde un
teléfono real en cualquier red, no solo en la misma Wi-Fi que la PC. Para instalarla en un Android sin cable:
`eas build -p android --profile preview` (genera un APK; el perfil ya está en `eas.json`).

## El día de la defensa

- Abrí `/actuator/health` del backend **5 minutos antes** para despertarlo (si no, la primera pantalla tarda
  cerca de un minuto). Mientras se está mostrando no se vuelve a dormir.
- Tené el emulador con los scripts de `probar\` como plan B si falla la conexión del aula.
