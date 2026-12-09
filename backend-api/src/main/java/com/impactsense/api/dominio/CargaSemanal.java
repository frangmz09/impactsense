package com.impactsense.api.dominio;

/**
 * Carga de impacto acumulada: suma del PTA de todas las zancadas (g).
 * La relación aguda:crónica compara los últimos 7 días con el promedio semanal de las últimas 4 semanas
 * (Gabbett 2016). Es null mientras no haya al menos 3 semanas con datos.
 */
public record CargaSemanal(
        double ultimos7Dias,
        Double promedioSemanal4Semanas,
        Double ratioAgudaCronica,
        int semanasConDatos) {
}
