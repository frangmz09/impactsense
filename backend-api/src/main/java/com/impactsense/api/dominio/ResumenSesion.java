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
        Double indiceSimetriaPct) {

    public double maxPctZancadasRiesgo() {
        return metricasPorLado.values().stream()
                .mapToDouble(MetricasCalculadas::pctZancadasRiesgo)
                .max()
                .orElse(0.0);
    }
}
