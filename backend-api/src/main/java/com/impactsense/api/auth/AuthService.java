package com.impactsense.api.auth;

import com.impactsense.api.dominio.Rol;
import com.impactsense.api.usuario.Usuario;
import com.impactsense.api.usuario.UsuarioRepository;
import com.impactsense.api.usuario.UsuarioResponse;
import java.time.Clock;
import java.time.Instant;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AuthService {

    private final UsuarioRepository usuarios;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final Clock reloj;

    public AuthService(UsuarioRepository usuarios, PasswordEncoder passwordEncoder, JwtService jwtService, Clock reloj) {
        this.usuarios = usuarios;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.reloj = reloj;
    }

    @Transactional
    public TokenResponse registrar(RegistroRequest req) {
        String email = normalizar(req.email());
        if (usuarios.existsByEmail(email)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Ya existe una cuenta con ese email.");
        }
        Rol rol = req.rol() != null ? req.rol() : Rol.ATLETA;
        Usuario usuario = usuarios.save(new Usuario(
                email, passwordEncoder.encode(req.password()), req.nombre().trim(), rol, Instant.now(reloj)));
        return jwtService.tokenPara(usuario);
    }

    @Transactional(readOnly = true)
    public TokenResponse login(LoginRequest req) {
        Usuario usuario = usuarios.findByEmail(normalizar(req.email()))
                .filter(u -> passwordEncoder.matches(req.password(), u.getPasswordHash()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Email o contraseña incorrectos."));
        return jwtService.tokenPara(usuario);
    }

    @Transactional(readOnly = true)
    public UsuarioResponse yo(Long usuarioId) {
        return usuarios.findById(usuarioId)
                .map(UsuarioResponse::de)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Usuario no encontrado."));
    }

    static String normalizar(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
