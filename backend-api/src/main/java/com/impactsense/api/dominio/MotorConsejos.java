package com.impactsense.api.dominio;

import static com.impactsense.api.dominio.UmbralesBiomecanicos.AUMENTO_CADENCIA_MAX_PCT;
import static com.impactsense.api.dominio.UmbralesBiomecanicos.AUMENTO_CADENCIA_MIN_PCT;
import static com.impactsense.api.dominio.UmbralesBiomecanicos.PCT_ZANCADAS_RIESGO_ALERTA;
import static com.impactsense.api.dominio.UmbralesBiomecanicos.RATIO_CARGA_ATENCION;
import static com.impactsense.api.dominio.UmbralesBiomecanicos.SIMETRIA_ALERTA_PCT;
import static com.impactsense.api.dominio.UmbralesBiomecanicos.SUBIDA_VILR_ALERTA_PCT;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

/**
 * Motor de consejos basado en reglas fijas sobre métricas ya calculadas.
 * Deliberadamente sin machine learning: cada consejo se puede explicar y
 * defender con una regla y un umbral concretos.
 */
public final class MotorConsejos {

    private static final Locale AR = Locale.forLanguageTag("es-AR");

    private MotorConsejos() {
    }

    public static List<Consejo> evaluar(List<ResumenSesion> sesiones, ComparacionSemanal comparacion,
                                        LocalDate hoy, ZoneId zona) {
        List<ResumenSesion> recientes = sesiones.stream()
                .sorted(Comparator.comparing(ResumenSesion::inicio).reversed())
                .toList();

        if (recientes.isEmpty()) {
            return List.of(new Consejo("SIN_DATOS", NivelConsejo.INFO,
                    "Todavía no hay sesiones registradas. Hacé tu primera medición para empezar a ver tendencias."));
        }

        List<Consejo> consejos = new ArrayList<>();
        reglaPtaSemanal(comparacion).ifPresent(consejos::add);
        reglaVilrEnSubida(comparacion).ifPresent(consejos::add);
        reglaZonaDeRiesgoSostenida(recientes).ifPresent(consejos::add);
        reglaAsimetriaBilateral(recientes).ifPresent(consejos::add);
        reglaBalanceConUnSensor(recientes, hoy, zona).ifPresent(consejos::add);
        reglaCargaEnSubida(AnalizadorCarga.calcular(recientes, hoy, zona)).ifPresent(consejos::add);
        reglaCadencia(comparacion).ifPresent(consejos::add);

        if (consejos.stream().allMatch(c -> c.nivel() == NivelConsejo.INFO)) {
            consejos.add(new Consejo("TODO_EN_RANGO", NivelConsejo.INFO,
                    "Tus métricas recientes están dentro de los rangos de referencia. Seguí progresando de a poco."));
        }

        consejos.sort(Comparator.comparing(Consejo::nivel));
        return List.copyOf(consejos);
    }

    /** Semáforo del PTA promedio de los últimos 7 días contra los rangos del paper. */
    static Optional<Consejo> reglaPtaSemanal(ComparacionSemanal comparacion) {
        VentanaSemanal actual = comparacion.actual();
        if (actual.semaforo() == Semaforo.ROJO) {
            return Optional.of(new Consejo("PTA_EN_ZONA_DE_RIESGO", NivelConsejo.ALERTA, String.format(AR,
                    "Tu PTA promedio de los últimos 7 días es de %.1f g, en la zona de riesgo (8 g o más). "
                            + "Revisá técnica de carrera, calzado y superficie, y considerá bajar la carga.",
                    actual.ptaPromedio())));
        }
        if (actual.semaforo() == Semaforo.AMARILLO) {
            return Optional.of(new Consejo("PTA_SOBRE_RANGO_NORMAL", NivelConsejo.ATENCION, String.format(AR,
                    "Tu PTA promedio de los últimos 7 días (%.1f g) está por encima del rango normal (hasta 7,5 g). "
                            + "Prestale atención en las próximas salidas.",
                    actual.ptaPromedio())));
        }
        return Optional.empty();
    }

    /**
     * Carga de impacto de los últimos 7 días 1,5 veces o más por encima del promedio semanal de 4 semanas
     * (relación aguda:crónica, Gabbett 2016). Orientativo: ATENCION, no ALERTA.
     */
    static Optional<Consejo> reglaCargaEnSubida(CargaSemanal carga) {
        if (carga.ratioAgudaCronica() == null || carga.ratioAgudaCronica() < RATIO_CARGA_ATENCION) {
            return Optional.empty();
        }
        return Optional.of(new Consejo("CARGA_EN_SUBIDA", NivelConsejo.ATENCION, String.format(AR,
                "Tu carga de impacto de los últimos 7 días es %.1f veces tu promedio semanal del último mes. "
                        + "Los aumentos bruscos de carga se asocian con más lesiones: subí el volumen de a poco.",
                carga.ratioAgudaCronica())));
    }

    /**
     * Con el PTA semanal por encima del rango normal y una cadencia conocida, sugiere subirla un 5-10 %
     * (Heiderscheit et al. 2011: con +5 % y +10 % bajó la energía absorbida por la rodilla).
     */
    static Optional<Consejo> reglaCadencia(ComparacionSemanal comparacion) {
        VentanaSemanal actual = comparacion.actual();
        if (actual.cadenciaPpm() == null
                || (actual.semaforo() != Semaforo.AMARILLO && actual.semaforo() != Semaforo.ROJO)) {
            return Optional.empty();
        }
        double cadencia = actual.cadenciaPpm();
        return Optional.of(new Consejo("SUBIR_CADENCIA", NivelConsejo.INFO, String.format(AR,
                "Tu cadencia promedio es de %.0f pasos por minuto. Probá subirla un 5 a 10 %% (%.0f a %.0f pasos/min) "
                        + "manteniendo el ritmo: pasos más cortos y más frecuentes reducen la carga en cada apoyo.",
                cadencia, cadencia * (1 + AUMENTO_CADENCIA_MIN_PCT / 100), cadencia * (1 + AUMENTO_CADENCIA_MAX_PCT / 100))));
    }

    /** VILR promedio de la semana un 20% o más por encima del de la semana anterior. */
    static Optional<Consejo> reglaVilrEnSubida(ComparacionSemanal comparacion) {
        Double variacion = comparacion.variacionVilrPct();
        if (variacion == null || variacion < SUBIDA_VILR_ALERTA_PCT) {
            return Optional.empty();
        }
        return Optional.of(new Consejo("VILR_EN_SUBIDA", NivelConsejo.ATENCION, String.format(AR,
                "Tu tasa de carga (VILR) promedio subió un %.0f%% respecto de la semana anterior. "
                        + "Considerá bajar el volumen o la intensidad unos días.",
                variacion)));
    }

    /** Las 3 sesiones más recientes con más del 30% de las zancadas en zona de riesgo. */
    static Optional<Consejo> reglaZonaDeRiesgoSostenida(List<ResumenSesion> recientes) {
        if (recientes.size() < 3) {
            return Optional.empty();
        }
        boolean todasEnRiesgo = recientes.subList(0, 3).stream()
                .allMatch(s -> s.maxPctZancadasRiesgo() > PCT_ZANCADAS_RIESGO_ALERTA);
        if (!todasEnRiesgo) {
            return Optional.empty();
        }
        return Optional.of(new Consejo("ZONA_DE_RIESGO_SOSTENIDA", NivelConsejo.ALERTA,
                "Tus últimas 3 sesiones tuvieron más del 30% de las zancadas en zona de riesgo (8 g o más). "
                        + "Consultá a tu fisioterapeuta antes de seguir aumentando la carga."));
    }

    /** Opción A: en al menos 2 de las últimas 3 sesiones bilaterales, |índice de simetría| > 15%. */
    static Optional<Consejo> reglaAsimetriaBilateral(List<ResumenSesion> recientes) {
        List<ResumenSesion> bilaterales = recientes.stream()
                .filter(s -> s.modo() == Modo.BILATERAL && s.indiceSimetriaPct() != null)
                .limit(3)
                .toList();
        if (bilaterales.size() < 2) {
            return Optional.empty();
        }
        List<Double> fueraDeRango = bilaterales.stream()
                .map(ResumenSesion::indiceSimetriaPct)
                .filter(i -> Math.abs(i) > SIMETRIA_ALERTA_PCT)
                .toList();
        if (fueraDeRango.size() < 2) {
            return Optional.empty();
        }
        double promedio = fueraDeRango.stream().mapToDouble(Double::doubleValue).average().orElse(0.0);
        Lado dominante = promedio > 0 ? Lado.DER : Lado.IZQ;
        return Optional.of(new Consejo("ASIMETRIA_ENTRE_PIERNAS", NivelConsejo.ATENCION, String.format(AR,
                "En %d de tus últimas %d sesiones con dos sensores, la pierna %s absorbió en promedio un %.0f%% "
                        + "más de impacto que la otra. Puede reflejar una compensación (por ejemplo, después de "
                        + "una lesión): conviene comentarlo con un profesional.",
                fueraDeRango.size(), bilaterales.size(), dominante.nombre(), Math.abs(promedio))));
    }

    /**
     * Opción B: con un solo sensor que se alterna de pierna entre sesiones,
     * compara el PTA promedio de cada pierna en los últimos 14 días. Es una
     * estimación entre sesiones distintas, no dentro de una misma corrida.
     */
    static Optional<Consejo> reglaBalanceConUnSensor(List<ResumenSesion> recientes, LocalDate hoy, ZoneId zona) {
        LocalDate desde = hoy.minusDays(13);
        Map<Lado, List<MetricasCalculadas>> porLado = new EnumMap<>(Lado.class);
        int sesionesSingle = 0;

        for (ResumenSesion sesion : recientes) {
            if (sesion.modo() != Modo.SINGLE || sesion.inicio().atZone(zona).toLocalDate().isBefore(desde)) {
                continue;
            }
            sesionesSingle++;
            sesion.metricasPorLado().forEach((lado, metricas) ->
                    porLado.computeIfAbsent(lado, l -> new ArrayList<>()).add(metricas));
        }

        if (sesionesSingle < 2) {
            return Optional.empty();
        }

        List<MetricasCalculadas> izq = porLado.getOrDefault(Lado.IZQ, List.of());
        List<MetricasCalculadas> der = porLado.getOrDefault(Lado.DER, List.of());

        if (izq.size() < 2 || der.size() < 2) {
            if (izq.isEmpty() || der.isEmpty()) {
                return Optional.of(new Consejo("ALTERNAR_PIERNA", NivelConsejo.INFO,
                        "Para estimar el balance entre piernas con un solo sensor, alterná la pierna en la que "
                                + "lo usás entre sesiones (se elige en la app antes de medir)."));
            }
            return Optional.empty();
        }

        double indice = CalculadoraMetricas.indiceSimetriaPct(ptaPonderado(izq), ptaPonderado(der));
        if (Math.abs(indice) > SIMETRIA_ALERTA_PCT) {
            Lado dominante = indice > 0 ? Lado.DER : Lado.IZQ;
            return Optional.of(new Consejo("ASIMETRIA_ENTRE_SESIONES", NivelConsejo.ATENCION, String.format(AR,
                    "Comparando tus sesiones con un solo sensor de los últimos 14 días (%d con la izquierda y %d con "
                            + "la derecha), la pierna %s promedia un %.0f%% más de impacto. Es una estimación entre "
                            + "salidas distintas: para confirmarla, lo ideal es medir con dos sensores a la vez.",
                    izq.size(), der.size(), dominante.nombre(), Math.abs(indice))));
        }
        return Optional.of(new Consejo("BALANCE_ENTRE_SESIONES_OK", NivelConsejo.INFO, String.format(AR,
                "Alternando el sensor entre piernas en los últimos 14 días, el impacto entre ambas está parejo "
                        + "(diferencia de %.0f%%).",
                Math.abs(indice))));
    }

    private static double ptaPonderado(List<MetricasCalculadas> metricas) {
        int zancadas = metricas.stream().mapToInt(MetricasCalculadas::zancadas).sum();
        return metricas.stream().mapToDouble(m -> m.ptaPromedio() * m.zancadas()).sum() / zancadas;
    }
}
