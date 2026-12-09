import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import * as Api from './api';

// "Compartir con mi profesional": el atleta ingresa el código que le pasó su
// kinesiólogo o entrenador (lo ve en el portal web, ej. K7P-4QX) o su email, y
// desde ese momento el profesional ve su panel semanal, sus consejos y su
// historial. Puede dejar de compartir cuando quiera. Usa /api/vinculos.
export function CompartirProfesional({ cuenta, colors, onSesionVencida }) {
  const [vinculos, setVinculos] = useState([]);
  const [email, setEmail] = useState('');
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');

  const manejarError = useCallback(
    (e) => {
      if (e.requiereLogin && onSesionVencida) onSesionVencida();
      setError(e.message || 'Error inesperado.');
    },
    [onSesionVencida]
  );

  const cargar = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      setVinculos(await Api.listarVinculos(cuenta.token));
    } catch (e) {
      manejarError(e);
    } finally {
      setCargando(false);
    }
  }, [cuenta, manejarError]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const compartir = async () => {
    if (!email.trim()) {
      setError('Ingresá el código que te pasó tu profesional (o su email).');
      return;
    }
    setCargando(true);
    setError('');
    setMensaje('');
    try {
      const nuevo = await Api.compartirCon(cuenta.token, email);
      setEmail('');
      setMensaje(`Listo: ${nuevo.profesional.nombre} ya puede ver tu progreso.`);
      setVinculos(await Api.listarVinculos(cuenta.token));
    } catch (e) {
      manejarError(e);
    } finally {
      setCargando(false);
    }
  };

  const dejarDeCompartir = async (vinculo) => {
    setCargando(true);
    setError('');
    setMensaje('');
    try {
      await Api.dejarDeCompartir(cuenta.token, vinculo.id);
      setMensaje(`Dejaste de compartir con ${vinculo.profesional.nombre}.`);
      setVinculos((actuales) => actuales.filter((v) => v.id !== vinculo.id));
    } catch (e) {
      manejarError(e);
    } finally {
      setCargando(false);
    }
  };

  return (
    <View style={[styles.seccion, { borderColor: colors.border }]}>
      <Text style={[styles.subtitulo, { color: colors.textPrimary }]}>Compartir con mi profesional</Text>
      <Text style={[styles.texto, { color: colors.textSecondary }]}>
        Tu kinesiólogo o entrenador ve tu progreso semanal, los consejos y tu historial desde el portal
        web, y te puede dejar indicaciones. Pedile su código: lo ve arriba a la derecha en el portal.
      </Text>

      {vinculos.length === 0 && !cargando ? (
        <Text style={[styles.texto, { color: colors.textSecondary, fontStyle: 'italic' }]}>
          Todavía no compartís tus datos con nadie.
        </Text>
      ) : (
        vinculos.map((v) => (
          <View key={v.id} style={[styles.fila, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.nombre, { color: colors.textPrimary }]} numberOfLines={1}>
                {v.profesional.nombre}
              </Text>
              <Text style={[styles.email, { color: colors.textSecondary }]} numberOfLines={1}>
                {v.profesional.email}
              </Text>
              {v.indicacion && v.indicacion.nota ? (
                <Text style={[styles.email, { color: colors.textPrimary, marginTop: 4 }]} numberOfLines={3}>
                  «{v.indicacion.nota}»
                </Text>
              ) : null}
            </View>
            <TouchableOpacity onPress={() => dejarDeCompartir(v)} disabled={cargando} accessibilityLabel={`Dejar de compartir con ${v.profesional.nombre}`}>
              <Text style={[styles.quitar, { color: colors.dangerText }]}>Dejar de compartir</Text>
            </TouchableOpacity>
          </View>
        ))
      )}

      <TextInput
        style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.textPrimary }]}
        placeholder="Código (ej. K7P-4QX) o email"
        placeholderTextColor={colors.textSecondary}
        autoCapitalize={email.includes('@') ? 'none' : 'characters'}
        autoCorrect={false}
        keyboardType={email.includes('@') ? 'email-address' : 'default'}
        value={email}
        onChangeText={setEmail}
      />
      <TouchableOpacity
        style={[styles.boton, { backgroundColor: colors.accent, opacity: cargando ? 0.6 : 1 }]}
        onPress={compartir}
        disabled={cargando}
      >
        <Text style={styles.botonTexto}>Compartir</Text>
      </TouchableOpacity>

      {cargando && <ActivityIndicator color={colors.accent} />}
      {!!error && <Text style={[styles.texto, { color: colors.dangerText }]}>{error}</Text>}
      {!!mensaje && <Text style={[styles.texto, { color: colors.successText }]}>{mensaje}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  seccion: { borderTopWidth: 1, paddingTop: 14, gap: 10 },
  subtitulo: { fontSize: 15, fontWeight: '800', textAlign: 'center' },
  texto: { fontSize: 13, textAlign: 'center', lineHeight: 19 },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  nombre: { fontSize: 14, fontWeight: '700' },
  email: { fontSize: 12 },
  quitar: { fontSize: 12, fontWeight: '700' },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14 },
  boton: { paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  botonTexto: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
});
