package com.impactsense.api.auth;

import com.impactsense.api.config.ImpactSenseProperties;
import com.impactsense.api.usuario.Usuario;
import com.impactsense.api.usuario.UsuarioResponse;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;

@Service
public class JwtService {

    private final JwtEncoder encoder;
    private final Duration validez;
    private final Clock reloj;

    public JwtService(JwtEncoder encoder, ImpactSenseProperties props, Clock reloj) {
        this.encoder = encoder;
        this.validez = props.jwt().validez();
        this.reloj = reloj;
    }

    public TokenResponse tokenPara(Usuario usuario) {
        Instant ahora = Instant.now(reloj);
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer("impactsense-api")
                .issuedAt(ahora)
                .expiresAt(ahora.plus(validez))
                .subject(String.valueOf(usuario.getId()))
                .claim("email", usuario.getEmail())
                .claim("roles", List.of(usuario.getRol().name()))
                .build();
        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        String token = encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
        return new TokenResponse(token, "Bearer", validez.toSeconds(), UsuarioResponse.de(usuario));
    }
}
