package com.impactsense.api.dominio;

import static com.impactsense.api.dominio.UmbralesBiomecanicos.SEMANAS_MIN_CARGA;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;

/**
 * Carga de impacto de los últimos 7 días contra el promedio semanal de las últimas 4 semanas
 * (ventanas móviles de 7 días que terminan hoy, igual que AnalizadorSemanal).
 */
public final class AnalizadorCarga {

    private AnalizadorCarga() {
    }

    public static CargaSemanal calcular(List<ResumenSesion> sesiones, LocalDate hoy, ZoneId zona) {
        double[] cargaPorSemana = new double[4];
        boolean[] conDatos = new boolean[4];
        for (ResumenSesion sesion : sesiones) {
            long diasAtras = ChronoUnit.DAYS.between(sesion.inicio().atZone(zona).toLocalDate(), hoy);
            if (diasAtras < 0 || diasAtras > 27) {
                continue;
            }
            int semana = (int) (diasAtras / 7);
            cargaPorSemana[semana] += sesion.cargaImpacto();
            conDatos[semana] = true;
        }
        int semanasConDatos = 0;
        for (boolean b : conDatos) {
            if (b) {
                semanasConDatos++;
            }
        }
        double aguda = cargaPorSemana[0];
        if (semanasConDatos < SEMANAS_MIN_CARGA) {
            return new CargaSemanal(aguda, null, null, semanasConDatos);
        }
        // Las semanas sin sesiones cuentan como carga 0 (descanso), una vez que hay historia suficiente.
        double cronica = (cargaPorSemana[0] + cargaPorSemana[1] + cargaPorSemana[2] + cargaPorSemana[3]) / 4.0;
        Double ratio = cronica > 0 ? aguda / cronica : null;
        return new CargaSemanal(aguda, cronica, ratio, semanasConDatos);
    }
}
