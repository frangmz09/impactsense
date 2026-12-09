package com.impactsense.api.vinculo;

import java.security.SecureRandom;
import java.util.Locale;

/**
 * Código de invitación del profesional: 6 caracteres sin los que se confunden al dictarlos o leerlos
 * (0/O, 1/I/L). Se guarda sin guion ("K7P4QX") y se muestra con guion ("K7P-4QX"). Al ingresarlo se
 * aceptan minúsculas, espacios y guiones.
 */
public final class CodigoInvitacion {

    static final String ALFABETO = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    static final int LARGO = 6;

    private static final SecureRandom AZAR = new SecureRandom();

    private CodigoInvitacion() {
    }

    public static String generar() {
        StringBuilder sb = new StringBuilder(LARGO);
        for (int i = 0; i < LARGO; i++) {
            sb.append(ALFABETO.charAt(AZAR.nextInt(ALFABETO.length())));
        }
        return sb.toString();
    }

    /** "k7p-4qx " -> "K7P4QX". Null si queda vacío. */
    public static String normalizar(String ingresado) {
        if (ingresado == null) {
            return null;
        }
        String limpio = ingresado.toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9]", "");
        return limpio.isEmpty() ? null : limpio;
    }

    public static String formatear(String guardado) {
        if (guardado == null || guardado.length() != LARGO) {
            return guardado;
        }
        return guardado.substring(0, 3) + "-" + guardado.substring(3);
    }
}
