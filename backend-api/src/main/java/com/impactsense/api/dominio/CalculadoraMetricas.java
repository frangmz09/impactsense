package com.impactsense.api.dominio;

import static com.impactsense.api.dominio.UmbralesBiomecanicos.INTERVALO_MUESTREO_MS;
import static com.impactsense.api.dominio.UmbralesBiomecanicos.MAX_MUESTRA_G;
import static com.impactsense.api.dominio.UmbralesBiomecanicos.PTA_RIESGO_G;
import static com.impactsense.api.dominio.UmbralesBiomecanicos.SUBIDA_ABRUPTA_G;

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
     * Índice de simetría en %, positivo si la pierna derecha recibe más impacto.
     * Se calcula sobre el PTA PROMEDIO de cada pierna (más robusto que el máximo,
     * que puede ser una sola zancada atípica).
     */
    public static double indiceSimetriaPct(double ptaIzq, double ptaDer) {
        double promedio = (ptaIzq + ptaDer) / 2.0;
        return promedio > 0 ? (ptaDer - ptaIzq) / promedio * 100.0 : 0.0;
    }
}
