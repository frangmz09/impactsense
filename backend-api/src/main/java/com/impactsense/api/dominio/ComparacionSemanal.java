package com.impactsense.api.dominio;

/** Últimos 7 días contra los 7 anteriores. Las variaciones son null si falta alguna de las dos semanas. */
public record ComparacionSemanal(
        VentanaSemanal actual,
        VentanaSemanal anterior,
        Double variacionPtaPct,
        Double variacionVilrPct) {
}
