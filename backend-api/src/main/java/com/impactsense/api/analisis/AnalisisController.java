package com.impactsense.api.analisis;

import com.impactsense.api.comun.UsuarioActual;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/analisis")
public class AnalisisController {

    private final AnalisisService service;

    public AnalisisController(AnalisisService service) {
        this.service = service;
    }

    /** Comparación de los últimos 7 días contra los 7 anteriores + consejos. */
    @GetMapping("/panel")
    public PanelResponse panel(@AuthenticationPrincipal Jwt jwt) {
        return service.panel(UsuarioActual.id(jwt));
    }
}
