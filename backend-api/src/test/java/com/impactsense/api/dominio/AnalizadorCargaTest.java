package com.impactsense.api.dominio;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class AnalizadorCargaTest {

    static final ZoneId ZONA = ZoneId.of("America/Argentina/Buenos_Aires");
    static final LocalDate HOY = LocalDate.of(2026, 11, 24);
    static final Instant AHORA = HOY.atTime(12, 0).atZone(ZONA).toInstant();

    static ResumenSesion sesion(int diasAtras, double pta, int zancadas) {
        return new ResumenSesion(AHORA.minus(Duration.ofDays(diasAtras)), Modo.SINGLE,
                Map.of(Lado.IZQ, new MetricasCalculadas(pta + 1, pta, 0.005, zancadas, 0, false)), null);
    }

    @Test
    void conMenosDeTresSemanasDeDatosNoHayRelacion() {
        CargaSemanal carga = AnalizadorCarga.calcular(List.of(sesion(1, 6.0, 100), sesion(8, 6.0, 100)), HOY, ZONA);

        assertThat(carga.ultimos7Dias()).isCloseTo(600, within(1e-9));
        assertThat(carga.semanasConDatos()).isEqualTo(2);
        assertThat(carga.ratioAgudaCronica()).isNull();
    }

    @Test
    void relacionAgudaCronicaConCuatroSemanas() {
        CargaSemanal carga = AnalizadorCarga.calcular(List.of(
                sesion(0, 8.0, 150), // 1200
                sesion(7, 6.0, 100), // 600
                sesion(14, 6.0, 100),
                sesion(21, 6.0, 100),
                sesion(30, 9.0, 1000)), // fuera de las 4 semanas: no cuenta
                HOY, ZONA);

        assertThat(carga.ultimos7Dias()).isCloseTo(1200, within(1e-9));
        assertThat(carga.promedioSemanal4Semanas()).isCloseTo(750, within(1e-9));
        assertThat(carga.ratioAgudaCronica()).isCloseTo(1.6, within(1e-9));
        assertThat(carga.semanasConDatos()).isEqualTo(4);
    }
}
