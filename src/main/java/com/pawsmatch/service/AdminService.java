package com.pawsmatch.service;

import com.pawsmatch.dto.PawsDtos.ReporteRequest;
import com.pawsmatch.dto.PawsDtos.UsuarioRequest;
import com.pawsmatch.model.Reporte;
import com.pawsmatch.model.Usuario;
import com.pawsmatch.repository.ReporteRepository;
import com.pawsmatch.repository.UsuarioRepository;
import jakarta.transaction.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class AdminService {

    private final UsuarioRepository usuarioRepository;
    private final ReporteRepository reporteRepository;
    private final PasswordEncoder passwordEncoder;

    public AdminService(
            UsuarioRepository usuarioRepository,
            ReporteRepository reporteRepository,
            PasswordEncoder passwordEncoder
    ) {
        this.usuarioRepository = usuarioRepository;
        this.reporteRepository = reporteRepository;
        this.passwordEncoder = passwordEncoder;
    }

    public List<Map<String, Object>> usuarios() {
        return usuarioRepository.findAll().stream().map(this::usuarioDto).toList();
    }

    @Transactional
    public Map<String, Object> crearUsuario(UsuarioRequest request) {
        usuarioRepository.findByCorreoIgnoreCase(request.correo())
                .ifPresent(usuario -> {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "El correo ya está registrado.");
                });

        Usuario usuario = new Usuario();
        usuario.setNombre(request.nombre().trim());
        usuario.setCorreo(request.correo().trim().toLowerCase());
        usuario.setPassword(passwordEncoder.encode(request.password()));
        usuario.setRol(request.rol());

        return usuarioDto(usuarioRepository.save(usuario));
    }

    public List<Map<String, Object>> reportes() {
        return reporteRepository.findAllByOrderByFechaGeneracionDesc().stream().map(this::reporteDto).toList();
    }

    @Transactional
    public Map<String, Object> crearReporte(Usuario administrador, ReporteRequest request) {
        Reporte reporte = new Reporte();
        reporte.setTipo(request.tipo().trim());
        reporte.setFechaGeneracion(LocalDate.now());
        reporte.setAdministrador(administrador);
        return reporteDto(reporteRepository.save(reporte));
    }

    private Map<String, Object> usuarioDto(Usuario usuario) {
        return Map.of(
                "idUsuario", usuario.getIdUsuario(),
                "nombre", usuario.getNombre(),
                "correo", usuario.getCorreo(),
                "rol", usuario.getRol().name()
        );
    }

    private Map<String, Object> reporteDto(Reporte reporte) {
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("idReporte", reporte.getIdReporte());
        dto.put("tipo", reporte.getTipo());
        dto.put("fechaGeneracion", reporte.getFechaGeneracion());
        dto.put("administrador", reporte.getAdministrador().getNombre());
        return dto;
    }
}
