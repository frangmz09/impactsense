package com.impactsense.api.auth;

import com.impactsense.api.dominio.Rol;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** rol es opcional: si no viene, la cuenta es de ATLETA. */
public record RegistroRequest(
        @NotBlank @Email @Size(max = 254) String email,
        @NotBlank @Size(min = 8, max = 72) String password,
        @NotBlank @Size(max = 100) String nombre,
        Rol rol) {
}
