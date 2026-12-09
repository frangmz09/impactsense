package com.impactsense.api.dominio;

import java.time.LocalDate;

/** Promedios de un período de 7 días. Los Double son null si no hubo sesiones. */
public record VentanaSemanal(
        LocalDate desde,
        LocalDate hasta,
        int sesiones,
        Double ptaPromedio,
        Double vilrPromedio,
        Double pctZancadasRiesgo,
        Semaforo semaforo,
        Double cadenciaPpm,
        Double cargaImpacto) {
}
