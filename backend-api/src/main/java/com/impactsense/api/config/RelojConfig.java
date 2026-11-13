package com.impactsense.api.config;

import java.time.Clock;
import java.time.ZoneId;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Reloj inyectable: "hoy" se calcula en la zona horaria de Argentina, no en la del servidor. */
@Configuration
public class RelojConfig {

    @Bean
    Clock reloj(ImpactSenseProperties props) {
        return Clock.system(ZoneId.of(props.zonaHoraria()));
    }
}
