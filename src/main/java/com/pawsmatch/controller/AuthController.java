package com.pawsmatch.controller;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.password.PasswordEncoder;
import jakarta.servlet.http.HttpSession;

import com.pawsmatch.repository.UsuarioRepository;
import com.pawsmatch.model.Usuario;

@Controller
@RequestMapping("/auth")
public class AuthController {

    @Autowired
    private UsuarioRepository usuarioRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @PostMapping("/login")
    public String login(@RequestParam String correo, 
                        @RequestParam String password, 
                        HttpSession session) {
        return usuarioRepository.findByCorreoIgnoreCase(correo)
                .filter(usuario -> passwordEncoder.matches(password, usuario.getPassword()))
                .map(usuario -> {
                    // Guardar usuario en sesión para que otros controladores REST lo validen
                    session.setAttribute("usuario", usuario);

                    switch (usuario.getRol()) {
                        case Administrador:
                            return "redirect:/dashboard-admin.html";
                        case Recepcionista:
                            return "redirect:/dashboard-recepcionista.html";
                        case Veterinario:
                            return "redirect:/dashboard-veterinario.html";
                        case Invitado:
                            return "redirect:/cita-express.html";
                        case Cliente:
                            return "redirect:/dashboard-usuario.html";
                        default:
                            return "redirect:/login.html?error";
                    }
                })
                .orElse("redirect:/login.html?error");
    }

    @GetMapping("/logout")
    public String logout(HttpSession session) {
        session.invalidate();
        return "redirect:/login.html";
    }
}
