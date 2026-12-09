package com.impactsense.api.dominio;

/**
 * Umbrales de referencia. Los de PTA salen de los rangos citados en el paper;
 * los de simetría y consejos son orientativos (no validados clínicamente) y
 * están pensados para ajustarse a futuro con más datos.
 */
public final class UmbralesBiomecanicos {

    private UmbralesBiomecanicos() {
    }

    /** Límite superior del rango normal de PTA en carrera estable (paper: 4,2 a 7,5 g). */
    public static final double PTA_NORMAL_MAX_G = 7.5;

    /** Desde este valor se considera zona de riesgo (paper: más de 8 a 10 g). */
    public static final double PTA_RIESGO_G = 8.0;

    /** Igual que ABRUPT_RISE_THRESHOLD en app-mobile/App.js: app y backend calculan el VILR igual. */
    public static final double SUBIDA_ABRUPTA_G = 0.5;

    /** Igual que SAMPLE_INTERVAL_MS en app-mobile/App.js. */
    public static final double INTERVALO_MUESTREO_MS = 500.0;

    /** Igual que SYMMETRY_ALERT_THRESHOLD_PCT en app-mobile/App.js. */
    public static final double SIMETRIA_ALERTA_PCT = 15.0;

    public static final double SUBIDA_VILR_ALERTA_PCT = 20.0;

    public static final double PCT_ZANCADAS_RIESGO_ALERTA = 30.0;

    // --- Cadencia (Heiderscheit et al., Med Sci Sports Exerc 2011;43(2):296-302) ---
    /** Rango plausible de contactos por minuto de UNA pierna en carrera (fuera de esto, la cadencia se descarta). */
    public static final double CONTACTOS_MIN_POR_PIERNA = 60.0;
    public static final double CONTACTOS_MAX_POR_PIERNA = 120.0;
    /** Mínimo de zancadas de una pierna para estimar la cadencia. */
    public static final int ZANCADAS_MIN_CADENCIA = 10;
    /** Aumento de cadencia sugerido cuando el PTA está alto: +5 % a +10 % sobre la propia. */
    public static final double AUMENTO_CADENCIA_MIN_PCT = 5.0;
    public static final double AUMENTO_CADENCIA_MAX_PCT = 10.0;

    // --- Carga de impacto acumulada (Gabbett, Br J Sports Med 2016;50:273-280) ---
    /**
     * Relación aguda:crónica (últimos 7 días / promedio semanal de las últimas 4 semanas) desde la cual se
     * sugiere progresar más despacio. Orientativo: la relación está cuestionada en la literatura
     * (Impellizzeri et al., Sports Med 2021;51:581-592), por eso dispara un consejo de ATENCIÓN, no una alerta.
     */
    public static final double RATIO_CARGA_ATENCION = 1.5;
    /** Semanas (de las 4) con datos necesarias para calcular la relación aguda:crónica. */
    public static final int SEMANAS_MIN_CARGA = 3;

    /** Cota de cordura: el pico vectorial más alto medido en el drop test fue 25,18 g. */
    public static final double MAX_MUESTRA_G = 40.0;

    public static Semaforo semaforoPara(double ptaPromedioG) {
        if (ptaPromedioG >= PTA_RIESGO_G) {
            return Semaforo.ROJO;
        }
        if (ptaPromedioG > PTA_NORMAL_MAX_G) {
            return Semaforo.AMARILLO;
        }
        return Semaforo.VERDE;
    }
}
