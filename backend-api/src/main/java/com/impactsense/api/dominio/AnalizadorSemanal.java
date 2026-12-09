package com.impactsense.api.dominio;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

/**
 * Compara los últimos 7 días (incluido hoy) contra los 7 días anteriores.
 * Se usan ventanas móviles en vez de semanas calendario para que la
 * comparación tenga sentido cualquier día que se consulte.
 */
public final class AnalizadorSemanal {

    private AnalizadorSemanal() {
    }

    public static ComparacionSemanal comparar(List<ResumenSesion> sesiones, LocalDate hoy, ZoneId zona) {
        VentanaSemanal actual = ventana(sesiones, hoy.minusDays(6), hoy, zona);
        VentanaSemanal anterior = ventana(sesiones, hoy.minusDays(13), hoy.minusDays(7), zona);
        return new ComparacionSemanal(
                actual,
                anterior,
                variacionPct(anterior.ptaPromedio(), actual.ptaPromedio()),
                variacionPct(anterior.vilrPromedio(), actual.vilrPromedio()));
    }

    static VentanaSemanal ventana(List<ResumenSesion> sesiones, LocalDate desde, LocalDate hasta, ZoneId zona) {
        List<ResumenSesion> dentro = sesiones.stream()
                .filter(s -> {
                    LocalDate dia = s.inicio().atZone(zona).toLocalDate();
                    return !dia.isBefore(desde) && !dia.isAfter(hasta);
                })
                .toList();

        List<MetricasCalculadas> metricas = dentro.stream()
                .flatMap(s -> s.metricasPorLado().values().stream())
                .toList();

        if (metricas.isEmpty()) {
            return new VentanaSemanal(desde, hasta, 0, null, null, null, null, null, null);
        }

        // PTA y % en riesgo son magnitudes por zancada: se ponderan por cantidad
        // de zancadas (una salida larga pesa más que una corta). El VILR es un
        // promedio por sesión y pierna, así que va sin ponderar.
        int zancadas = metricas.stream().mapToInt(MetricasCalculadas::zancadas).sum();
        double pta = metricas.stream().mapToDouble(m -> m.ptaPromedio() * m.zancadas()).sum() / zancadas;
        double riesgo = metricas.stream().mapToDouble(m -> m.pctZancadasRiesgo() * m.zancadas()).sum() / zancadas;
        double vilr = metricas.stream().mapToDouble(MetricasCalculadas::vilrGms).average().orElse(0.0);

        // Cadencia: promedio de las sesiones que la tienen, ponderado por zancadas.
        double sumaCadencia = 0;
        int zancadasConCadencia = 0;
        for (ResumenSesion sesion : dentro) {
            if (sesion.cadenciaPpm() != null) {
                sumaCadencia += sesion.cadenciaPpm() * sesion.zancadas();
                zancadasConCadencia += sesion.zancadas();
            }
        }
        Double cadencia = zancadasConCadencia > 0 ? sumaCadencia / zancadasConCadencia : null;
        double carga = dentro.stream().mapToDouble(ResumenSesion::cargaImpacto).sum();
        return new VentanaSemanal(desde, hasta, dentro.size(), pta, vilr, riesgo,
                UmbralesBiomecanicos.semaforoPara(pta), cadencia, carga);
    }

    static Double variacionPct(Double anterior, Double actual) {
        if (anterior == null || actual == null || anterior <= 0) {
            return null;
        }
        return (actual - anterior) / anterior * 100.0;
    }
}
