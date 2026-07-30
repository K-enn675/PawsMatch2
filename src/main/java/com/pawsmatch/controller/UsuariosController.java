package com.pawsmatch.controller;

import com.pawsmatch.model.Usuario;
import com.pawsmatch.model.RolUsuario;
import com.pawsmatch.repository.CitaRepository;
import com.pawsmatch.repository.MascotaRepository;
import com.pawsmatch.repository.ReporteRepository;
import com.pawsmatch.repository.UsuarioRepository;
import com.pawsmatch.service.SessionGuard;
import jakarta.servlet.http.HttpSession;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.view.RedirectView;

import java.util.List;

@RestController
public class UsuariosController {

    private final UsuarioRepository usuarioRepository;
    private final MascotaRepository mascotaRepository;
    private final CitaRepository citaRepository;
    private final ReporteRepository reporteRepository;
    private final SessionGuard sessionGuard;
    private final BCryptPasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    public UsuariosController(
            UsuarioRepository usuarioRepository,
            MascotaRepository mascotaRepository,
            CitaRepository citaRepository,
            ReporteRepository reporteRepository,
            SessionGuard sessionGuard
    ) {
        this.usuarioRepository = usuarioRepository;
        this.mascotaRepository = mascotaRepository;
        this.citaRepository = citaRepository;
        this.reporteRepository = reporteRepository;
        this.sessionGuard = sessionGuard;
    }

    // GET: listar todos los usuarios
    @GetMapping("/api/usuarios")
    public List<Usuario> listarUsuarios(HttpSession session) {
        sessionGuard.requireRole(session, RolUsuario.Administrador);
        return usuarioRepository.findAll();
    }

    // POST público: registrar exclusivamente un cliente
    @PostMapping("/api/usuarios/registro")
    public RedirectView registrarCliente(
            @RequestParam String nombre,
            @RequestParam String telefono,
            @RequestParam String correo,
            @RequestParam String password,
            @RequestParam(defaultValue = "") String confirmarPassword
    ) {
        String telefonoNormalizado = telefono == null ? "" : telefono.replaceAll("\\D", "");

        if (nombre.isBlank() || telefono.isBlank() || correo.isBlank()
                || password.isBlank() || confirmarPassword.isBlank()) {
            return new RedirectView("/registro.html?status=campos-obligatorios");
        }

        if (!telefono.matches("^[+\\d\\s()\\-]+$")
                || telefonoNormalizado.length() < 10
                || telefonoNormalizado.length() > 20) {
            return new RedirectView("/registro.html?status=telefono-invalido");
        }

        if (!correo.trim().matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
            return new RedirectView("/registro.html?status=correo-invalido");
        }

        if (password.length() < 6) {
            return new RedirectView("/registro.html?status=password-corta");
        }

        if (!password.equals(confirmarPassword)) {
            return new RedirectView("/registro.html?status=password-no-coincide");
        }

        if (usuarioRepository.findByCorreoIgnoreCase(correo.trim()).isPresent()) {
            return new RedirectView("/registro.html?status=correo-duplicado");
        }

        Usuario usuario = new Usuario();
        usuario.setNombre(nombre.trim());
        usuario.setCorreo(correo.trim().toLowerCase());
        usuario.setTelefono(telefonoNormalizado);
        usuario.setPassword(passwordEncoder.encode(password));
        usuario.setRol(RolUsuario.Cliente);

        try {
            usuarioRepository.save(usuario);
        } catch (DataIntegrityViolationException exception) {
            return new RedirectView("/registro.html?status=correo-duplicado");
        }

        return new RedirectView("/registro.html?status=registrado");
    }

    // POST administrativo: registrar únicamente personal autorizado
    @PostMapping("/admin/usuarios/registro")
    public RedirectView registrarUsuarioAdmin(
            @RequestParam String nombre,
            @RequestParam String correo,
            @RequestParam String password,
            @RequestParam String rol,
            HttpSession session
    ) {
        RedirectView accesoDenegado = redireccionSiNoEsAdministrador(session);
        if (accesoDenegado != null) {
            return accesoDenegado;
        }

        if (nombre.isBlank() || correo.isBlank() || password.isBlank() || rol.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Completa todos los campos obligatorios."
            );
        }

        if (!correo.trim().matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Ingresa un correo electrónico válido."
            );
        }

        if ("Administrador".equals(rol)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "No se pueden crear nuevos administradores desde este formulario."
            );
        }

        RolUsuario rolSeleccionado = convertirRolCreable(rol);
        if (rolSeleccionado == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Rol no permitido para registro administrativo."
            );
        }

        if (password.length() < 6) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "La contraseña temporal debe tener al menos 6 caracteres."
            );
        }

        if (usuarioRepository.findByCorreoIgnoreCase(correo.trim()).isPresent()) {
            return new RedirectView("/usuarios-admin.html?status=correo-duplicado");
        }

        Usuario usuario = new Usuario();
        usuario.setNombre(nombre.trim());
        usuario.setCorreo(correo.trim().toLowerCase());
        usuario.setPassword(passwordEncoder.encode(password));
        usuario.setRol(rolSeleccionado);

        try {
            usuarioRepository.save(usuario);
        } catch (DataIntegrityViolationException exception) {
            return new RedirectView("/usuarios-admin.html?status=correo-duplicado");
        }

        return new RedirectView("/usuarios-admin.html?status=registrado");
    }

    @GetMapping("/api/usuarios/{idUsuario}")
    public Usuario obtenerUsuario(@PathVariable Integer idUsuario, HttpSession session) {
        sessionGuard.requireRole(session, RolUsuario.Administrador);
        return buscarUsuario(idUsuario);
    }

    @GetMapping("/admin/usuarios/editar/{idUsuario}")
    public RedirectView editarUsuario(@PathVariable Integer idUsuario, HttpSession session) {
        RedirectView accesoDenegado = redireccionSiNoEsAdministrador(session);
        if (accesoDenegado != null) {
            return accesoDenegado;
        }

        buscarUsuario(idUsuario);
        return new RedirectView("/editar-usuario.html?idUsuario=" + idUsuario);
    }

    @PostMapping("/admin/usuarios/actualizar/{idUsuario}")
    public RedirectView actualizarUsuarioAdmin(
            @PathVariable Integer idUsuario,
            @RequestParam String nombre,
            @RequestParam String correo,
            @RequestParam String rol,
            @RequestParam(required = false, defaultValue = "") String password,
            HttpSession session
    ) {
        RedirectView accesoDenegado = redireccionSiNoEsAdministrador(session);
        if (accesoDenegado != null) {
            return accesoDenegado;
        }

        RolUsuario rolSeleccionado = convertirRolPersistible(rol);
        if (rolSeleccionado == null) {
            return new RedirectView(
                    "/editar-usuario.html?idUsuario=" + idUsuario + "&status=rol-invalido"
            );
        }

        if (!password.isBlank() && password.length() < 6) {
            return new RedirectView(
                    "/editar-usuario.html?idUsuario=" + idUsuario + "&status=password-corta"
            );
        }

        Usuario usuario = buscarUsuario(idUsuario);
        if (rolSeleccionado == RolUsuario.Administrador
                && usuario.getRol() != RolUsuario.Administrador) {
            return new RedirectView(
                    "/editar-usuario.html?idUsuario=" + idUsuario + "&status=admin-no-permitido"
            );
        }

        boolean correoEnUso = usuarioRepository.findByCorreoIgnoreCase(correo.trim())
                .filter(existente -> !existente.getIdUsuario().equals(idUsuario))
                .isPresent();

        if (correoEnUso) {
            return new RedirectView(
                    "/editar-usuario.html?idUsuario=" + idUsuario + "&status=correo-duplicado"
            );
        }

        usuario.setNombre(nombre.trim());
        usuario.setCorreo(correo.trim().toLowerCase());
        usuario.setRol(rolSeleccionado);

        if (!password.isBlank()) {
            usuario.setPassword(passwordEncoder.encode(password));
        }

        try {
            usuarioRepository.save(usuario);
        } catch (DataIntegrityViolationException exception) {
            return new RedirectView(
                    "/editar-usuario.html?idUsuario=" + idUsuario + "&status=correo-duplicado"
            );
        }

        return new RedirectView("/usuarios-admin.html?status=actualizado");
    }

    @PostMapping("/admin/usuarios/eliminar/{idUsuario}")
    public RedirectView eliminarUsuarioAdmin(
            @PathVariable Integer idUsuario,
            HttpSession session
    ) {
        RedirectView accesoDenegado = redireccionSiNoEsAdministrador(session);
        if (accesoDenegado != null) {
            return accesoDenegado;
        }

        Usuario usuarioActual = sessionGuard.requireRole(session, RolUsuario.Administrador);
        if (usuarioActual.getIdUsuario().equals(idUsuario)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "No puedes eliminar tu propia cuenta."
            );
        }

        Usuario usuario = usuarioRepository.findById(idUsuario).orElse(null);

        if (usuario == null) {
            return new RedirectView("/usuarios-admin.html?status=no-existe");
        }

        if (tieneRegistrosAsociados(idUsuario)) {
            return new RedirectView("/usuarios-admin.html?status=registros-asociados");
        }

        try {
            usuarioRepository.delete(usuario);
            usuarioRepository.flush();
        } catch (DataIntegrityViolationException exception) {
            return new RedirectView("/usuarios-admin.html?status=registros-asociados");
        }

        return new RedirectView("/usuarios-admin.html?status=eliminado");
    }

    // PUT: actualizar un usuario existente
    @PutMapping("/api/usuarios/{id}")
    public Usuario actualizarUsuario(
            @PathVariable Integer id,
            @RequestBody Usuario usuario,
            HttpSession session
    ) {
        sessionGuard.requireRole(session, RolUsuario.Administrador);

        if (usuario.getRol() == RolUsuario.Invitado) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Rol de usuario no válido.");
        }

        usuario.setIdUsuario(id);
        return usuarioRepository.save(usuario);
    }

    // DELETE: eliminar un usuario
    @DeleteMapping("/api/usuarios/{id}")
    public void eliminarUsuario(@PathVariable Integer id, HttpSession session) {
        Usuario usuarioActual = sessionGuard.requireRole(session, RolUsuario.Administrador);

        if (usuarioActual.getIdUsuario().equals(id)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "No puedes eliminar tu propia cuenta."
            );
        }

        Usuario usuario = usuarioRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "El usuario no existe o ya fue eliminado."
                ));

        if (tieneRegistrosAsociados(id)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "No se puede eliminar este usuario porque tiene registros asociados."
            );
        }

        try {
            usuarioRepository.delete(usuario);
            usuarioRepository.flush();
        } catch (DataIntegrityViolationException exception) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "No se puede eliminar este usuario porque tiene registros asociados."
            );
        }
    }

    private Usuario buscarUsuario(Integer idUsuario) {
        return usuarioRepository.findById(idUsuario)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Usuario no encontrado"
                ));
    }

    private RolUsuario convertirRolCreable(String rol) {
        RolUsuario rolSeleccionado = convertirRolPersistible(rol);
        return rolSeleccionado == RolUsuario.Recepcionista
                || rolSeleccionado == RolUsuario.Veterinario
                ? rolSeleccionado
                : null;
    }

    private RolUsuario convertirRolPersistible(String rol) {
        try {
            RolUsuario rolSeleccionado = RolUsuario.valueOf(rol);
            return rolSeleccionado == RolUsuario.Invitado ? null : rolSeleccionado;
        } catch (IllegalArgumentException | NullPointerException exception) {
            return null;
        }
    }

    private boolean tieneRegistrosAsociados(Integer idUsuario) {
        return mascotaRepository.existsByUsuario_IdUsuario(idUsuario)
                || citaRepository.existsByRecepcionista_IdUsuarioOrVeterinario_IdUsuario(
                        idUsuario,
                        idUsuario
                )
                || reporteRepository.existsByAdministrador_IdUsuario(idUsuario);
    }

    private RedirectView redireccionSiNoEsAdministrador(HttpSession session) {
        try {
            sessionGuard.requireRole(session, RolUsuario.Administrador);
            return null;
        } catch (ResponseStatusException exception) {
            return new RedirectView("/login.html");
        }
    }
}
