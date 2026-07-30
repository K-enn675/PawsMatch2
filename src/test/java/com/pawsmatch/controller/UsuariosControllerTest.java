package com.pawsmatch.controller;

import com.pawsmatch.model.RolUsuario;
import com.pawsmatch.model.Usuario;
import com.pawsmatch.repository.CitaRepository;
import com.pawsmatch.repository.MascotaRepository;
import com.pawsmatch.repository.ReporteRepository;
import com.pawsmatch.repository.UsuarioRepository;
import com.pawsmatch.service.SessionGuard;
import jakarta.servlet.http.HttpSession;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.view.RedirectView;

import java.lang.reflect.Proxy;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class UsuariosControllerTest {

    @Test
    void registroClientePersisteTelefonoNormalizadoYPasswordBcrypt() {
        AtomicReference<Usuario> usuarioGuardado = new AtomicReference<>();
        UsuariosController controller = controller(usuarioGuardado);

        RedirectView resultado = controller.registrarCliente(
                "Cliente Real",
                "+52 81 1234 5678",
                "cliente@correo.com",
                "secreto123",
                "secreto123"
        );

        Usuario guardado = usuarioGuardado.get();
        assertEquals("528112345678", guardado.getTelefono());
        assertEquals(RolUsuario.Cliente, guardado.getRol());
        assertNotEquals("secreto123", guardado.getPassword());
        assertTrue(new BCryptPasswordEncoder().matches("secreto123", guardado.getPassword()));
        assertEquals("/registro.html?status=registrado", resultado.getUrl());
    }

    @Test
    void registroClienteRechazaTelefonoInvalidoSinGuardar() {
        AtomicReference<Usuario> usuarioGuardado = new AtomicReference<>();
        RedirectView resultado = controller(usuarioGuardado).registrarCliente(
                "Cliente Real",
                "telefono-invalido",
                "cliente@correo.com",
                "secreto123",
                "secreto123"
        );

        assertNull(usuarioGuardado.get());
        assertEquals("/registro.html?status=telefono-invalido", resultado.getUrl());
    }

    @Test
    void formularioAdministrativoRechazaCrearAdministrador() {
        AtomicReference<Usuario> usuarioGuardado = new AtomicReference<>();
        Usuario administradorActual = new Usuario();
        administradorActual.setRol(RolUsuario.Administrador);
        HttpSession session = proxy(HttpSession.class, (proxy, method, args) ->
                method.getName().equals("getAttribute") ? administradorActual : null
        );

        ResponseStatusException error = assertThrows(
                ResponseStatusException.class,
                () -> controller(usuarioGuardado).registrarUsuarioAdmin(
                        "Nuevo administrador",
                        "nuevo.admin@correo.com",
                        "secreto123",
                        "Administrador",
                        session
                )
        );

        assertEquals(400, error.getStatusCode().value());
        assertEquals(
                "No se pueden crear nuevos administradores desde este formulario.",
                error.getReason()
        );
        assertNull(usuarioGuardado.get());
    }

    private UsuariosController controller(AtomicReference<Usuario> usuarioGuardado) {
        UsuarioRepository usuarios = proxy(UsuarioRepository.class, (proxy, method, args) -> {
            if (method.getName().equals("findByCorreoIgnoreCase")) {
                return Optional.empty();
            }
            if (method.getName().equals("save")) {
                Usuario usuario = (Usuario) args[0];
                usuarioGuardado.set(usuario);
                return usuario;
            }
            return null;
        });
        return new UsuariosController(
                usuarios,
                proxy(MascotaRepository.class, (proxy, method, args) -> null),
                proxy(CitaRepository.class, (proxy, method, args) -> null),
                proxy(ReporteRepository.class, (proxy, method, args) -> null),
                new SessionGuard()
        );
    }

    private <T> T proxy(Class<T> type, java.lang.reflect.InvocationHandler handler) {
        return type.cast(Proxy.newProxyInstance(type.getClassLoader(), new Class<?>[]{type}, handler));
    }
}
