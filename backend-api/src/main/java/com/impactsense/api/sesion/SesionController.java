package com.impactsense.api.sesion;

import com.impactsense.api.comun.PaginaResponse;
import com.impactsense.api.comun.UsuarioActual;
import jakarta.validation.Valid;
import java.nio.charset.StandardCharsets;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/sesiones")
public class SesionController {

    static final MediaType TEXT_CSV = new MediaType("text", "csv", StandardCharsets.UTF_8);

    private final SesionService service;

    public SesionController(SesionService service) {
        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SesionResponse registrar(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody NuevaSesionRequest req) {
        return service.registrar(UsuarioActual.id(jwt), req);
    }

    @GetMapping
    public PaginaResponse<SesionResponse> listar(@AuthenticationPrincipal Jwt jwt,
                                                 @RequestParam(defaultValue = "0") int pagina,
                                                 @RequestParam(defaultValue = "20") int tamanio) {
        return service.listar(UsuarioActual.id(jwt), paginado(pagina, tamanio));
    }

    @GetMapping("/{id}")
    public SesionResponse obtener(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
        return service.obtener(UsuarioActual.id(jwt), id);
    }

    @GetMapping("/{id}/csv")
    public ResponseEntity<String> csv(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
        return respuestaCsv(service.csv(UsuarioActual.id(jwt), id), id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void eliminar(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
        service.eliminar(UsuarioActual.id(jwt), id);
    }

    static Pageable paginado(int pagina, int tamanio) {
        return PageRequest.of(Math.max(pagina, 0), Math.min(Math.max(tamanio, 1), 100));
    }

    static ResponseEntity<String> respuestaCsv(String csv, Long sesionId) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"sesion_" + sesionId + ".csv\"")
                .contentType(TEXT_CSV)
                .body(csv);
    }
}
