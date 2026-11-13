package com.impactsense.api.dominio;

/** codigo: identificador estable para que la app/portal elija ícono o color. */
public record Consejo(String codigo, NivelConsejo nivel, String mensaje) {
}
