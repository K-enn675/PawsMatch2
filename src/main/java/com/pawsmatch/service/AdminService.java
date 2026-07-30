package com.pawsmatch.service;

import com.pawsmatch.dto.PawsDtos.ReporteRequest;
import com.pawsmatch.dto.PawsDtos.UsuarioRequest;
import com.pawsmatch.model.Cita;
import com.pawsmatch.model.ExpedienteClinico;
import com.pawsmatch.model.Reporte;
import com.pawsmatch.model.RolUsuario;
import com.pawsmatch.model.Usuario;
import com.pawsmatch.repository.CitaRepository;
import com.pawsmatch.repository.ExpedienteClinicoRepository;
import com.pawsmatch.repository.MascotaRepository;
import com.pawsmatch.repository.ReporteRepository;
import com.pawsmatch.repository.UsuarioRepository;
import com.pawsmatch.repository.VacunaRepository;
import jakarta.transaction.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class AdminService {

    private final UsuarioRepository usuarioRepository;
    private final ReporteRepository reporteRepository;
    private final CitaRepository citaRepository;
    private final MascotaRepository mascotaRepository;
    private final ExpedienteClinicoRepository expedienteRepository;
    private final VacunaRepository vacunaRepository;
    private final PasswordEncoder passwordEncoder;

    public AdminService(
            UsuarioRepository usuarioRepository,
            ReporteRepository reporteRepository,
            CitaRepository citaRepository,
            MascotaRepository mascotaRepository,
            ExpedienteClinicoRepository expedienteRepository,
            VacunaRepository vacunaRepository,
            PasswordEncoder passwordEncoder
    ) {
        this.usuarioRepository = usuarioRepository;
        this.reporteRepository = reporteRepository;
        this.citaRepository = citaRepository;
        this.mascotaRepository = mascotaRepository;
        this.expedienteRepository = expedienteRepository;
        this.vacunaRepository = vacunaRepository;
        this.passwordEncoder = passwordEncoder;
    }

    public List<Map<String, Object>> usuarios() {
        return usuarioRepository.findAll().stream().map(this::usuarioDto).toList();
    }

    @Transactional
    public Map<String, Object> crearUsuario(UsuarioRequest request) {
        if (request.rol() != RolUsuario.Administrador
                && request.rol() != RolUsuario.Recepcionista
                && request.rol() != RolUsuario.Veterinario) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Selecciona un rol administrativo válido."
            );
        }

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
    public List<Map<String, Object>> actividadReciente() {
        return citaRepository.findAll().stream()
                .sorted(Comparator.comparing(this::fechaHoraCita).reversed())
                .limit(8)
                .map(this::actividadCitaDto)
                .toList();
    }

    public Map<String, Long> metricasDashboard() {
        return Map.of(
                "citasDelDia", citaRepository.countByFecha(LocalDate.now()),
                "pacientesRegistrados", mascotaRepository.count(),
                "veterinariosActivos", usuarioRepository.countByRol(RolUsuario.Veterinario),
                "reportesGenerados", reporteRepository.count()
        );
    }

    @Transactional
    public Map<String, Object> supervisionRecepcion() {
        LocalDate hoy = LocalDate.now();
        List<Cita> citas = citaRepository.findAllByOrderByFechaAscHoraAsc();
        List<Cita> citasHoy = citas.stream()
                .filter(cita -> hoy.equals(cita.getFecha()))
                .toList();

        Map<String, Long> metricas = new LinkedHashMap<>();
        metricas.put("citasHoy", (long) citasHoy.size());
        metricas.put("pendientes", contarEstado(citasHoy, "Pendiente"));
        metricas.put("confirmadas", contarEstados(citasHoy, "Confirmada", "PROGRAMADA"));
        metricas.put("enEspera", contarEstado(citasHoy, "EN_ESPERA"));

        List<Map<String, Object>> proximasCitas = citas.stream()
                .filter(cita -> !cita.getFecha().isBefore(hoy))
                .limit(10)
                .map(this::citaSupervisionDto)
                .toList();
        List<Map<String, Object>> solicitudesRecientes = citas.stream()
                .sorted(Comparator.comparing(this::fechaHoraCita).reversed())
                .limit(10)
                .map(this::citaSupervisionDto)
                .toList();

        Map<String, Object> resultado = new LinkedHashMap<>();
        resultado.put("metricas", metricas);
        resultado.put("proximasCitas", proximasCitas);
        resultado.put("solicitudesRecientes", solicitudesRecientes);
        return resultado;
    }

    @Transactional
    public Map<String, Object> supervisionVeterinaria() {
        LocalDate hoy = LocalDate.now();
        List<Cita> citas = citaRepository.findAllByOrderByFechaAscHoraAsc();
        List<Cita> citasClinicasHoy = citas.stream()
                .filter(cita -> hoy.equals(cita.getFecha()) && cita.getVeterinario() != null)
                .toList();

        Map<String, Long> metricas = new LinkedHashMap<>();
        metricas.put("citasClinicasHoy", (long) citasClinicasHoy.size());
        metricas.put("veterinariosActivos", usuarioRepository.countByRol(RolUsuario.Veterinario));
        metricas.put("consultasEnCurso", contarEstado(citasClinicasHoy, "EN_CONSULTA"));
        metricas.put("consultasCompletadas", contarEstado(citasClinicasHoy, "COMPLETADA"));

        List<Map<String, Object>> actividad = citasClinicasHoy.stream()
                .sorted(Comparator.comparing(Cita::getHora))
                .map(this::actividadVeterinariaDto)
                .toList();
        List<Map<String, Object>> expedientes = expedienteRepository.findAll().stream()
                .map(expediente -> expedienteSupervisionDto(expediente, citas))
                .sorted(Comparator.comparing(
                        item -> (LocalDateTime) item.get("ultimaAtencion"),
                        Comparator.nullsLast(Comparator.reverseOrder())
                ))
                .limit(10)
                .toList();

        Map<String, Object> resultado = new LinkedHashMap<>();
        resultado.put("metricas", metricas);
        resultado.put("actividadVeterinaria", actividad);
        resultado.put("expedientesRevisados", expedientes);
        return resultado;
    }

    @Transactional
    public Map<String, Object> datosReporte(String tipo, Usuario administrador) {
        String tipoNormalizado = tipo == null ? "" : tipo.trim().toLowerCase();
        List<Cita> citas = citaRepository.findAll();
        List<Map<String, Object>> metricas = new ArrayList<>();
        List<Map<String, Object>> barras = new ArrayList<>();
        List<Map<String, Object>> lista = new ArrayList<>();
        String titulo;
        String subtitulo;
        String icono;
        String observacion;

        switch (tipoNormalizado) {
            case "citas" -> {
                long confirmadas = contarEstado(citas, "Confirmada");
                long pendientes = contarEstado(citas, "Pendiente");
                long canceladas = contarEstados(citas, "Rechazada", "Cancelada");
                titulo = "Reporte de citas";
                subtitulo = "Resumen mensual de solicitudes, confirmaciones y estados de cita.";
                icono = "calendar";
                metricas.add(metrica("Citas registradas", citas.size(), "Total registrado"));
                metricas.add(metrica("Confirmadas", confirmadas, "Del total"));
                metricas.add(metrica("Pendientes", pendientes, "Por revisar"));
                metricas.add(metrica("Canceladas", canceladas, "Canceladas o rechazadas"));
                barras.add(barra("Confirmadas", confirmadas));
                barras.add(barra("Pendientes", pendientes));
                barras.add(barra("Canceladas", canceladas));
                lista.addAll(serviciosSolicitados(citas));
                observacion = "Se registraron " + citas.size() + " citas. "
                        + confirmadas + " confirmadas y " + canceladas + " canceladas.";
            }
            case "pacientes" -> {
                long pacientes = mascotaRepository.count();
                long expedientes = expedienteRepository.count();
                long vacunas = vacunaRepository.count();
                titulo = "Reporte de pacientes";
                subtitulo = "Mascotas registradas y expedientes clínicos.";
                icono = "paw";
                metricas.add(metrica("Pacientes registrados", pacientes, "Total de mascotas"));
                metricas.add(metrica("Pacientes activos", pacientes, "Sin estado inactivo registrado"));
                metricas.add(metrica("Expedientes registrados", expedientes, "Expedientes clínicos"));
                metricas.add(metrica("Vacunas registradas", vacunas, "Aplicaciones registradas"));
                mascotaRepository.findAll().stream()
                        .collect(java.util.stream.Collectors.groupingBy(
                                mascota -> mascota.getEspecie() == null || mascota.getEspecie().isBlank()
                                        ? "Sin especie" : mascota.getEspecie().trim(),
                                java.util.stream.Collectors.counting()
                        ))
                        .entrySet().stream()
                        .sorted(Map.Entry.<String, Long>comparingByValue().reversed())
                        .forEach(entry -> {
                            barras.add(barra(entry.getKey(), entry.getValue()));
                            lista.add(item(entry.getKey(), entry.getValue() + " pacientes"));
                        });
                observacion = "Actualmente hay " + pacientes + " pacientes registrados en el sistema.";
            }
            case "servicios" -> {
                List<Map<String, Object>> servicios = serviciosSolicitados(citas);
                long pendientes = contarEstado(citas, "Pendiente");
                long confirmadas = contarEstado(citas, "Confirmada");
                titulo = "Reporte de servicios";
                subtitulo = "Servicios más solicitados por clientes e invitados.";
                icono = "stethoscope";
                metricas.add(metrica("Servicios solicitados", citas.size(), "Total de citas"));
                metricas.add(metrica("Servicio principal", servicios.isEmpty() ? 0 : ((Number) servicios.get(0).get("valor")).longValue(), "Solicitudes del más frecuente"));
                metricas.add(metrica("Citas pendientes", pendientes, "Por revisar"));
                metricas.add(metrica("Citas confirmadas", confirmadas, "Confirmadas"));
                lista.addAll(servicios);
                servicios.forEach(servicio -> {
                    Map<String, Object> barraServicio = barra(
                            String.valueOf(servicio.get("titulo")),
                            ((Number) servicio.get("valor")).longValue()
                    );
                    barraServicio.put("comentarioRecepcion", servicio.get("comentarioRecepcion"));
                    barraServicio.put("comentarioSolicitante", servicio.get("comentarioSolicitante"));
                    barras.add(barraServicio);
                });
                observacion = citas.isEmpty()
                        ? "No hay servicios solicitados registrados."
                        : "Se registraron " + citas.size() + " solicitudes de servicio.";
            }
            case "usuarios" -> {
                long total = usuarioRepository.count();
                long administradores = usuarioRepository.countByRol(RolUsuario.Administrador);
                long recepcionistas = usuarioRepository.countByRol(RolUsuario.Recepcionista);
                long veterinarios = usuarioRepository.countByRol(RolUsuario.Veterinario);
                titulo = "Reporte de usuarios";
                subtitulo = "Personal activo e inactivo del sistema.";
                icono = "users";
                metricas.add(metrica("Total usuarios", total, "Todas las cuentas"));
                metricas.add(metrica("Administradores", administradores, "Personal administrador"));
                metricas.add(metrica("Recepcionistas", recepcionistas, "Personal de recepción"));
                metricas.add(metrica("Veterinarios", veterinarios, "Personal clínico"));
                barras.add(barra("Administradores", administradores));
                barras.add(barra("Recepcionistas", recepcionistas));
                barras.add(barra("Veterinarios", veterinarios));
                lista.add(item("Cuentas registradas", total + " usuarios"));
                observacion = "Actualmente existen " + total + " cuentas registradas.";
            }
            case "actividad" -> {
                long expedientes = expedienteRepository.count();
                long vacunas = vacunaRepository.count();
                long consultas = citas.size();
                long atendidos = contarEstados(citas, "Confirmada", "Completada", "Atendida");
                titulo = "Actividad clínica";
                subtitulo = "Expedientes, vacunas y consultas registradas.";
                icono = "notes";
                metricas.add(metrica("Expedientes", expedientes, "Expedientes registrados"));
                metricas.add(metrica("Vacunas aplicadas", vacunas, "Vacunas registradas"));
                metricas.add(metrica("Consultas registradas", consultas, "Citas del sistema"));
                metricas.add(metrica("Pacientes atendidos", atendidos, "Citas atendidas"));
                barras.add(barra("Expedientes", expedientes));
                barras.add(barra("Vacunas", vacunas));
                barras.add(barra("Consultas", consultas));
                lista.add(item("Expedientes clínicos", expedientes + " registros"));
                lista.add(item("Vacunas", vacunas + " registros"));
                observacion = "La actividad clínica registra " + expedientes + " expedientes y " + vacunas + " vacunas.";
            }
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tipo de reporte no válido.");
        }

        Map<String, Object> reporte = new LinkedHashMap<>();
        reporte.put("tipo", tipoNormalizado);
        reporte.put("titulo", titulo);
        reporte.put("subtitulo", subtitulo);
        reporte.put("icono", icono);
        reporte.put("generadoPor", administrador.getNombre());
        reporte.put("metricas", metricas);
        reporte.put("barras", barras);
        reporte.put("lista", lista);
        reporte.put("observaciones", List.of(observacion));
        return reporte;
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

    private Map<String, Object> actividadCitaDto(Cita cita) {
        String estado = cita.getEstado() == null ? "registrada" : cita.getEstado().trim().toLowerCase();
        String mascota = cita.getMascota() != null && cita.getMascota().getNombre() != null
                ? cita.getMascota().getNombre()
                : "una mascota";

        Map<String, Object> actividad = new LinkedHashMap<>();
        actividad.put("tipo", "Cita " + estado);
        actividad.put("descripcion", "Cita para " + mascota + " con estado " + estado + ".");
        actividad.put("fechaHora", fechaHoraCita(cita));
        actividad.put("icono", "calendar");
        return actividad;
    }

    private Map<String, Object> citaSupervisionDto(Cita cita) {
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("fecha", cita.getFecha());
        dto.put("hora", cita.getHora());
        dto.put("mascota", nombreMascota(cita));
        dto.put("solicitante", nombrePropietario(cita));
        dto.put("servicio", extraerServicio(cita.getMotivo()));
        dto.put("veterinario", cita.getVeterinario() == null
                ? "Sin asignar" : cita.getVeterinario().getNombre());
        dto.put("estado", cita.getEstado() == null ? "Sin estado" : cita.getEstado());
        return dto;
    }

    private Map<String, Object> actividadVeterinariaDto(Cita cita) {
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("hora", cita.getHora());
        dto.put("veterinario", cita.getVeterinario().getNombre());
        dto.put("mascota", nombreMascota(cita));
        dto.put("servicio", extraerServicio(cita.getMotivo()));
        dto.put("estado", cita.getEstado() == null ? "Sin estado" : cita.getEstado());
        dto.put("ultimaActualizacion", fechaHoraCita(cita));
        return dto;
    }

    private Map<String, Object> expedienteSupervisionDto(
            ExpedienteClinico expediente, List<Cita> citas
    ) {
        Cita ultimaAtencion = citas.stream()
                .filter(cita -> cita.getMascota() != null
                        && expediente.getMascota().getIdMascota().equals(cita.getMascota().getIdMascota())
                        && cita.getVeterinario() != null
                        && !fechaHoraCita(cita).isAfter(LocalDateTime.now()))
                .max(Comparator.comparing(this::fechaHoraCita))
                .orElse(null);

        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("mascota", expediente.getMascota().getNombre());
        dto.put("propietario", nombrePropietario(expediente));
        dto.put("veterinario", ultimaAtencion == null
                ? "Sin asignar" : ultimaAtencion.getVeterinario().getNombre());
        dto.put("ultimoDiagnostico", textoOAlternativa(
                expediente.getDiagnostico(), "Sin diagnóstico registrado"
        ));
        dto.put("ultimaAtencion", ultimaAtencion == null ? null : fechaHoraCita(ultimaAtencion));
        dto.put("estado", ultimaAtencion == null || ultimaAtencion.getEstado() == null
                ? "Sin atención registrada" : ultimaAtencion.getEstado());
        return dto;
    }

    private String nombreMascota(Cita cita) {
        return cita.getMascota() == null || cita.getMascota().getNombre() == null
                ? "Sin mascota" : cita.getMascota().getNombre();
    }

    private String nombrePropietario(Cita cita) {
        if (cita.getMascota() != null && cita.getMascota().getUsuario() != null) {
            return textoOAlternativa(cita.getMascota().getUsuario().getNombre(), "Sin solicitante");
        }
        if (cita.getMascota() != null && cita.getMascota().getInvitado() != null) {
            return textoOAlternativa(cita.getMascota().getInvitado().getNombre(), "Sin solicitante");
        }
        if (cita.getInvitado() != null) {
            return textoOAlternativa(cita.getInvitado().getNombre(), "Sin solicitante");
        }
        return "Sin solicitante";
    }

    private String nombrePropietario(ExpedienteClinico expediente) {
        if (expediente.getMascota().getUsuario() != null) {
            return textoOAlternativa(expediente.getMascota().getUsuario().getNombre(), "Sin propietario");
        }
        if (expediente.getMascota().getInvitado() != null) {
            return textoOAlternativa(expediente.getMascota().getInvitado().getNombre(), "Sin propietario");
        }
        return "Sin propietario";
    }

    private String textoOAlternativa(String texto, String alternativa) {
        return texto == null || texto.isBlank() ? alternativa : texto;
    }

    private long contarEstado(List<Cita> citas, String estado) {
        return citas.stream()
                .filter(cita -> estado.equalsIgnoreCase(cita.getEstado()))
                .count();
    }

    private long contarEstados(List<Cita> citas, String... estados) {
        return citas.stream()
                .filter(cita -> java.util.Arrays.stream(estados)
                        .anyMatch(estado -> estado.equalsIgnoreCase(cita.getEstado())))
                .count();
    }

    private List<Map<String, Object>> serviciosSolicitados(List<Cita> citas) {
        Map<String, Map<String, Object>> agrupados = new LinkedHashMap<>();

        citas.forEach(cita -> {
            String motivo = cita.getMotivo();
            String nombre = extraerServicio(motivo);
            Map<String, Object> servicio = agrupados.computeIfAbsent(nombre, clave -> {
                Map<String, Object> nuevo = new LinkedHashMap<>();
                nuevo.put("titulo", clave);
                nuevo.put("valor", 0L);
                nuevo.put("comentarioRecepcion", "Sin comentarios registrados.");
                nuevo.put("comentarioSolicitante", "Sin comentarios registrados.");
                return nuevo;
            });

            servicio.put("valor", ((Long) servicio.get("valor")) + 1);
            String comentarioRecepcion = cita.getComentarioRecepcion();
            if (comentarioRecepcion == null || comentarioRecepcion.isBlank()) {
                comentarioRecepcion = extraerComentarioRecepcion(motivo);
            }
            String comentarioSolicitante = extraerComentarioSolicitante(motivo);
            if (!comentarioRecepcion.isBlank()) {
                servicio.put("comentarioRecepcion", comentarioRecepcion);
            }
            if (!comentarioSolicitante.isBlank()) {
                servicio.put("comentarioSolicitante", comentarioSolicitante);
            }
        });

        return agrupados.values().stream()
                .sorted(Comparator.comparingLong(
                        servicio -> -((Number) servicio.get("valor")).longValue()
                ))
                .limit(5)
                .map(resumen -> {
                    Map<String, Object> servicio = new LinkedHashMap<>(resumen);
                    long cantidad = ((Number) servicio.get("valor")).longValue();
                    servicio.put("descripcion", cantidad + (cantidad == 1 ? " solicitud" : " solicitudes"));
                    return servicio;
                })
                .toList();
    }

    private String extraerServicio(String motivo) {
        if (motivo == null || motivo.isBlank()) return "Sin servicio";
        String limpio = motivo.trim().replaceFirst("(?i)^Servicio:\\s*", "");
        return limpio.split("(?i)\\s*\\|\\s*(?:Comentarios|Recepci[oó]n):\\s*", 2)[0].trim();
    }

    private String extraerComentarioSolicitante(String motivo) {
        return extraerSegmento(motivo, "Comentarios");
    }

    private String extraerComentarioRecepcion(String motivo) {
        return extraerSegmento(motivo, "Recepci[oó]n");
    }

    private String extraerSegmento(String motivo, String etiqueta) {
        if (motivo == null || motivo.isBlank()) return "";
        java.util.regex.Pattern patron = java.util.regex.Pattern.compile(
                "(?i)(?:^|\\|)\\s*" + etiqueta
                        + ":\\s*(.*?)(?=\\s*\\|\\s*(?:Comentarios|Recepci[oó]n):|$)"
        );
        java.util.regex.Matcher coincidencia = patron.matcher(motivo);
        return coincidencia.find() ? coincidencia.group(1).trim() : "";
    }

    private Map<String, Object> metrica(String titulo, long valor, String descripcion) {
        Map<String, Object> metrica = new LinkedHashMap<>();
        metrica.put("titulo", titulo);
        metrica.put("valor", valor);
        metrica.put("descripcion", descripcion);
        return metrica;
    }

    private Map<String, Object> barra(String nombre, long valor) {
        Map<String, Object> barra = new LinkedHashMap<>();
        barra.put("nombre", nombre);
        barra.put("valor", valor);
        return barra;
    }

    private Map<String, Object> item(String titulo, String descripcion) {
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("titulo", titulo);
        item.put("descripcion", descripcion);
        return item;
    }

    private LocalDateTime fechaHoraCita(Cita cita) {
        return LocalDateTime.of(cita.getFecha(), cita.getHora());
    }
}
