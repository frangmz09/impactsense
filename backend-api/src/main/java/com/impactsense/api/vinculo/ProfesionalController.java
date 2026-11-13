package com.impactsense.api.vinculo;

import com.impactsense.api.analisis.AnalisisService;
import com.impactsense.api.analisis.PanelResponse;
import com.impactsense.api.comun.PaginaResponse;
import com.impactsense.api.comun.UsuarioActual;
import com.impactsense.api.sesion.SesionResponse;
import com.impactsense.api.sesion.SesionService;
import com.impactsense.api.usuario.UsuarioResponse;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Base del portal web para fisioterapeutas/entrenadores (solo rol PROFESIONAL,
 * ver SecurityConfig). Cada endpoint verifica que exista el vínculo con el atleta.
 */
@RestController
@RequestMapping("/api/profesional/atletas")
public class ProfesionalController {

    private final VinculoService vinculos;
    private final SesionService sesiones;
    private final AnalisisService analisis;

    public ProfesionalController(VinculoService vinculos, SesionService sesiones, AnalisisService analisis) {
        this.vinculos = vinculos;
        this.sesiones = sesiones;
        this.analisis = analisis;
    }

    @GetMapping
    public List<UsuarioResponse> atletas(@AuthenticationPrincipal Jwt jwt) {
        return vinculos.atletasDe(UsuarioActual.id(jwt));
    }

    @GetMapping("/{atletaId}/panel")
    public PanelResponse panel(@AuthenticationPrincipal Jwt jwt, @PathVariable Long atletaId) {
        vinculos.verificarAcceso(UsuarioActual.id(jwt), atletaId);
        return analisis.panel(atletaId);
    }

    @GetMapping("/{atletaId}/sesiones")
    public PaginaResponse<SesionResponse> sesiones(@AuthenticationPrincipal Jwt jwt, @PathVariable Long atletaId,
                                                   @RequestParam(defaultValue = "0") int pagina,
                                                   @RequestParam(defaultValue = "20") int tamanio) {
        vinculos.verificarAcceso(UsuarioActual.id(jwt), atletaId);
        return sesiones.listar(atletaId, PageRequest.of(Math.max(pagina, 0), Math.min(Math.max(tamanio, 1), 100)));
    }

    @GetMapping("/{atletaId}/sesiones/{sesionId}/csv")
    public ResponseEntity<String> csv(@AuthenticationPrincipal Jwt jwt, @PathVariable Long atletaId,
                                      @PathVariable Long sesionId) {
        vinculos.verificarAcceso(UsuarioActual.id(jwt), atletaId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"sesion_" + sesionId + ".csv\"")
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .body(sesiones.csv(atletaId, sesionId));
    }
}
