package com.impactsense.api.dominio;

import static com.impactsense.api.dominio.UmbralesBiomecanicos.CONTACTOS_MAX_POR_PIERNA;
import static com.impactsense.api.dominio.UmbralesBiomecanicos.CONTACTOS_MIN_POR_PIERNA;
import static com.impactsense.api.dominio.UmbralesBiomecanicos.INTERVALO_MUESTREO_MS;
import static com.impactsense.api.dominio.UmbralesBiomecanicos.MAX_MUESTRA_G;
import static com.impactsense.api.dominio.UmbralesBiomecanicos.PTA_RIESGO_G;
import static com.impactsense.api.dominio.UmbralesBiomecanicos.SUBIDA_ABRUPTA_G;
import static com.impactsense.api.dominio.UmbralesBiomecanicos.ZANCADAS_MIN_CADENCIA;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Cálculo de métricas a partir de las muestras crudas (un PTA por zancada).
 * Replica exactamente la lógica de finalizeTrial() en app-mobile/App.js, para
 * que el servidor sea la fuente de verdad sin cambiar la definición de VILR
 * usada en el paper.
 */
public final class CalculadoraMetricas {

    private CalculadoraMetricas() {
    }

    public static MetricasCalculadas calcular(List<Double> muestras, double umbralG) {
        if (muestras == null || muestras.isEmpty()) {
            throw new IllegalArgumentException("Se necesita al menos una muestra.");
        }

        double max = Double.NEGATIVE_INFINITY;
        double suma = 0;
        int enRiesgo = 0;
        double sumaSubidas = 0;
        int subidas = 0;
        Double anterior = null;

        for (Double muestra : muestras) {
            if (muestra == null || !Double.isFinite(muestra) || muestra < 0 || muestra > MAX_MUESTRA_G) {
                throw new IllegalArgumentException("Muestra fuera de rango (0 a " + MAX_MUESTRA_G + " g): " + muestra);
            }
            max = Math.max(max, muestra);
            suma += muestra;
            if (muestra >= PTA_RIESGO_G) {
                enRiesgo++;
            }
            if (anterior != null) {
                double diferencia = muestra - anterior;
                if (diferencia > SUBIDA_ABRUPTA_G) {
                    sumaSubidas += diferencia;
                    subidas++;
                }
            }
            anterior = muestra;
        }

        int n = muestras.size();
        double vilr = subidas > 0 ? (sumaSubidas / subidas) / INTERVALO_MUESTREO_MS : 0.0;
        return new MetricasCalculadas(max, suma / n, vilr, n, enRiesgo * 100.0 / n, max > umbralG);
    }

    /**
     * Contactos por minuto de UNA pierna, a partir del momento en que llegó cada zancada (ms desde el
     * inicio del ensayo). Usa la MEDIANA del intervalo entre zancadas consecutivas: no la afectan una pausa
     * (semáforo, cordón) ni una zancada que no se detectó. Devuelve null si hay pocas zancadas o si el
     * resultado no es de carrera (menos de 60 o más de 120 contactos por minuto por pierna).
     */
    public static Double contactosPorMinuto(List<Long> tiemposMs) {
        if (tiemposMs == null || tiemposMs.size() < ZANCADAS_MIN_CADENCIA) {
            return null;
        }
        List<Long> intervalos = new ArrayList<>();
        for (int i = 1; i < tiemposMs.size(); i++) {
            long intervalo = tiemposMs.get(i) - tiemposMs.get(i - 1);
            if (intervalo > 0) {
                intervalos.add(intervalo);
            }
        }
        if (intervalos.size() < ZANCADAS_MIN_CADENCIA - 1) {
            return null;
        }
        Collections.sort(intervalos);
        int n = intervalos.size();
        double mediana = n % 2 == 1 ? intervalos.get(n / 2) : (intervalos.get(n / 2 - 1) + intervalos.get(n / 2)) / 2.0;
        double contactos = 60_000.0 / mediana;
        if (contactos < CONTACTOS_MIN_POR_PIERNA || contactos > CONTACTOS_MAX_POR_PIERNA) {
            return null;
        }
        return contactos;
    }

    /**
     * Cadencia total en pasos por minuto (las dos piernas). Con dos sensores es la suma de los contactos de
     * cada pierna; con uno solo, el doble de los de esa pierna (se asume que la otra pisa igual de seguido).
     */
    public static Double cadenciaPpm(Double contactosIzq, Double contactosDer) {
        if (contactosIzq != null && contactosDer != null) {
            return contactosIzq + contactosDer;
        }
        if (contactosIzq != null) {
            return 2 * contactosIzq;
        }
        if (contactosDer != null) {
            return 2 * contactosDer;
        }
        return null;
    }

    /**
     * Índice de simetría en %, positivo si la pierna derecha recibe más impacto.
     * Se calcula sobre el PTA PROMEDIO de cada pierna (más robusto que el máximo,
     * que puede ser una sola zancada atípica).
     */
    public static double indiceSimetriaPct(double ptaIzq, double ptaDer) {
        double promedio = (ptaIzq + ptaDer) / 2.0;
        return promedio > 0 ? (ptaDer - ptaIzq) / promedio * 100.0 : 0.0;
    }
}
