package com.impactsense.api;

import static org.hamcrest.Matchers.closeTo;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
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
}
