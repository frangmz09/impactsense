package com.impactsense.api.dominio;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class MotorConsejosTest {

    static final ZoneId ZONA = ZoneId.of("America/Argentina/Buenos_Aires");
    static final LocalDate HOY = LocalDate.of(2026, 11, 13);
    static final Instant AHORA = HOY.atTime(12, 0).atZone(ZONA).toInstant();

    static ResumenSesion single(Duration hace, Lado lado, double ptaPromedio, double pctRiesgo, double vilr) {
        return new ResumenSesion(AHORA.minus(hace), Modo.SINGLE,
                Map.of(lado, new MetricasCalculadas(ptaPromedio + 1, ptaPromedio, vilr, 100, pctRiesgo, false)), null);
    }

    static ResumenSesion bilateral(Duration hace, double izq, double der) {
        Map<Lado, MetricasCalculadas> m = new EnumMap<>(Lado.class);
        m.put(Lado.IZQ, new MetricasCalculadas(izq + 1, izq, 0.004, 100, 0, false));
        m.put(Lado.DER, new MetricasCalculadas(der + 1, der, 0.004, 100, 0, false));
        return new ResumenSesion(AHORA.minus(hace), Modo.BILATERAL, m, CalculadoraMetricas.indiceSimetriaPct(izq, der));
    }

    static List<Consejo> evaluar(List<ResumenSesion> sesiones) {
        return MotorConsejos.evaluar(sesiones, AnalizadorSemanal.comparar(sesiones, HOY, ZONA), HOY, ZONA);
    }

    static List<String> codigos(List<Consejo> consejos) {
        return consejos.stream().map(Consejo::codigo).toList();
    }

    @Test
    void sinSesionesInvitaAMedir() {
        assertThat(codigos(evaluar(List.of()))).containsExactly("SIN_DATOS");
    }

    @Test
    void subidaDeVilrMayorAl20PorCientoDisparaAtencion() {
        List<Consejo> consejos = evaluar(List.of(
                single(Duration.ofDays(1), Lado.IZQ, 6.0, 0, 0.006),
                single(Duration.ofDays(8), Lado.IZQ, 6.0, 0, 0.004)));

        assertThat(codigos(consejos)).contains("VILR_EN_SUBIDA").doesNotContain("TODO_EN_RANGO");
    }

    @Test
    void tresSesionesSeguidasEnZonaDeRiesgoEsLaAlertaPrincipal() {
        List<Consejo> consejos = evaluar(List.of(
                single(Duration.ofHours(1), Lado.IZQ, 6.0, 35, 0.005),
                single(Duration.ofHours(30), Lado.IZQ, 6.0, 40, 0.005),
                single(Duration.ofHours(60), Lado.IZQ, 6.0, 31, 0.005)));

        assertThat(consejos.get(0).codigo()).isEqualTo("ZONA_DE_RIESGO_SOSTENIDA");
        assertThat(consejos.get(0).nivel()).isEqualTo(NivelConsejo.ALERTA);
    }

    @Test
    void ptaSemanalEnRojoUsaFormatoArgentino() {
        List<Consejo> consejos = evaluar(List.of(single(Duration.ofHours(2), Lado.DER, 8.4, 10, 0.005)));

        assertThat(consejos.get(0).codigo()).isEqualTo("PTA_EN_ZONA_DE_RIESGO");
        assertThat(consejos.get(0).mensaje()).contains("8,4 g");
    }

    @Test
    void opcionA_asimetriaEnDosDeTresSesionesBilaterales() {
        List<Consejo> consejos = evaluar(List.of(
                bilateral(Duration.ofHours(1), 5.0, 6.0),
                bilateral(Duration.ofHours(30), 5.0, 6.2),
                bilateral(Duration.ofHours(60), 5.0, 5.1)));

        Consejo asimetria = consejos.stream()
                .filter(c -> c.codigo().equals("ASIMETRIA_ENTRE_PIERNAS"))
                .findFirst()
                .orElseThrow();
        assertThat(asimetria.mensaje()).contains("2 de tus últimas 3").contains("pierna derecha");
    }

    @Test
    void opcionB_alternandoUnSoloSensorEstimaElBalance() {
        List<Consejo> desbalance = evaluar(List.of(
                single(Duration.ofDays(1), Lado.IZQ, 5.0, 0, 0.005),
                single(Duration.ofDays(2), Lado.DER, 6.5, 0, 0.005),
                single(Duration.ofDays(3), Lado.IZQ, 5.0, 0, 0.005),
                single(Duration.ofDays(4), Lado.DER, 6.5, 0, 0.005)));
        assertThat(codigos(desbalance)).contains("ASIMETRIA_ENTRE_SESIONES");

        List<Consejo> parejo = evaluar(List.of(
                single(Duration.ofDays(1), Lado.IZQ, 6.0, 0, 0.005),
                single(Duration.ofDays(2), Lado.DER, 6.1, 0, 0.005),
                single(Duration.ofDays(3), Lado.IZQ, 6.0, 0, 0.005),
                single(Duration.ofDays(4), Lado.DER, 6.1, 0, 0.005)));
        assertThat(codigos(parejo)).contains("BALANCE_ENTRE_SESIONES_OK", "TODO_EN_RANGO");
    }

    @Test
    void opcionB_siempreLaMismaPiernaSugiereAlternar() {
        List<Consejo> consejos = evaluar(List.of(
                single(Duration.ofDays(1), Lado.IZQ, 6.0, 0, 0.005),
                single(Duration.ofDays(2), Lado.IZQ, 6.0, 0, 0.005)));

        assertThat(codigos(consejos)).contains("ALTERNAR_PIERNA");
    }

    static ResumenSesion conCadencia(Duration hace, double ptaPromedio, double cadencia) {
        return new ResumenSesion(AHORA.minus(hace), Modo.SINGLE,
                Map.of(Lado.IZQ, new MetricasCalculadas(ptaPromedio + 1, ptaPromedio, 0.005, 100, 0, false)), null,
                cadencia);
    }

    @Test
    void conPtaAltoYCadenciaConocidaSugiereSubirlaUn5a10PorCiento() {
        List<Consejo> consejos = evaluar(List.of(conCadencia(Duration.ofHours(2), 7.8, 160)));

        Consejo cadencia = consejos.stream().filter(c -> c.codigo().equals("SUBIR_CADENCIA")).findFirst().orElseThrow();
        assertThat(cadencia.nivel()).isEqualTo(NivelConsejo.INFO);
        assertThat(cadencia.mensaje()).contains("160 pasos").contains("168 a 176");
    }

    @Test
    void conPtaNormalNoOpinaSobreLaCadencia() {
        assertThat(codigos(evaluar(List.of(conCadencia(Duration.ofHours(2), 6.0, 160)))))
                .doesNotContain("SUBIR_CADENCIA")
                .contains("TODO_EN_RANGO");
    }

    @Test
    void subidaBruscaDeLaCargaDeImpactoDisparaAtencion() {
        // Esta semana: 3 salidas; las 3 semanas anteriores: 1 por semana. Todas de 100 zancadas a 6 g.
        List<Consejo> consejos = evaluar(List.of(
                single(Duration.ofDays(1), Lado.IZQ, 6.0, 0, 0.005),
                single(Duration.ofDays(3), Lado.IZQ, 6.0, 0, 0.005),
                single(Duration.ofDays(5), Lado.IZQ, 6.0, 0, 0.005),
                single(Duration.ofDays(9), Lado.IZQ, 6.0, 0, 0.005),
                single(Duration.ofDays(16), Lado.IZQ, 6.0, 0, 0.005),
                single(Duration.ofDays(23), Lado.IZQ, 6.0, 0, 0.005)));

        // aguda 1800 / crónica (1800 + 600 + 600 + 600) / 4 = 900 -> 2,0
        Consejo carga = consejos.stream().filter(c -> c.codigo().equals("CARGA_EN_SUBIDA")).findFirst().orElseThrow();
        assertThat(carga.mensaje()).contains("2,0 veces");
    }

    @Test
    void cargaParejaNoDisparaElConsejoDeCarga() {
        assertThat(codigos(evaluar(List.of(
                single(Duration.ofDays(1), Lado.IZQ, 6.0, 0, 0.005),
                single(Duration.ofDays(9), Lado.IZQ, 6.0, 0, 0.005),
                single(Duration.ofDays(16), Lado.IZQ, 6.0, 0, 0.005),
                single(Duration.ofDays(23), Lado.IZQ, 6.0, 0, 0.005)))))
                .doesNotContain("CARGA_EN_SUBIDA");
    }
}
