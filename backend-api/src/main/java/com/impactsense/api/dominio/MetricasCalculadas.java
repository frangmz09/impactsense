package com.impactsense.api.dominio;

/** Métricas de una pierna en una sesión. */
public record MetricasCalculadas(
        double ptaMax,
        double ptaPromedio,
        double vilrGms,
        int zancadas,
        double pctZancadasRiesgo,
        boolean superoUmbral) {

    public Semaforo semaforo() {
        return UmbralesBiomecanicos.semaforoPara(ptaPromedio);
    }
}
