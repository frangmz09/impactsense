// El estado del plan de reentrenamiento se guarda en el teléfono (además, cada
// sesión sube al backend con su número, y el profesional la ve en el portal).
import * as FileSystem from 'expo-file-system/legacy';

const ARCHIVO = `${FileSystem.documentDirectory}impactsense_plan.json`;

export async function cargarPlan() {
  try {
    const info = await FileSystem.getInfoAsync(ARCHIVO);
    if (!info.exists) return null;
    return JSON.parse(await FileSystem.readAsStringAsync(ARCHIVO));
  } catch (error) {
    console.warn('No se pudo leer el plan:', error);
    return null;
  }
}

export async function guardarPlan(estado) {
  await FileSystem.writeAsStringAsync(ARCHIVO, JSON.stringify(estado));
}

export async function borrarPlan() {
  await FileSystem.deleteAsync(ARCHIVO, { idempotent: true });
}
