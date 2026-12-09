// Cliente del backend de ImpactSense (backend-api).
//
// La cuenta y la cola de sesiones se guardan como archivos JSON con
// expo-file-system, que ya está en el build de la app: no hace falta agregar
// dependencias nativas ni recompilar el dev client.
//
// Si EXPO_PUBLIC_API_URL está vacía, la sincronización queda desactivada y la
// app funciona exactamente igual que antes.

import * as FileSystem from 'expo-file-system/legacy';
import { crearCola } from './colaSesiones';

const API_URL = (process.env.EXPO_PUBLIC_API_URL || '').trim().replace(/\/+$/, '');
const TIMEOUT_MS = 15000;

const ARCHIVO_CUENTA = `${FileSystem.documentDirectory}impactsense_cuenta.json`;
const ARCHIVO_COLA = `${FileSystem.documentDirectory}impactsense_cola_sesiones.json`;

export function apiConfigurada() {
  return API_URL.length > 0;
}

export function urlApi() {
  return API_URL;
}

// ---------- archivos JSON ----------

async function leerJson(ruta, porDefecto) {
  try {
    const info = await FileSystem.getInfoAsync(ruta);
    if (!info.exists) return porDefecto;
    return JSON.parse(await FileSystem.readAsStringAsync(ruta));
  } catch (error) {
    console.warn('No se pudo leer', ruta, error);
    return porDefecto;
  }
}

async function escribirJson(ruta, valor) {
  await FileSystem.writeAsStringAsync(ruta, JSON.stringify(valor));
}

// ---------- HTTP ----------

async function pedir(ruta, { metodo = 'GET', token, cuerpo } = {}) {
  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), TIMEOUT_MS);
  try {
    const headers = { Accept: 'application/json' };
    if (cuerpo !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;

    const respuesta = await fetch(`${API_URL}${ruta}`, {
      method: metodo,
      headers,
      body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
      signal: controlador.signal,
    });

    let datos = null;
    const texto = await respuesta.text();
    if (texto) {
      try {
        datos = JSON.parse(texto);
      } catch {
        datos = { detail: texto };
      }
    }
    return { status: respuesta.status, ok: respuesta.ok, datos };
  } finally {
    clearTimeout(temporizador);
  }
}

// Los errores del backend vienen en formato problem+json: { detail, errores? }.
function mensajeDeError(resultado, porDefecto) {
  const datos = resultado && resultado.datos;
  if (datos && Array.isArray(datos.errores) && datos.errores.length > 0) {
    return datos.errores.join('\n');
  }
  return (datos && datos.detail) || porDefecto;
}

// ---------- cuenta ----------

export async function cargarCuenta() {
  const cuenta = await leerJson(ARCHIVO_CUENTA, null);
  if (!cuenta || !cuenta.token) return null;
  if (cuenta.expiraEnMs && Date.now() > cuenta.expiraEnMs) {
    await cerrarSesion();
    return null;
  }
  return cuenta;
}

async function guardarCuenta(tokenResponse) {
  const cuenta = {
    token: tokenResponse.token,
    usuario: tokenResponse.usuario,
    expiraEnMs: Date.now() + tokenResponse.expiraEnSegundos * 1000,
  };
  await escribirJson(ARCHIVO_CUENTA, cuenta);
  return cuenta;
}

export async function cerrarSesion() {
  await FileSystem.deleteAsync(ARCHIVO_CUENTA, { idempotent: true });
}

async function autenticar(ruta, cuerpo, mensajePorDefecto) {
  let resultado;
  try {
    resultado = await pedir(ruta, { metodo: 'POST', cuerpo });
  } catch (error) {
    throw new Error(`No se pudo conectar con el servidor (${API_URL}). ¿Está prendido y en la misma red?`);
  }
  if (!resultado.ok) {
    throw new Error(mensajeDeError(resultado, mensajePorDefecto));
  }
  return guardarCuenta(resultado.datos);
}

export function login(email, password) {
  return autenticar('/api/auth/login', { email: email.trim(), password }, 'Email o contraseña incorrectos.');
}

export function registrar(nombre, email, password) {
  return autenticar(
    '/api/auth/registro',
    { nombre: nombre.trim(), email: email.trim(), password },
    'No se pudo crear la cuenta.'
  );
}

// ---------- panel ----------

export async function obtenerPanel(token) {
  let resultado;
  try {
    resultado = await pedir('/api/analisis/panel', { token });
  } catch (error) {
    throw new Error('Sin conexión con el servidor.');
  }
  if (resultado.status === 401) {
    const error = new Error('Tu sesión venció. Volvé a iniciar sesión.');
    error.requiereLogin = true;
    throw error;
  }
  if (!resultado.ok) {
    throw new Error(mensajeDeError(resultado, 'No se pudo cargar el resumen.'));
  }
  return resultado.datos;
}

// ---------- compartir con un profesional (vínculos) ----------
// El atleta decide con quién comparte su historial: el profesional lo ve desde
// el portal web (portal-web/). Puede dejar de compartir cuando quiera.

async function pedirAutenticado(ruta, opciones, mensajePorDefecto) {
  let resultado;
  try {
    resultado = await pedir(ruta, opciones);
  } catch (error) {
    throw new Error('Sin conexión con el servidor.');
  }
  if (resultado.status === 401) {
    const error = new Error('Tu sesión venció. Volvé a iniciar sesión.');
    error.requiereLogin = true;
    throw error;
  }
  if (!resultado.ok) {
    throw new Error(mensajeDeError(resultado, mensajePorDefecto));
  }
  return resultado.datos;
}

export async function listarVinculos(token) {
  const datos = await pedirAutenticado('/api/vinculos', { token }, 'No se pudo cargar con quién compartís.');
  return Array.isArray(datos) ? datos : [];
}

// Acepta el código de invitación del profesional (ej. K7P-4QX) o su email.
export function compartirCon(token, codigoOEmail) {
  const valor = codigoOEmail.trim();
  const cuerpo = valor.includes('@') ? { emailProfesional: valor } : { codigo: valor };
  return pedirAutenticado(
    '/api/vinculos',
    { metodo: 'POST', token, cuerpo },
    'No se pudo compartir con ese profesional.'
  );
}

// Indicaciones vigentes de los profesionales con los que se comparte (nota y límite de PTA),
// la más reciente primero. Sin conexión devuelve [] y la app sigue igual.
export async function indicacionesVigentes(token) {
  const vinculos = await listarVinculos(token);
  return vinculos
    .filter((v) => v.indicacion && v.indicacion.actualizadaEn)
    .map((v) => ({ profesional: v.profesional.nombre, ...v.indicacion }))
    .sort((a, b) => String(b.actualizadaEn).localeCompare(String(a.actualizadaEn)));
}

export function dejarDeCompartir(token, vinculoId) {
  return pedirAutenticado(
    `/api/vinculos/${vinculoId}`,
    { metodo: 'DELETE', token },
    'No se pudo dejar de compartir.'
  );
}

// ---------- sesiones ----------

const cola = crearCola({
  leer: () => leerJson(ARCHIVO_COLA, []),
  escribir: (items) => escribirJson(ARCHIVO_COLA, items),
  enviar: (payload, token) => pedir('/api/sesiones', { metodo: 'POST', token, cuerpo: payload }),
});

export async function cantidadPendientes() {
  return (await cola.pendientes()).length;
}

// Guarda la sesión en la cola (nunca se pierde) e intenta subir todo lo pendiente.
export async function encolarYSincronizar(payload, token) {
  await cola.encolar(payload);
  return cola.sincronizar(token);
}

export function sincronizarPendientes(token) {
  return cola.sincronizar(token);
}
