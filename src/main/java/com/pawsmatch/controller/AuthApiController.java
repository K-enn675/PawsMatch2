package com.pawsmatch.controller;

import com.pawsmatch.model.Usuario;
import com.pawsmatch.repository.UsuarioRepository;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.ResponseEntity;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthApiController {

    private final UsuarioRepository usuarioRepository;
    private final PasswordEncoder passwordEncoder;

    public AuthApiController(UsuarioRepository usuarioRepository, PasswordEncoder passwordEncoder) {
        this.usuarioRepository = usuarioRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @PostMapping("/login")
    public ResponseEntity<Map<String, Object>> login(@RequestBody LoginRequest request,
                                                     HttpSession session) {

        Map<String, Object> response = new HashMap<>();

        String correo = request.getCorreo() == null ? "" : request.getCorreo().trim();
        String password = request.getPassword() == null ? "" : request.getPassword();

        if (correo.isBlank() || password.isBlank()) {
            response.put("ok", false);
            response.put("message", "Completa todos los campos para iniciar sesión.");
            return ResponseEntity.badRequest().body(response);
        }

        if (!correo.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
            response.put("ok", false);
            response.put("message", "Ingresa un correo electrónico válido.");
            return ResponseEntity.badRequest().body(response);
        }

        if (password.length() < 6) {
            response.put("ok", false);
            response.put("message", "La contraseña debe tener mínimo 6 caracteres.");
            return ResponseEntity.badRequest().body(response);
        }

        Usuario usuario = usuarioRepository.findByCorreoIgnoreCase(correo).orElse(null);

        if (usuario == null) {
            response.put("ok", false);
            response.put("message", "Correo o contraseña incorrectos.");
            return ResponseEntity.ok(response);
        }

        boolean passwordCorrecto = passwordEncoder.matches(password, usuario.getPassword());

        if (!passwordCorrecto) {
            response.put("ok", false);
            response.put("message", "Correo o contraseña incorrectos.");
            return ResponseEntity.ok(response);
        }

        session.setAttribute("usuario", usuario);
        session.setAttribute("idUsuario", usuario.getIdUsuario());
        session.setAttribute("nombre", usuario.getNombre());
        session.setAttribute("correo", usuario.getCorreo());
        session.setAttribute("rol", usuario.getRol().name());

        response.put("ok", true);
        response.put("message", "Login correcto.");
        response.put("idUsuario", usuario.getIdUsuario());
        response.put("nombre", usuario.getNombre());
        response.put("correo", usuario.getCorreo());
        response.put("rol", usuario.getRol().name());

        return ResponseEntity.ok(response);
    }

    @PostMapping("/logout")
    public ResponseEntity<Map<String, Object>> logout(HttpSession session) {
        session.invalidate();
        return ResponseEntity.ok(Map.of(
                "ok", true,
                "message", "Sesión cerrada correctamente."
        ));
    }

    @GetMapping("/me")
    public Map<String, Object> usuarioActual(HttpSession session) {
        Usuario usuario = (Usuario) session.getAttribute("usuario");
        if (usuario == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Debes iniciar sesión.");
        }

        return Map.of(
                "idUsuario", usuario.getIdUsuario(),
                "nombre", usuario.getNombre(),
                "correo", usuario.getCorreo(),
                "rol", usuario.getRol().name()
        );
    }

    public static class LoginRequest {
        private String correo;
        private String password;

        public String getCorreo() {
            return correo;
        }

        public void setCorreo(String correo) {
            this.correo = correo;
        }

        public String getPassword() {
            return password;
        }

        public void setPassword(String password) {
            this.password = password;
        }
    }
}
