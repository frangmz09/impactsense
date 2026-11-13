package com.impactsense.api;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class ImpactSenseApiApplication {

    public static void main(String[] args) {
        SpringApplication.run(ImpactSenseApiApplication.class, args);
    }
}
