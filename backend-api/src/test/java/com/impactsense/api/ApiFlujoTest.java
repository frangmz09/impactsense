package com.impactsense.api;

import static org.hamcrest.Matchers.closeTo;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.matchesPattern;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Locale;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;

/** Recorre la API completa contra la base H2 en memoria (perfil dev). */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
class ApiFlujoTest {

    private static final String PASSWORD = "clave-segura-123";

    @Autowired
    private MockMvc mvc;

    @Autowired
    private ObjectMapper json;

    // ---------- helpers ----------

    private ResultActions registrarCon(String email, String rol) throws Exception {
        String body = """
                {"email": "%s", "password": "%s", "nombre": "Prueba", "rol": "%s"}
                """.formatted(email, PASSWORD, rol);
        return mvc.perform(post("/api/auth/registro").contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private JsonNode registrar(String rol) throws Exception {
        String email = "test-" + UUID.randomUUID() + "@impactsense.test";
        MvcResult resultado = registrarCon(email, rol).andExpect(status().isCreated()).andReturn();
        return json.readTree(resultado.getResponse().getContentAsString());
    }

    private static String bearer(JsonNode tokenResponse) {
        return "Bearer " + tokenResponse.get("token").asText();
    }

    private static long idDe(JsonNode tokenResponse) {
        return tokenResponse.get("usuario").get("id").asLong();
    }

    private static String sesion(String modo, String lados) {
        return """
                {"inicio": "%s", "duracionSegundos": 600, "modo": "%s", "umbralG": 8.0, "lados": [%s]}
                """.formatted(Instant.now().minus(1, ChronoUnit.HOURS), modo, lados);
    }

    private static final String IZQ = "{\"lado\": \"IZQ\", \"muestras\": [5.0, 5.0, 5.0, 5.0]}";
    private static final String DER = "{\"lado\": \"DER\", \"muestras\": [6.0, 6.0, 6.0, 6.0]}";

    private ResultActions postSesion(JsonNode usuario, String body) throws Exception {
        return mvc.perform(post("/api/sesiones")
                .header(HttpHeaders.AUTHORIZATION, bearer(usuario))
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }

    // ---------- auth ----------

    @Test
    void registroLoginYPerfil() throws Exception {
        JsonNode atleta = registrar("ATLETA");
        String email = atleta.get("usuario").get("email").asText();

        registrarCon(email, "ATLETA").andExpect(status().isConflict());

        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\": \"%s\", \"password\": \"%s\"}"
                                .formatted(email.toUpperCase(Locale.ROOT), PASSWORD)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.tipo").value("Bearer"));

        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\": \"%s\", \"password\": \"otra-clave-123\"}".formatted(email)))
                .andExpect(status().isUnauthorized());

        mvc.perform(get("/api/auth/yo").header(HttpHeaders.AUTHORIZATION, bearer(atleta)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(email))
                .andExpect(jsonPath("$.rol").value("ATLETA"));
    }

    @Test
    void registroConPasswordCortaEsInvalido() throws Exception {
        mvc.perform(post("/api/auth/registro").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\": \"corta@impactsense.test\", \"password\": \"123\", \"nombre\": \"X\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errores").isArray());
    }

    @Test
    void sinTokenValidoNoHayAcceso() throws Exception {
        mvc.perform(get("/api/sesiones")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/sesiones").header(HttpHeaders.AUTHORIZATION, "Bearer token-invalido"))
                .andExpect(status().isUnauthorized());
    }

    // ---------- sesiones ----------

    @Test
    void sesionSingleCalculaLasMetricasEnElServidor() throws Exception {
        JsonNode atleta = registrar("ATLETA");

        postSesion(atleta, sesion("SINGLE", "{\"lado\": \"DER\", \"muestras\": [4.0, 5.0, 9.0, 6.0]}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.modo").value("SINGLE"))
                .andExpect(jsonPath("$.indiceSimetriaPct").value(nullValue()))
                .andExpect(jsonPath("$.lados.length()").value(1))
                .andExpect(jsonPath("$.lados[0].lado").value("DER"))
                .andExpect(jsonPath("$.lados[0].ptaMax").value(9.0))
                .andExpect(jsonPath("$.lados[0].ptaPromedio").value(6.0))
                .andExpect(jsonPath("$.lados[0].vilrGms").value(closeTo(0.005, 1e-9)))
                .andExpect(jsonPath("$.lados[0].zancadas").value(4))
                .andExpect(jsonPath("$.lados[0].pctZancadasRiesgo").value(25.0))
                .andExpect(jsonPath("$.lados[0].superoUmbral").value(true))
                .andExpect(jsonPath("$.lados[0].semaforo").value("VERDE"));
    }

    @Test
    void sesionBilateralCalculaElIndiceDeSimetria() throws Exception {
        JsonNode atleta = registrar("ATLETA");

        postSesion(atleta, sesion("BILATERAL", DER + "," + IZQ))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.lados[0].lado").value("IZQ"))
                .andExpect(jsonPath("$.lados[1].lado").value("DER"))
                // (6 - 5) / 5,5 x 100
                .andExpect(jsonPath("$.indiceSimetriaPct").value(closeTo(18.18, 0.01)));
    }

    @Test
    void validaQueLosLadosCoincidanConElModo() throws Exception {
        JsonNode atleta = registrar("ATLETA");

        postSesion(atleta, sesion("BILATERAL", IZQ)).andExpect(status().isBadRequest());
        postSesion(atleta, sesion("SINGLE", IZQ + "," + DER)).andExpect(status().isBadRequest());
        postSesion(atleta, sesion("BILATERAL", IZQ + "," + IZQ)).andExpect(status().isBadRequest());
        postSesion(atleta, sesion("SINGLE", "{\"lado\": \"IZQ\", \"muestras\": [5.0, 45.0]}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errores").isArray());
    }

    @Test
    void historialPanelCsvYBorrado() throws Exception {
        JsonNode atleta = registrar("ATLETA");
        JsonNode otro = registrar("ATLETA");

        postSesion(atleta, sesion("SINGLE", IZQ)).andExpect(status().isCreated());
        postSesion(atleta, sesion("SINGLE", DER)).andExpect(status().isCreated());
        MvcResult creada = postSesion(atleta, sesion("BILATERAL", IZQ + "," + DER))
                .andExpect(status().isCreated())
                .andReturn();
        long sesionId = json.readTree(creada.getResponse().getContentAsString()).get("id").asLong();

        mvc.perform(get("/api/sesiones").header(HttpHeaders.AUTHORIZATION, bearer(atleta)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElementos").value(3))
                .andExpect(jsonPath("$.contenido.length()").value(3));

        mvc.perform(get("/api/analisis/panel").header(HttpHeaders.AUTHORIZATION, bearer(atleta)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.comparacion.actual.sesiones").value(3))
                .andExpect(jsonPath("$.consejos").isArray())
                .andExpect(jsonPath("$.aviso").isNotEmpty());

        mvc.perform(get("/api/sesiones/{id}/csv", sesionId).header(HttpHeaders.AUTHORIZATION, bearer(atleta)))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith("text/csv"))
                .andExpect(content().string(containsString("Lado,Muestra,PTA_Aceleracion_g,VILR_Instantaneo_g_ms")))
                .andExpect(content().string(containsString("DER,4,6.0,")));

        // Otro usuario no puede ver ni borrar la sesión ajena
        mvc.perform(get("/api/sesiones/{id}", sesionId).header(HttpHeaders.AUTHORIZATION, bearer(otro)))
                .andExpect(status().isNotFound());

        mvc.perform(delete("/api/sesiones/{id}", sesionId).header(HttpHeaders.AUTHORIZATION, bearer(atleta)))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/sesiones/{id}", sesionId).header(HttpHeaders.AUTHORIZATION, bearer(atleta)))
                .andExpect(status().isNotFound());
    }

    // ---------- vínculo con profesional ----------

    @Test
    void elProfesionalSoloVeAAtletasVinculados() throws Exception {
        JsonNode atleta = registrar("ATLETA");
        JsonNode otroAtleta = registrar("ATLETA");
        JsonNode profesional = registrar("PROFESIONAL");
        JsonNode otroProfesional = registrar("PROFESIONAL");
        long atletaId = idDe(atleta);
        String emailProfesional = profesional.get("usuario").get("email").asText();

        mvc.perform(get("/api/profesional/atletas").header(HttpHeaders.AUTHORIZATION, bearer(atleta)))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/profesional/atletas/{id}/panel", atletaId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(profesional)))
                .andExpect(status().isNotFound());

        String vinculo = "{\"emailProfesional\": \"%s\"}".formatted(emailProfesional);
        mvc.perform(post("/api/vinculos").header(HttpHeaders.AUTHORIZATION, bearer(atleta))
                        .contentType(MediaType.APPLICATION_JSON).content(vinculo))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.profesional.email").value(emailProfesional));
        mvc.perform(post("/api/vinculos").header(HttpHeaders.AUTHORIZATION, bearer(atleta))
                        .contentType(MediaType.APPLICATION_JSON).content(vinculo))
                .andExpect(status().isConflict());
        mvc.perform(post("/api/vinculos").header(HttpHeaders.AUTHORIZATION, bearer(atleta))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"emailProfesional\": \"%s\"}"
                                .formatted(otroAtleta.get("usuario").get("email").asText())))
                .andExpect(status().isNotFound());

        mvc.perform(get("/api/profesional/atletas").header(HttpHeaders.AUTHORIZATION, bearer(profesional)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", hasItem(Math.toIntExact(atletaId))));
        mvc.perform(get("/api/profesional/atletas/{id}/panel", atletaId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(profesional)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.consejos[0].codigo").value("SIN_DATOS"));
        mvc.perform(get("/api/profesional/atletas/{id}/sesiones", atletaId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(profesional)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElementos").value(0));

        mvc.perform(get("/api/profesional/atletas/{id}/panel", atletaId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(otroProfesional)))
                .andExpect(status().isNotFound());
    }

    // ---------- código de invitación, indicación y sesiones revisadas ----------

    @Test
    void codigoDeInvitacionIndicacionYSesionesRevisadas() throws Exception {
        JsonNode atleta = registrar("ATLETA");
        JsonNode profesional = registrar("PROFESIONAL");
        long atletaId = idDe(atleta);

        // El atleta no tiene código; el profesional sí, estable hasta que pide uno nuevo.
        mvc.perform(get("/api/profesional/codigo").header(HttpHeaders.AUTHORIZATION, bearer(atleta)))
                .andExpect(status().isForbidden());
        String codigo = json.readTree(mvc.perform(get("/api/profesional/codigo")
                        .header(HttpHeaders.AUTHORIZATION, bearer(profesional)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.codigo").value(matchesPattern("[A-Z2-9]{3}-[A-Z2-9]{3}")))
                .andReturn().getResponse().getContentAsString()).get("codigo").asText();
        mvc.perform(get("/api/profesional/codigo").header(HttpHeaders.AUTHORIZATION, bearer(profesional)))
                .andExpect(jsonPath("$.codigo").value(codigo));

        // Código mal escrito → 404; en minúsculas y sin guion → vincula.
        mvc.perform(post("/api/vinculos").header(HttpHeaders.AUTHORIZATION, bearer(atleta))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"codigo\": \"ZZZ-ZZZ9\"}"))
                .andExpect(status().isNotFound());
        mvc.perform(post("/api/vinculos").header(HttpHeaders.AUTHORIZATION, bearer(atleta))
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());
        String escrito = codigo.replace("-", " ").toLowerCase(Locale.ROOT);
        mvc.perform(post("/api/vinculos").header(HttpHeaders.AUTHORIZATION, bearer(atleta))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"codigo\": \"%s\"}".formatted(escrito)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.profesional.id").value(Math.toIntExact(idDe(profesional))))
                .andExpect(jsonPath("$.indicacion").value(nullValue()));

        // Código nuevo: el viejo deja de servir para vincular a otro atleta.
        String nuevo = json.readTree(mvc.perform(post("/api/profesional/codigo")
                        .header(HttpHeaders.AUTHORIZATION, bearer(profesional)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString()).get("codigo").asText();
        JsonNode otroAtleta = registrar("ATLETA");
        if (!nuevo.equals(codigo)) {
            mvc.perform(post("/api/vinculos").header(HttpHeaders.AUTHORIZATION, bearer(otroAtleta))
                            .contentType(MediaType.APPLICATION_JSON).content("{\"codigo\": \"%s\"}".formatted(codigo)))
                    .andExpect(status().isNotFound());
        }

        // Indicación: límite fuera de rango → 400; válida → el atleta la ve en sus vínculos.
        mvc.perform(put("/api/profesional/atletas/{id}/indicacion", atletaId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(profesional))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"limitePtaG\": 1.0}"))
                .andExpect(status().isBadRequest());
        mvc.perform(put("/api/profesional/atletas/{id}/indicacion", atletaId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(profesional))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nota\": \"  Bajá el ritmo esta semana.  \", \"limitePtaG\": 7.5}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nota").value("Bajá el ritmo esta semana."))
                .andExpect(jsonPath("$.actualizadaEn").exists());
        mvc.perform(get("/api/vinculos").header(HttpHeaders.AUTHORIZATION, bearer(atleta)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].indicacion.limitePtaG").value(closeTo(7.5, 1e-9)))
                .andExpect(jsonPath("$[0].indicacion.nota").value("Bajá el ritmo esta semana."));
        mvc.perform(put("/api/profesional/atletas/{id}/indicacion", idDe(otroAtleta))
                        .header(HttpHeaders.AUTHORIZATION, bearer(profesional))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"nota\": \"hola\"}"))
                .andExpect(status().isNotFound());

        // Sesiones revisadas: dos sesiones, se marca una, después todas.
        long s1 = json.readTree(postSesion(atleta, sesion("SINGLE", IZQ)).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString()).get("id").asLong();
        postSesion(atleta, sesion("BILATERAL", IZQ + "," + DER)).andExpect(status().isCreated());
        mvc.perform(get("/api/profesional/atletas").header(HttpHeaders.AUTHORIZATION, bearer(profesional)))
                .andExpect(jsonPath("$[0].sesionesSinRevisar").value(2));
        mvc.perform(put("/api/profesional/atletas/{a}/sesiones/{s}/revision", atletaId, s1)
                        .header(HttpHeaders.AUTHORIZATION, bearer(profesional)))
                .andExpect(status().isNoContent());
        mvc.perform(put("/api/profesional/atletas/{a}/sesiones/{s}/revision", atletaId, s1)
                        .header(HttpHeaders.AUTHORIZATION, bearer(profesional)))
                .andExpect(status().isNoContent()); // idempotente
        mvc.perform(get("/api/profesional/atletas").header(HttpHeaders.AUTHORIZATION, bearer(profesional)))
                .andExpect(jsonPath("$[0].sesionesSinRevisar").value(1));
        mvc.perform(get("/api/profesional/atletas/{id}/sesiones", atletaId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(profesional)))
                .andExpect(jsonPath("$.contenido[?(@.id == %d)].revisada".formatted(s1)).value(hasItem(true)))
                .andExpect(jsonPath("$.contenido[?(@.id != %d)].revisada".formatted(s1)).value(hasItem(false)));
        mvc.perform(get("/api/sesiones").header(HttpHeaders.AUTHORIZATION, bearer(atleta)))
                .andExpect(jsonPath("$.contenido[0].revisada").value(nullValue()));
        mvc.perform(post("/api/profesional/atletas/{a}/sesiones/revision", atletaId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(profesional)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.marcadas").value(1));
        mvc.perform(get("/api/profesional/atletas").header(HttpHeaders.AUTHORIZATION, bearer(profesional)))
                .andExpect(jsonPath("$[0].sesionesSinRevisar").value(0));
        mvc.perform(delete("/api/profesional/atletas/{a}/sesiones/{s}/revision", atletaId, s1)
                        .header(HttpHeaders.AUTHORIZATION, bearer(profesional)))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/profesional/atletas").header(HttpHeaders.AUTHORIZATION, bearer(profesional)))
                .andExpect(jsonPath("$[0].sesionesSinRevisar").value(1));

        // Una sesión de otro atleta no se puede marcar, y borrar la sesión no deja la marca colgada.
        long ajena = json.readTree(postSesion(otroAtleta, sesion("SINGLE", IZQ)).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString()).get("id").asLong();
        mvc.perform(put("/api/profesional/atletas/{a}/sesiones/{s}/revision", atletaId, ajena)
                        .header(HttpHeaders.AUTHORIZATION, bearer(profesional)))
                .andExpect(status().isNotFound());
        mvc.perform(delete("/api/sesiones/{id}", s1).header(HttpHeaders.AUTHORIZATION, bearer(atleta)))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/profesional/atletas").header(HttpHeaders.AUTHORIZATION, bearer(profesional)))
                .andExpect(jsonPath("$[0].sesionesSinRevisar").value(0));
    }

    // ---------- cadencia, carga y plan de reentrenamiento ----------

    /** Una pierna con zancadas iguales, una cada intervaloMs, con los tiempos de llegada. */
    private static String ladoConTiempos(String lado, int zancadas, double pta, long intervaloMs) {
        StringBuilder muestras = new StringBuilder();
        StringBuilder tiempos = new StringBuilder();
        for (int i = 0; i < zancadas; i++) {
            if (i > 0) {
                muestras.append(',');
                tiempos.append(',');
            }
            muestras.append(pta);
            tiempos.append(i * intervaloMs);
        }
        return "{\"lado\": \"%s\", \"muestras\": [%s], \"tiemposMs\": [%s]}".formatted(lado, muestras, tiempos);
    }

    private static String sesionDelPlan(Instant inicio, double pta, Integer planSesion) {
        String lados = ladoConTiempos("IZQ", 20, pta, 700) + "," + ladoConTiempos("DER", 20, pta, 700);
        return """
                {"inicio": "%s", "duracionSegundos": 900, "modo": "BILATERAL", "umbralG": 10.0,
                 "planSesion": %s, "lados": [%s]}
                """.formatted(inicio, planSesion, lados);
    }

    @Test
    void cadenciaCargaYPlanDeReentrenamiento() throws Exception {
        JsonNode atleta = registrar("ATLETA");
        Instant ahora = Instant.now();

        // Evaluación inicial: 20 zancadas por pierna a 9 g, una cada 700 ms -> 85,71 contactos/min por pierna.
        postSesion(atleta, sesionDelPlan(ahora.minus(3, ChronoUnit.HOURS), 9.0, 0))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.planSesion").value(0))
                .andExpect(jsonPath("$.cadenciaPpm").value(closeTo(171.43, 0.01)))
                .andExpect(jsonPath("$.cargaImpacto").value(closeTo(360.0, 1e-9)));

        // Sesión 1 del plan, a 6 g.
        postSesion(atleta, sesionDelPlan(ahora.minus(1, ChronoUnit.HOURS), 6.0, 1))
                .andExpect(status().isCreated());

        // Tiempos con distinto largo que las muestras: se guarda igual, sin cadencia.
        postSesion(atleta, sesion("SINGLE", "{\"lado\": \"IZQ\", \"muestras\": [5.0, 5.0], \"tiemposMs\": [0]}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.cadenciaPpm").value(nullValue()))
                .andExpect(jsonPath("$.planSesion").value(nullValue()));

        // El plan tiene 8 sesiones.
        postSesion(atleta, sesionDelPlan(ahora, 6.0, 9)).andExpect(status().isBadRequest());

        mvc.perform(get("/api/analisis/panel").header(HttpHeaders.AUTHORIZATION, bearer(atleta)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.plan.ptaInicial").value(9.0))
                .andExpect(jsonPath("$.plan.objetivoG").value(4.5))
                .andExpect(jsonPath("$.plan.sesionesCompletadas").value(1))
                .andExpect(jsonPath("$.plan.reduccionPct").value(closeTo(33.33, 0.01)))
                .andExpect(jsonPath("$.plan.sesiones.length()").value(2))
                // 360 + 240 + 10
                .andExpect(jsonPath("$.carga.ultimos7Dias").value(closeTo(610.0, 1e-9)))
                .andExpect(jsonPath("$.carga.ratioAgudaCronica").value(nullValue()))
                .andExpect(jsonPath("$.comparacion.actual.cadenciaPpm").value(closeTo(171.43, 0.01)));
    }
}
