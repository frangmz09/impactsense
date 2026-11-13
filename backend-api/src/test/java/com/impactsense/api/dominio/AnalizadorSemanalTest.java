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

class AnalizadorSemanalTest {

    static final ZoneId ZONA = ZoneId.of("America/Argentina/Buenos_Aires");
    static final LocalDate HOY = LocalDate.of(2026, 11, 13);
    static final Instant AHORA = HOY.atTime(12, 0).atZone(ZONA).toInstant();

    static ResumenSesion single(Duration hace, Lado lado, double ptaPromedio, int zancadas, double vilr) {
        return new ResumenSesion(AHORA.minus(hace), Modo.SINGLE,
                Map.of(lado, new MetricasCalculadas(ptaPromedio + 1, ptaPromedio, vilr, zancadas, 0, false)), null);
    }

    @Test
    void comparaLosUltimos7DiasContraLos7Anteriores() {
        List<ResumenSesion> sesiones = List.of(
                single(Duration.ofDays(1), Lado.IZQ, 6.0, 100, 0.006),
                single(Duration.ofDays(2), Lado.IZQ, 7.0, 300, 0.006),
                single(Duration.ofDays(8), Lado.IZQ, 5.0, 100, 0.004),
                single(Duration.ofDays(20), Lado.IZQ, 9.0, 100, 0.010));

        ComparacionSemanal c = AnalizadorSemanal.comparar(sesiones, HOY, ZONA);

        assertThat(c.actual().sesiones()).isEqualTo(2);
        // PTA ponderado por zancadas: (6*100 + 7*300) / 400
        assertThat(c.actual().ptaPromedio()).isCloseTo(6.75, within(1e-9));
        assertThat(c.actual().semaforo()).isEqualTo(Semaforo.VERDE);
        assertThat(c.anterior().sesiones()).isEqualTo(1);
        assertThat(c.variacionVilrPct()).isCloseTo(50.0, within(1e-9));
        assertThat(c.actual().desde()).isEqualTo(HOY.minusDays(6));
        assertThat(c.anterior().hasta()).isEqualTo(HOY.minusDays(7));
    }

    @Test
    void sinSesionesDevuelveNulosEnVezDeCeros() {
        ComparacionSemanal c = AnalizadorSemanal.comparar(List.of(), HOY, ZONA);

        assertThat(c.actual().sesiones()).isZero();
        assertThat(c.actual().ptaPromedio()).isNull();
        assertThat(c.actual().semaforo()).isNull();
        assertThat(c.variacionPtaPct()).isNull();
    }
}
