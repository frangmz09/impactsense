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
