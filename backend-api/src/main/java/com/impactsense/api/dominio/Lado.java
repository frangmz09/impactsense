package com.impactsense.api.dominio;

/** Pierna medida. El orden de declaración (IZQ, DER) es el orden en que se muestran. */
public enum Lado {
    IZQ("izquierda"),
    DER("derecha");

    private final String nombre;

    Lado(String nombre) {
        this.nombre = nombre;
    }

    public String nombre() {
        return nombre;
    }
}
