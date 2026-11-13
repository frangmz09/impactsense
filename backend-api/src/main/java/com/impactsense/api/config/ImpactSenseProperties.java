package com.impactsense.api.config;

import java.time.Duration;
import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

/** Propiedades "impactsense.*" de application.yml. */
@ConfigurationProperties(prefix = "impactsense")
public record ImpactSenseProperties(Jwt jwt, String zonaHoraria, Cors cors) {

    public record Jwt(String secret, Duration validez) {
    }

    public record Cors(List<String> origenes) {
    }
}
