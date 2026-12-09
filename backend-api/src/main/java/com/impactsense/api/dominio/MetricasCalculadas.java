package com.impactsense.api.dominio;

/** Métricas de una pierna en una sesión. */
public record MetricasCalculadas(
        double ptaMax,
        double ptaPromedio,
        double vilrGms,
        int zancadas,
        double pctZancadasRiesgo,
        boolean superoUmbral) {

    /** Carga de impacto de la pierna: suma del PTA de todas las zancadas (g). */
    public double cargaImpacto() {
        return ptaPromedio * zancadas;
    }

    public Semaforo semaforo() {
        return UmbralesBiomecanicos.semaforoPara(ptaPromedio);
    }
}
