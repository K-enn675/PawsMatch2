package com.pawsmatch.service;

import com.pawsmatch.model.RolUsuario;
import com.pawsmatch.model.Usuario;
import jakarta.servlet.http.HttpSession;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

@Service
public class SessionGuard {

    public Usuario requireRole(HttpSession session, RolUsuario... rolesPermitidos) {
        // Recuperar el usuario guardado en sesión por AuthController
        Usuario usuario = (Usuario) session.getAttribute("usuario");
        if (usuario == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Debes iniciar sesión.");
        }

        // Validar si el rol del usuario está dentro de los permitidos
        for (RolUsuario rol : rolesPermitidos) {
            if (usuario.getRol() == rol) {
                return usuario;
            }
        }

        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "No tienes permisos para esta acción.");
    }
}

