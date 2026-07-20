package com.pawsmatch.service;

import com.pawsmatch.dto.AuthDtos.LoginResponse;
import com.pawsmatch.model.Usuario;
import com.pawsmatch.model.RolUsuario;
import com.pawsmatch.repository.UsuarioRepository;

import jakarta.servlet.http.HttpSession;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AuthService {

    private final UsuarioRepository usuarioRepository;
    private final PasswordEncoder passwordEncoder;

    public AuthService(UsuarioRepository usuarioRepository, PasswordEncoder passwordEncoder) {
        this.usuarioRepository = usuarioRepository;
        this.passwordEncoder = passwordEncoder;
    }

    public LoginResponse login(String correo, String password, HttpSession session) {
        Usuario usuario = usuarioRepository.findByCorreoIgnoreCase(correo.trim())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Correo o contraseña incorrectos."));

        String almacenada = usuario.getPassword();
        boolean valida = almacenada.startsWith("$2")
                ? passwordEncoder.matches(password, almacenada)
                : almacenada.equals(password);

        if (!valida) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Correo o contraseña incorrectos.");
        }

        session.setAttribute("usuarioId", usuario.getIdUsuario());
        session.setAttribute("rol", usuario.getRol().name());
        session.setAttribute("nombre", usuario.getNombre());

        return toResponse(usuario);
    }

    public LoginResponse current(Usuario usuario) {
        return toResponse(usuario);
    }

    private LoginResponse toResponse(Usuario usuario) {
        String redirect = switch (usuario.getRol()) {
            case Administrador -> "/dashboard-admin.html";
            case Recepcionista -> "/dashboard-recepcion.html";
            case Veterinario -> "/dashboard-veterinario.html";
            case Invitado -> "/cita-express.html";
            case Cliente -> "/dashboard-usuario.html";
        };

        return new LoginResponse(
                true,
                usuario.getIdUsuario(),
                usuario.getNombre(),
                usuario.getCorreo(),
                usuario.getRol().name(),
                redirect
        );
    }
}

