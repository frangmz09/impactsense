# ImpactSense API (backend)

Backend propio de ImpactSense: **usuarios + JWT**, **historial de sesiones** (single y bilateral), **comparación semanal con semáforo**, **motor de consejos basado en reglas** y **vínculo atleta–profesional** (base del portal web).

Stack: Java 17+ · Spring Boot 3.5 · Spring Data JPA · Spring Security (JWT HS256) · PostgreSQL en producción / H2 en memoria en desarrollo.

## Correrlo en tu PC

Requisitos: JDK 17 o superior (`java -version`).

- **IntelliJ**: *File → Open* → elegir `backend-api/pom.xml` → "Open as Project". Correr `ImpactSenseApiApplication`. Para los tests: clic derecho en `src/test/java` → *Run 'All Tests'*.
- **Consola** (si tenés Maven): `mvn test` y después `mvn spring-boot:run`.

Arranca en `http://localhost:8080` con el perfil `dev`: base H2 en memoria, que se borra al apagarlo. No hace falta instalar ninguna base de datos.

> Las pruebas (`mvn test`) corren en GitHub Actions en cada push; ver el README principal.

### Prueba de punta a punta sin hardware

Con el servidor levantado: `node scripts/emular-corredor.mjs`. Simula cuatro corredores (estable, empeora,
asimetría con dos nodos y un solo nodo alternando pierna) con dos semanas de sesiones generadas por el gemelo
del firmware, y verifica métricas, panel semanal, consejos, portal del profesional y reglas de acceso.
Detalle en `docs/pruebas-con-emulador.md`.

## Endpoints

Todos menos registro, login y health piden el header `Authorization: Bearer <token>`.

| Método | Ruta | Qué hace |
|---|---|---|
| POST | `/api/auth/registro` | Crea la cuenta (`rol`: `ATLETA` por defecto, o `PROFESIONAL`) y devuelve el token |
| POST | `/api/auth/login` | Devuelve el token |
| GET | `/api/auth/yo` | Datos del usuario del token |
| POST | `/api/sesiones` | Guarda un ensayo. **El servidor calcula las métricas** a partir de las muestras |
| GET | `/api/sesiones?pagina=0&tamanio=20` | Historial propio, más reciente primero |
| GET | `/api/sesiones/{id}` | Una sesión |
| GET | `/api/sesiones/{id}/csv` | CSV con el mismo formato que exporta la app (+ columna `Lado`) |
| DELETE | `/api/sesiones/{id}` | Borra una sesión |
| GET | `/api/analisis/panel` | Últimos 7 días vs. 7 anteriores + semáforo + consejos |
| POST | `/api/vinculos` | El atleta comparte sus datos con un profesional: `{"codigo": "K7P-4QX"}` (código de invitación) o `{"emailProfesional": "..."}` |
| GET | `/api/vinculos` | Profesionales vinculados, cada uno con su `indicacion` vigente (nota + `limitePtaG`) o `null` |
| DELETE | `/api/vinculos/{id}` | Deja de compartir |
| GET | `/api/profesional/codigo` | (rol PROFESIONAL) Su código de invitación (se crea la primera vez) |
| POST | `/api/profesional/codigo` | (PROFESIONAL) Código nuevo; el anterior deja de servir (los vínculos hechos siguen) |
| GET | `/api/profesional/atletas` | (rol PROFESIONAL) Atletas vinculados, con `sesionesSinRevisar` |
| GET / PUT | `/api/profesional/atletas/{id}/indicacion` | (PROFESIONAL) Nota (≤ 1000) y límite de PTA (2–20 g) para el atleta; con los dos vacíos se borra |
| PUT / DELETE | `/api/profesional/atletas/{id}/sesiones/{sesionId}/revision` | (PROFESIONAL) Marca o desmarca una sesión como revisada |
| POST | `/api/profesional/atletas/{id}/sesiones/revision` | (PROFESIONAL) Marca todas como revisadas → `{"marcadas": n}` |
| GET | `/api/profesional/atletas/{id}/panel` | (PROFESIONAL) Panel del atleta |
| GET | `/api/profesional/atletas/{id}/sesiones` | (PROFESIONAL) Historial del atleta; cada sesión trae `revisada` (para el atleta es `null`) |
| GET | `/api/profesional/atletas/{id}/sesiones/{sesionId}/csv` | (PROFESIONAL) CSV de una sesión |
| GET | `/actuator/health` | Estado del servicio (para Railway/Render) |

Los errores salen en formato RFC 7807 (`application/problem+json`), con un campo `errores` cuando falla la validación.

### Lo que manda la app al terminar un ensayo

```json
{
  "inicio": "2026-11-13T21:30:00Z",
  "duracionSegundos": 1800,
  "modo": "BILATERAL",
  "umbralG": 10.0,
  "etiqueta": "Fondo suave",
  "lados": [
    { "lado": "IZQ", "muestras": [5.1, 5.4, 6.0, 5.8] },
    { "lado": "DER", "muestras": [6.2, 6.5, 7.1, 6.9] }
  ]
}
```

- `SINGLE`: un solo elemento en `lados`, con la pierna que el usuario eligió en el toggle de la app ("¿En qué pierna lo llevás hoy?").
- `BILATERAL`: los dos lados. El servidor calcula el índice de simetría.
- `muestras`: el PTA (g) de cada zancada, tal como llega por BLE. En la app ya están en `metrics.perSide[lado].muestras`.

### Prueba rápida con curl

```bash
curl -s -X POST localhost:8080/api/auth/registro -H "Content-Type: application/json" \
  -d '{"email":"fran@test.com","password":"clave-segura-123","nombre":"Fran"}'
# copiar el "token" de la respuesta
curl -s localhost:8080/api/analisis/panel -H "Authorization: Bearer <token>"
```

## Decisiones de diseño (para defender en el TFG)

- **El servidor recalcula todo desde las muestras crudas.** La app manda los PTA por zancada, no métricas ya calculadas: el backend es la única fuente de verdad, se puede re-analizar el historial si cambian los umbrales, y el portal del profesional ve exactamente los mismos números. `CalculadoraMetricas` replica la lógica de `finalizeTrial()` de la app (mismo VILR que en el paper).
- **Índice de simetría sobre el PTA promedio** de cada pierna, no sobre el máximo: el máximo es una sola zancada y puede ser un pisotón atípico.
- **Comparación con ventanas móviles** (últimos 7 días vs. los 7 anteriores), no semanas calendario: tiene sentido cualquier día que se consulte. PTA y % en riesgo se ponderan por cantidad de zancadas.
- **Consejos por reglas, sin machine learning**: cada consejo se explica con una regla y un umbral (`MotorConsejos` + `UmbralesBiomecanicos`). Reglas actuales:
  1. PTA promedio semanal en amarillo (más de 7,5 g) o rojo (8 g o más), según los rangos del paper.
  2. VILR promedio semanal un 20% o más arriba de la semana anterior.
  3. Las 3 últimas sesiones con más del 30% de las zancadas en zona de riesgo.
  4. **Opción A (dos sensores):** índice de simetría mayor a 15% en 2 de las últimas 3 sesiones bilaterales.
  5. **Opción B (un sensor):** alternando de pierna entre sesiones, compara el PTA promedio de cada pierna en los últimos 14 días; si siempre se usa la misma pierna, sugiere alternar.
- Los umbrales de simetría y de consejos son **orientativos, no validados clínicamente**, y están todos en una sola clase para ajustarlos con más datos.
- La lógica de análisis (`dominio/`) es Java puro, sin Spring: se testea sin levantar el servidor.
- Un profesional sin vínculo recibe 404 (no 403) para no revelar qué atletas existen.

## Producción (Neon / Railway / Supabase como base Postgres)

Variables de entorno:

| Variable | Ejemplo |
|---|---|
| `SPRING_PROFILES_ACTIVE` | `prod` |
| `DATABASE_URL` | `jdbc:postgresql://ep-xxxx.sa-east-1.aws.neon.tech/impactsense?sslmode=require` |
| `DATABASE_USERNAME` / `DATABASE_PASSWORD` | los que da el proveedor |
| `IMPACTSENSE_JWT_SECRET` | 32 caracteres o más, aleatorios |
| `IMPACTSENSE_CORS_ORIGENES` | URL del portal web, ej. `https://portal-impactsense.vercel.app` |

Ojo: Neon y Railway muestran la URL como `postgresql://usuario:clave@host/base`. Para Spring va en formato JDBC (`jdbc:postgresql://host/base?sslmode=require`) y el usuario y la clave en sus propias variables.

El `Dockerfile` arma la imagen con perfil `prod`. El esquema se crea solo (`ddl-auto: update`), que alcanza para el TFG; para un producto real convendría migraciones con Flyway.

## Próximos pasos

1. ~~Correr `mvn test`~~: 22/22 OK (22/11/2026).
2. ~~App: login y envío de sesiones~~: hecho, con cola offline y pantalla "Mi progreso".
3. ~~Portal web del profesional~~: `portal-web/` (React + Vite). En la app, Cuenta → Compartir con mi profesional.
4. Desplegar: backend en Railway/Render con Postgres (Neon) y el portal como sitio estático.
