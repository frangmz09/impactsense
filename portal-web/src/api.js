// Cliente del backend de ImpactSense para el portal del profesional.
// Usa los endpoints /api/auth/** y /api/profesional/** (solo rol PROFESIONAL).

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8080').replace(/\/+$/, '');
const CLAVE_SESION = 'impactsense_portal_sesion';

export class ErrorApi extends Error {
  constructor(mensaje, status = 0) {
    super(mensaje);
    this.status = status;
  }
}

export function urlApi() {
  return API_URL;
}

// ---------- sesión del profesional (en este navegador) ----------
// localStorage puede no estar disponible (modo privado, iframes): se usa con try/catch.

export function leerSesion() {
  try {
    const sesion = JSON.parse(localStorage.getItem(CLAVE_SESION));
    if (!sesion || !sesion.token) return null;
    if (sesion.expiraEnMs && Date.now() > sesion.expiraEnMs) return null;
    return sesion;
  } catch {
    return null;
  }
}

function guardarSesion(tokenResponse) {
  const sesion = {
    token: tokenResponse.token,
    usuario: tokenResponse.usuario,
    expiraEnMs: tokenResponse.expiraEnSegundos ? Date.now() + tokenResponse.expiraEnSegundos * 1000 : null,
  };
  try {
    localStorage.setItem(CLAVE_SESION, JSON.stringify(sesion));
  } catch {
    /* sin almacenamiento: la sesión dura lo que la pestaña */
  }
  return sesion;
}

export function cerrarSesion() {
  try {
    localStorage.removeItem(CLAVE_SESION);
  } catch {
    /* nada que borrar */
  }
}

// ---------- HTTP ----------

async function pedir(ruta, { metodo = 'GET', token, cuerpo, comoTexto = false } = {}) {
  let respuesta;
  try {
    respuesta = await fetch(`${API_URL}${ruta}`, {
      method: metodo,
      headers: {
        ...(cuerpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
    });
  } catch {
    throw new ErrorApi(`No se pudo conectar con el servidor (${API_URL}). ¿Está prendido el backend?`);
  }

  const texto = await respuesta.text();
  if (respuesta.ok) {
    if (comoTexto) return texto;
    return texto ? JSON.parse(texto) : null;
  }

  // Errores en formato problem+json: { detail, errores? }
  let datos = null;
  try {
    datos = texto ? JSON.parse(texto) : null;
  } catch {
    /* no era JSON */
  }
  if (respuesta.status === 401 && token) {
    throw new ErrorApi('Tu sesión venció. Volvé a iniciar sesión.', 401);
  }
  const detalle =
    (datos && Array.isArray(datos.errores) && datos.errores.join(' · ')) ||
    (datos && datos.detail) ||
    `Error ${respuesta.status}`;
  throw new ErrorApi(detalle, respuesta.status);
}

// ---------- autenticación ----------

function soloProfesionales(tokenResponse) {
  if (tokenResponse.usuario.rol !== 'PROFESIONAL') {
    throw new ErrorApi(
      'Esta cuenta es de atleta. El portal es para profesionales: el atleta usa la app y desde ahí comparte sus datos con vos.'
    );
  }
  return guardarSesion(tokenResponse);
}

export async function iniciarSesion(email, password) {
  return soloProfesionales(
    await pedir('/api/auth/login', { metodo: 'POST', cuerpo: { email: email.trim(), password } })
  );
}

export async function registrarProfesional(nombre, email, password) {
  return soloProfesionales(
    await pedir('/api/auth/registro', {
      metodo: 'POST',
      cuerpo: { nombre: nombre.trim(), email: email.trim(), password, rol: 'PROFESIONAL' },
    })
  );
}

// ---------- datos de los atletas vinculados ----------

export function listarAtletas(token) {
  return pedir('/api/profesional/atletas', { token });
}

export function panelDeAtleta(token, atletaId) {
  return pedir(`/api/profesional/atletas/${atletaId}/panel`, { token });
}

export function sesionesDeAtleta(token, atletaId, tamanio = 50) {
  return pedir(`/api/profesional/atletas/${atletaId}/sesiones?pagina=0&tamanio=${tamanio}`, { token });
}

export function csvDeSesion(token, atletaId, sesionId) {
  return pedir(`/api/profesional/atletas/${atletaId}/sesiones/${sesionId}/csv`, { token, comoTexto: true });
}

// ---------- código de invitación ----------

export function obtenerCodigo(token) {
  return pedir('/api/profesional/codigo', { token });
}

export function generarCodigoNuevo(token) {
  return pedir('/api/profesional/codigo', { metodo: 'POST', token });
}

// ---------- indicación para el atleta (nota + límite de PTA) ----------

export function leerIndicacion(token, atletaId) {
  return pedir(`/api/profesional/atletas/${atletaId}/indicacion`, { token });
}

export function guardarIndicacion(token, atletaId, { nota, limitePtaG }) {
  return pedir(`/api/profesional/atletas/${atletaId}/indicacion`, {
    metodo: 'PUT',
    token,
    cuerpo: { nota: nota || null, limitePtaG: limitePtaG ?? null },
  });
}

// ---------- sesiones revisadas ----------

export function marcarRevisada(token, atletaId, sesionId, revisada) {
  return pedir(`/api/profesional/atletas/${atletaId}/sesiones/${sesionId}/revision`, {
    metodo: revisada ? 'PUT' : 'DELETE',
    token,
  });
}

export function marcarTodasRevisadas(token, atletaId) {
  return pedir(`/api/profesional/atletas/${atletaId}/sesiones/revision`, { metodo: 'POST', token });
}
