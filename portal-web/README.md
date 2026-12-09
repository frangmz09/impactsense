# ImpactSense · Portal profesional

Frontend web para kinesiólogos y entrenadores. Consume la misma API que la app (`backend-api/`), con las rutas
`/api/profesional/**` (solo rol `PROFESIONAL`). No usa Expo ni nada nativo: React + Vite.

## Qué hace

- **Cuenta de profesional**: registro e inicio de sesión. Una cuenta de atleta no puede entrar.
- **Lista de atletas ordenada por prioridad**: primero los que están en zona de riesgo o tienen alertas, con el
  semáforo de los últimos 7 días y la cantidad de alertas.
- **Panel del atleta**: últimos 7 días contra los 7 anteriores (PTA, VILR, % de zancadas en riesgo), variación
  semanal, consejos y alertas del motor de reglas.
- **Evolución del PTA** por sesión y por pierna, sobre las bandas del paper (normal 4,2–7,5 g; riesgo ≥ 8 g).
- **Historial** con PTA por pierna, máximo, % en riesgo e índice de simetría, y **descarga del CSV** de cada sesión
  (mismo formato que exporta la app). Las sesiones hechas con nodos simulados se marcan como «simulada».

El atleta decide con quién comparte: en la app, **Cuenta → Compartir con mi profesional**, con el email de la
cuenta de profesional. Puede dejar de compartir cuando quiera; el profesional no puede ver a nadie que no lo haya
autorizado (el backend responde 404).

## Correrlo

Requisitos: Node 20.19 o superior y el backend corriendo (`backend-api`, `mvn spring-boot:run`).

```powershell
cd portal-web
npm install
npm run dev        # http://localhost:5173
```

O doble clic en `probar\6-portal.cmd`.

El puerto 5173 ya está habilitado por CORS en el backend. Si el backend está en otra dirección, copiar
`.env.example` como `.env` y cambiar `VITE_API_URL`.

Para probar con datos: `node backend-api/scripts/emular-corredor.mjs` crea una kinesióloga con cuatro atletas
vinculados. Entrar con `kinesiologa@sim.impactsense.test` (clave `simulacion-1234`).

## Producción

`npm run build` genera `dist/`, un sitio estático que se puede subir a Vercel, Netlify o Cloudflare Pages.
Antes de compilar, `VITE_API_URL` tiene que apuntar al backend desplegado, y en el backend la variable
`IMPACTSENSE_CORS_ORIGENES` tiene que incluir la URL del portal.

## Decisiones

- **Sin librerías de gráficos ni de rutas**: el gráfico es SVG propio (unas 100 líneas) y la navegación es una
  sola pantalla con la lista y el detalle. Menos dependencias que mantener y que justificar en la defensa.
- **La sesión vive en `localStorage`** del navegador (token JWT de 7 días). «Salir» la borra.
- **Todo lo clínico lo calcula el backend**: el portal solo muestra. Los umbrales viven en
  `UmbralesBiomecanicos.java`; los que aparecen en las leyendas son los mismos del paper.
