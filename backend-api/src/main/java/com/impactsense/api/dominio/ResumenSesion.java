package com.impactsense.api.dominio;

import java.time.Instant;
import java.util.Map;

/**
 * Vista mínima de una sesión para el análisis (independiente de JPA).
 * En modo SINGLE el mapa tiene una sola entrada: la pierna que indicó el usuario.
 */
public record ResumenSesion(
        Instant inicio,
        Modo modo,
        Map<Lado, MetricasCalculadas> metricasPorLado,
        Double indiceSimetriaPct,
        Double cadenciaPpm) {

    /** Sesiones sin datos de cadencia (las anteriores a que la app mandara los tiempos de cada zancada). */
    public ResumenSesion(Instant inicio, Modo modo, Map<Lado, MetricasCalculadas> metricasPorLado,
                         Double indiceSimetriaPct) {
        this(inicio, modo, metricasPorLado, indiceSimetriaPct, null);
    }

    /** Suma del PTA de todas las zancadas de la sesión, de las dos piernas si hay dos sensores. */
    public double cargaImpacto() {
        return metricasPorLado.values().stream().mapToDouble(MetricasCalculadas::cargaImpacto).sum();
    }

    public int zancadas() {
        return metricasPorLado.values().stream().mapToInt(MetricasCalculadas::zancadas).sum();
    }

    public double maxPctZancadasRiesgo() {
        return metricasPorLado.values().stream()
                .mapToDouble(MetricasCalculadas::pctZancadasRiesgo)
                .max()
                .orElse(0.0);
    }
}
