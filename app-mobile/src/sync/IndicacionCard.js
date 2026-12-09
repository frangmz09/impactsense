import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

// Tarjeta "Indicación de tu kinesiólogo" en la pantalla en reposo. La deja el
// profesional desde el portal web: una nota y, opcionalmente, un límite de PTA que
// la app aplica a las alertas. Si el atleta movió el slider, ofrece volver a ese límite.
export function IndicacionCard({ indicacion, colors, limiteActual, onAplicarLimite }) {
  if (!indicacion) return null;
  const { profesional, nota, limitePtaG, actualizadaEn } = indicacion;
  const fecha = formatoFecha(actualizadaEn);
  const tieneLimite = typeof limitePtaG === 'number';
  const limiteAplicado = tieneLimite && Math.abs(limiteActual - limitePtaG) < 0.05;

  return (
    <View style={[styles.caja, { backgroundColor: colors.accentSoftBg, borderColor: colors.accent }]}>
      <Text style={[styles.titulo, { color: colors.accent }]}>
        Indicación de {profesional}
        {fecha ? ` · ${fecha}` : ''}
      </Text>
      {!!nota && <Text style={[styles.nota, { color: colors.textPrimary }]}>{nota}</Text>}
      {tieneLimite && (
        <View style={styles.fila}>
          <Text style={[styles.limite, { color: colors.textSecondary }]}>
            Límite de PTA: {limitePtaG.toFixed(1).replace('.', ',')} g
            {limiteAplicado ? ' · aplicado a las alertas' : ''}
          </Text>
          {!limiteAplicado && (
            <TouchableOpacity
              style={[styles.boton, { borderColor: colors.accent }]}
              onPress={() => onAplicarLimite(limitePtaG)}
            >
              <Text style={[styles.botonTexto, { color: colors.accent }]}>Usar este límite</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}

function formatoFecha(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

const styles = StyleSheet.create({
  caja: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 8 },
  titulo: { fontSize: 12, fontWeight: '800', letterSpacing: 0.3, textTransform: 'uppercase' },
  nota: { fontSize: 15, lineHeight: 21 },
  fila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' },
  limite: { fontSize: 13, fontWeight: '600', flexShrink: 1 },
  boton: { borderWidth: 1, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 12 },
  botonTexto: { fontSize: 13, fontWeight: '700' },
});
