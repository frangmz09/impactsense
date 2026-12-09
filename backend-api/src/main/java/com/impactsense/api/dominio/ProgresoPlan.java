package com.impactsense.api.dominio;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * Avance del plan de reentrenamiento: se toma la evaluación inicial más reciente y las sesiones del plan
 * posteriores a ella. reduccionPct compara el PTA promedio de la última sesión con el de la evaluación.
 */
public record ProgresoPlan(
        Instant inicioPlan,
        double ptaInicial,
        double objetivoG,
        int sesionesCompletadas,
        Double ptaUltimaSesion,
        Double reduccionPct,
        List<SesionPlan> sesiones) {

    public static final int SESIONES_DEL_PLAN = 8;
    /** Objetivo del protocolo: mantener los picos por debajo del 50 % del PTA de la evaluación. */
    public static final double FRACCION_OBJETIVO = 0.5;

    /** null si no hay una evaluación inicial. */
    public static ProgresoPlan desde(List<SesionPlan> todas) {
        SesionPlan evaluacion = todas.stream()
                .filter(s -> s.numero() == 0)
                .max(Comparator.comparing(SesionPlan::inicio))
                .orElse(null);
        if (evaluacion == null) {
            return null;
        }
        List<SesionPlan> delPlan = new ArrayList<>(todas.stream()
                .filter(s -> s.numero() >= 1 && s.numero() <= SESIONES_DEL_PLAN)
                .filter(s -> s.inicio().isAfter(evaluacion.inicio()))
                .sorted(Comparator.comparing(SesionPlan::inicio))
                .toList());
        int completadas = (int) delPlan.stream().mapToInt(SesionPlan::numero).distinct().count();
        Double ultima = delPlan.isEmpty() ? null : delPlan.get(delPlan.size() - 1).ptaPromedio();
        Double reduccion = ultima == null || evaluacion.ptaPromedio() <= 0
                ? null
                : (evaluacion.ptaPromedio() - ultima) / evaluacion.ptaPromedio() * 100.0;
        List<SesionPlan> serie = new ArrayList<>();
        serie.add(evaluacion);
        serie.addAll(delPlan);
        return new ProgresoPlan(evaluacion.inicio(), evaluacion.ptaPromedio(),
                evaluacion.ptaPromedio() * FRACCION_OBJETIVO, completadas, ultima, reduccion, List.copyOf(serie));
    }
}
