package com.impactsense.api.sesion;

import com.impactsense.api.dominio.Lado;
import com.impactsense.api.dominio.MetricasCalculadas;
import com.impactsense.api.dominio.Semaforo;

public record MetricaLadoResponse(
        Lado lado,
        double ptaMax,
        double ptaPromedio,
        double vilrGms,
        int zancadas,
        double pctZancadasRiesgo,
        boolean superoUmbral,
        Semaforo semaforo) {

    public static MetricaLadoResponse de(MetricaLado metricaLado) {
        MetricasCalculadas m = metricaLado.aMetricas();
        return new MetricaLadoResponse(metricaLado.getLado(), m.ptaMax(), m.ptaPromedio(), m.vilrGms(),
                m.zancadas(), m.pctZancadasRiesgo(), m.superoUmbral(), m.semaforo());
    }
}
