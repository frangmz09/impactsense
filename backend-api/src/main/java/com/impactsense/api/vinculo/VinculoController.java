package com.impactsense.api.vinculo;

import com.impactsense.api.comun.UsuarioActual;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Lado del atleta: a qué profesionales les comparte sus datos. */
@RestController
@RequestMapping("/api/vinculos")
public class VinculoController {

    private final VinculoService service;

    public VinculoController(VinculoService service) {
        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public VinculoResponse vincular(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody NuevoVinculoRequest req) {
        return service.vincular(UsuarioActual.id(jwt), req.emailProfesional());
    }

    @GetMapping
    public List<VinculoResponse> listar(@AuthenticationPrincipal Jwt jwt) {
        return service.profesionalesDe(UsuarioActual.id(jwt));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void desvincular(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
        service.desvincular(UsuarioActual.id(jwt), id);
    }
}
