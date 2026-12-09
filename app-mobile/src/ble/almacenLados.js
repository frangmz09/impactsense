// Qué nodo es el izquierdo y cuál el derecho, guardado en el teléfono:
// { "ImpactSense-3F2A": "IZQ", "ImpactSense-91C0": "DER" }.
import * as FileSystem from 'expo-file-system/legacy';

const ARCHIVO = `${FileSystem.documentDirectory}impactsense_lados.json`;

export async function cargarLados() {
  try {
    const info = await FileSystem.getInfoAsync(ARCHIVO);
    if (!info.exists) return {};
    const datos = JSON.parse(await FileSystem.readAsStringAsync(ARCHIVO));
    return datos && typeof datos === 'object' ? datos : {};
  } catch (error) {
    console.warn('No se pudo leer la asignación de lados:', error);
    return {};
  }
}

export async function guardarLados(lados) {
  try {
    await FileSystem.writeAsStringAsync(ARCHIVO, JSON.stringify(lados));
  } catch (error) {
    console.warn('No se pudo guardar la asignación de lados:', error);
  }
}
