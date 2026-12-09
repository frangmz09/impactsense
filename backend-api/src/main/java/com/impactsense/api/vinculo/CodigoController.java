package com.impactsense.api.vinculo;

import com.impactsense.api.comun.UsuarioActual;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Código de invitación que el profesional le pasa al atleta (solo rol PROFESIONAL, ver SecurityConfig). */
@RestController
@RequestMapping("/api/profesional/codigo")
public class CodigoController {

    private final VinculoService vinculos;

    public CodigoController(VinculoService vinculos) {
        this.vinculos = vinculos;
    }

    @GetMapping
    public CodigoResponse codigo(@AuthenticationPrincipal Jwt jwt) {
        return vinculos.codigoDe(UsuarioActual.id(jwt));
    }

    /** Genera uno nuevo; el anterior deja de servir. */
    @PostMapping
    public CodigoResponse nuevo(@AuthenticationPrincipal Jwt jwt) {
        return vinculos.nuevoCodigo(UsuarioActual.id(jwt));
    }
}
