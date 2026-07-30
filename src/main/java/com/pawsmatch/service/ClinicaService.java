package com.pawsmatch.service;

import com.pawsmatch.dto.PawsDtos.ExpedienteRequest;
import com.pawsmatch.dto.PawsDtos.MascotaRequest;
import com.pawsmatch.dto.PawsDtos.RecepcionRegistrarPacienteRequest;
import com.pawsmatch.dto.PawsDtos.VacunaRequest;
import com.pawsmatch.model.*;
import com.pawsmatch.repository.*;
import jakarta.transaction.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import java.util.UUID;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class ClinicaService {

    private static final List<String> ESTADOS_CLINICOS_PERMITIDOS = List.of(
            "Confirmada", "PROGRAMADA", "EN_ESPERA", "EN_CONSULTA", "COMPLETADA"
    );

    private final MascotaRepository mascotaRepository;
    private final ExpedienteClinicoRepository expedienteRepository;
    private final VacunaRepository vacunaRepository;
    private final CitaRepository citaRepository;
    private final UsuarioRepository usuarioRepository;

    public ClinicaService(
            MascotaRepository mascotaRepository,
            ExpedienteClinicoRepository expedienteRepository,
            VacunaRepository vacunaRepository,
            CitaRepository citaRepository,
            UsuarioRepository usuarioRepository
    ) {
        this.mascotaRepository = mascotaRepository;
        this.expedienteRepository = expedienteRepository;
        this.vacunaRepository = vacunaRepository;
        this.citaRepository = citaRepository;
        this.usuarioRepository = usuarioRepository;
    }

    public List<Map<String, Object>> mascotasCliente(Integer idUsuario) {
        return mascotaRepository.findByUsuario_IdUsuarioOrderByNombreAsc(idUsuario)
                .stream().map(this::mascotaDto).toList();
    }

    @Transactional
    public Map<String, Object> expedienteCliente(Integer idUsuario, Integer idMascota) {
        Mascota mascota = mascotaRepository.findById(idMascota)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Mascota no encontrada."
                ));
        validarPropiedadCliente(idUsuario, mascota);

        ExpedienteClinico expediente = expedienteRepository
                .findFirstByMascota_IdMascota(idMascota)
                .orElse(null);
        List<Cita> citas = citaRepository
                .findByMascota_Usuario_IdUsuarioOrderByFechaDescHoraDesc(idUsuario)
                .stream()
                .filter(cita -> cita.getMascota() != null
                        && idMascota.equals(cita.getMascota().getIdMascota()))
                .toList();
        LocalDateTime ahora = LocalDateTime.now();

        List<Cita> consultas = citas.stream()
                .filter(cita -> !fechaHora(cita).isAfter(ahora))
                .filter(cita -> esEstadoConsultaFinalizada(cita.getEstado()))
                .sorted(Comparator.comparing(this::fechaHora).reversed())
                .toList();
        Cita ultimaConsulta = consultas.stream().findFirst().orElse(null);
        Cita proximaCita = citas.stream()
                .filter(cita -> fechaHora(cita).isAfter(ahora))
                .filter(cita -> !esEstadoCerrado(cita.getEstado()))
                .min(Comparator.comparing(this::fechaHora))
                .orElse(null);

        Map<String, Object> resultado = new LinkedHashMap<>();
        resultado.put("idMascota", mascota.getIdMascota());
        resultado.put("nombre", textoVisible(mascota.getNombre()));
        resultado.put("especie", textoVisible(mascota.getEspecie()));
        resultado.put("raza", textoVisible(mascota.getRaza()));
        resultado.put("edad", mascota.getEdad());
        resultado.put("estado", "Activo");
        resultado.put("ultimaConsulta", ultimaConsulta == null
                ? null : consultaClienteDto(ultimaConsulta, expediente, true));
        resultado.put("vacunas", expediente == null
                ? List.of()
                : vacunaRepository.findByExpediente_IdExpedienteOrderByFechaAplicacionDesc(
                        expediente.getIdExpediente()
                ).stream().map(this::vacunaClienteDto).toList());
        resultado.put("proximaCita", proximaCita == null
                ? null : proximaCitaClienteDto(proximaCita));
        resultado.put("notas", notasClienteDto(expediente, ultimaConsulta));
        resultado.put("historial", consultas.stream()
                .map(cita -> consultaClienteDto(cita, expediente, cita == ultimaConsulta))
                .toList());
        return resultado;
    }

    @Transactional
    public void validarPropiedadCliente(Integer idUsuario, Integer idMascota) {
        Mascota mascota = mascotaRepository.findById(idMascota)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Mascota no encontrada."
                ));
        validarPropiedadCliente(idUsuario, mascota);
    }

    private void validarPropiedadCliente(Integer idUsuario, Mascota mascota) {
        if (mascota.getUsuario() == null
                || !idUsuario.equals(mascota.getUsuario().getIdUsuario())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "No tienes permiso para consultar este expediente."
            );
        }
    }

    private Map<String, Object> consultaClienteDto(
            Cita cita, ExpedienteClinico expediente, boolean incluirDetalleActual
    ) {
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("fecha", cita.getFecha());
        dto.put("hora", cita.getHora());
        dto.put("servicio", extraerServicio(cita.getMotivo()));
        dto.put("estado", cita.getEstado());
        dto.put("diagnostico", incluirDetalleActual && expediente != null
                ? textoNullable(expediente.getDiagnostico()) : null);
        dto.put("tratamiento", incluirDetalleActual && expediente != null
                ? textoNullable(expediente.getTratamiento()) : null);
        dto.put("notas", incluirDetalleActual && expediente != null
                ? notaClinica(expediente.getHistorial()) : null);
        if (cita.getVeterinario() != null) {
            dto.put("profesionalAtendio", textoVisible(cita.getVeterinario().getNombre()));
        }
        return dto;
    }

    private Map<String, Object> proximaCitaClienteDto(Cita cita) {
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("fecha", cita.getFecha());
        dto.put("hora", cita.getHora());
        dto.put("servicio", extraerServicio(cita.getMotivo()));
        dto.put("estado", cita.getEstado());
        dto.put("comentarioRecepcion", textoNullable(cita.getComentarioRecepcion()));
        return dto;
    }

    private Map<String, Object> vacunaClienteDto(Vacuna vacuna) {
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("nombre", textoVisible(vacuna.getNombre()));
        dto.put("fechaAplicacion", vacuna.getFechaAplicacion());
        dto.put("proximaAplicacion", vacuna.getProximaAplicacion());
        return dto;
    }

    private List<Map<String, Object>> notasClienteDto(
            ExpedienteClinico expediente, Cita ultimaConsulta
    ) {
        if (expediente == null || notaClinica(expediente.getHistorial()) == null) {
            return List.of();
        }
        Map<String, Object> nota = new LinkedHashMap<>();
        nota.put("fecha", ultimaConsulta == null ? null : ultimaConsulta.getFecha());
        nota.put("texto", notaClinica(expediente.getHistorial()));
        nota.put("indicaciones", textoNullable(expediente.getTratamiento()));
        return List.of(nota);
    }

    private boolean esEstadoConsultaFinalizada(String estado) {
        return estado != null && (
                estado.equalsIgnoreCase("COMPLETADA")
                        || estado.equalsIgnoreCase("Completada")
                        || estado.equalsIgnoreCase("Atendida")
                        || estado.equalsIgnoreCase("Finalizada")
        );
    }

    private boolean esEstadoCerrado(String estado) {
        return estado != null && (
                esEstadoConsultaFinalizada(estado)
                        || estado.equalsIgnoreCase("Cancelada")
                        || estado.equalsIgnoreCase("Rechazada")
        );
    }

    private LocalDateTime fechaHora(Cita cita) {
        return LocalDateTime.of(cita.getFecha(), cita.getHora());
    }

    private String textoVisible(String valor) {
        return valor == null || valor.isBlank() ? "Sin información" : valor.trim();
    }

    private String textoNullable(String valor) {
        return valor == null || valor.isBlank() ? null : valor.trim();
    }

    private String notaClinica(String historial) {
        if (historial == null || historial.isBlank()
                || historial.trim().matches("(?i)^Expediente creado.*")) {
            return null;
        }
        return historial.trim();
    }

    @Transactional
    public List<Map<String, Object>> pacientesVeterinario() {
        return mascotaRepository.findAllByOrderByNombreAsc()
                .stream()
                .map(this::pacienteDto)
                .toList();
    }

    public List<Map<String, Object>> pacientesVeterinario(Integer idVeterinario) {
        List<Cita> citasValidas = citasClinicasVeterinario(idVeterinario);
        return pacientesDesdeCitas(citasValidas);
    }

    public Map<String, Object> expedienteVeterinario(Integer idVeterinario, Integer idMascota) {
        validarPacienteAsignado(idVeterinario, idMascota, false);
        Map<String, Object> resultado = new LinkedHashMap<>(expedientePorMascota(idMascota));
        List<Map<String, Object>> visitas = citaRepository
                .findByVeterinario_IdUsuarioAndMascota_IdMascotaOrderByFechaDescHoraDesc(
                        idVeterinario, idMascota
                ).stream().map(cita -> {
                    Map<String, Object> visita = new LinkedHashMap<>();
                    visita.put("fecha", cita.getFecha());
                    visita.put("hora", cita.getHora());
                    visita.put("servicio", extraerServicio(cita.getMotivo()));
                    visita.put("estado", cita.getEstado());
                    return visita;
                }).toList();
        resultado.put("visitas", visitas);
        return resultado;
    }

    @Transactional
    public Map<String, Object> actualizarExpedienteVeterinario(
            Integer idVeterinario, Integer idMascota, ExpedienteRequest request
    ) {
        validarPacienteAsignado(idVeterinario, idMascota, true);
        return actualizarExpediente(idMascota, request);
    }

    @Transactional
    public Map<String, Object> agregarVacunaVeterinario(
            Integer idVeterinario, Integer idMascota, VacunaRequest request
    ) {
        validarPacienteAsignado(idVeterinario, idMascota, true);
        ExpedienteClinico expediente = expedienteRepository.findFirstByMascota_IdMascota(idMascota)
                .orElseGet(() -> {
                    Mascota mascota = mascotaRepository.findById(idMascota)
                            .orElseThrow(() -> new ResponseStatusException(
                                    HttpStatus.NOT_FOUND, "Mascota no encontrada."
                            ));
                    ExpedienteClinico nuevo = new ExpedienteClinico();
                    nuevo.setMascota(mascota);
                    nuevo.setHistorial("Sin antecedentes registrados.");
                    return expedienteRepository.save(nuevo);
                });
        return agregarVacuna(expediente.getIdExpediente(), request);
    }

    @Transactional
    public Map<String, Object> agregarVacunaVeterinarioPorExpediente(
            Integer idVeterinario, Integer idExpediente, VacunaRequest request
    ) {
        ExpedienteClinico expediente = expedienteRepository.findById(idExpediente)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Expediente no encontrado."
                ));
        validarPacienteAsignado(idVeterinario, expediente.getMascota().getIdMascota(), true);
        return agregarVacuna(idExpediente, request);
    }

    private void validarPacienteAsignado(
            Integer idVeterinario, Integer idMascota, boolean modificacion
    ) {
        if (!citaRepository.existsByVeterinario_IdUsuarioAndMascota_IdMascotaAndEstadoIn(
                idVeterinario, idMascota, ESTADOS_CLINICOS_PERMITIDOS
        )) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    modificacion
                            ? "No tienes permiso para modificar este expediente."
                            : "No tienes permiso para consultar este expediente."
            );
        }
    }

    @Transactional
    public Map<String, Object> crearMascota(Usuario cliente, MascotaRequest request) {
        Mascota mascota = new Mascota();
        mascota.setNombre(request.nombre().trim());
        mascota.setEspecie(request.especie().trim());
        mascota.setRaza(request.raza());
        mascota.setEdad(request.edad());
        mascota.setUsuario(cliente);
        mascota = mascotaRepository.save(mascota);

        ExpedienteClinico expediente = new ExpedienteClinico();
        expediente.setMascota(mascota);
        expediente.setHistorial("Expediente creado.");
        expedienteRepository.save(expediente);

        return mascotaDto(mascota);
    }

    @Transactional
    public Map<String, Object> registrarPacienteRecepcion(RecepcionRegistrarPacienteRequest request) {
        String correoNormalizado = request.correo().trim().toLowerCase();

        Usuario cliente = usuarioRepository.findByCorreoIgnoreCase(correoNormalizado)
                .orElse(null);

        String contrasenaTemporal = null;
        if (cliente == null) {
            cliente = new Usuario();
            cliente.setNombre(request.nombreDueno().trim());
            cliente.setCorreo(correoNormalizado);
            contrasenaTemporal = UUID.randomUUID().toString().replace("-", "");
            cliente.setPassword(new BCryptPasswordEncoder().encode(contrasenaTemporal));
            cliente.setRol(RolUsuario.Cliente);
            cliente = usuarioRepository.save(cliente);
        } else if (cliente.getRol() != RolUsuario.Cliente) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "El correo ya existe con un rol diferente a cliente.");
        }

        Mascota mascota = new Mascota();
        mascota.setNombre(request.nombreMascota().trim());
        mascota.setEspecie(request.especie().trim());
        mascota.setRaza(request.raza());
        mascota.setEdad(request.edad());
        mascota.setUsuario(cliente);
        mascota = mascotaRepository.save(mascota);

        ExpedienteClinico expediente = new ExpedienteClinico();
        expediente.setMascota(mascota);
        String historial = "Expediente creado desde recepción.";
        if (request.observaciones() != null && !request.observaciones().trim().isEmpty()) {
            historial += " Observaciones: " + request.observaciones().trim();
        }
        expediente.setHistorial(historial);
        expedienteRepository.save(expediente);

        Map<String, Object> respuesta = Map.of(
                "clienteId", cliente.getIdUsuario(),
                "clienteNombre", cliente.getNombre(),
                "correo", cliente.getCorreo(),
                "mascotaId", mascota.getIdMascota(),
                "mascotaNombre", mascota.getNombre(),
                "especie", mascota.getEspecie(),
                "raza", mascota.getRaza() == null ? "" : mascota.getRaza(),
                "edad", mascota.getEdad() == null ? 0 : mascota.getEdad()
        );

        if (contrasenaTemporal != null) {
            Map<String, Object> conPassword = new java.util.HashMap<>(respuesta);
            conPassword.put("passwordTemporal", contrasenaTemporal);
            return conPassword;
        }

        return respuesta;
    }

    public Map<String, Object> expedientePorMascota(Integer idMascota) {
        Mascota mascota = mascotaRepository.findById(idMascota)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Mascota no encontrada."));

        ExpedienteClinico expediente = expedienteRepository.findFirstByMascota_IdMascota(idMascota)
                .orElseGet(() -> {
                    ExpedienteClinico nuevo = new ExpedienteClinico();
                    nuevo.setMascota(mascota);
                    nuevo.setHistorial("Sin antecedentes registrados.");
                    return expedienteRepository.save(nuevo);
                });

        return expedienteDto(expediente);
    }

    public Map<String, Object> expedienteSoloLectura(Integer idMascota) {
        Mascota mascota = mascotaRepository.findById(idMascota)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Mascota no encontrada."));

        return expedienteRepository.findFirstByMascota_IdMascota(idMascota)
                .map(this::expedienteDto)
                .orElseGet(() -> {
                    Map<String, Object> dto = new LinkedHashMap<>();
                    dto.put("idExpediente", null);
                    dto.put("idMascota", mascota.getIdMascota());
                    dto.put("mascota", mascota.getNombre());
                    dto.put("especie", mascota.getEspecie());
                    dto.put("raza", mascota.getRaza());
                    dto.put("historial", "Sin antecedentes registrados.");
                    dto.put("diagnostico", null);
                    dto.put("tratamiento", null);
                    dto.put("vacunas", List.of());
                    return dto;
                });
    }

    public Map<String, Object> dashboardVeterinario(Integer idVeterinario) {
        List<Cita> citas = citasClinicasVeterinario(idVeterinario);
        Set<Integer> idsMascotasAsignadas = citas.stream()
                .filter(cita -> cita.getMascota() != null)
                .map(cita -> cita.getMascota().getIdMascota())
                .collect(Collectors.toSet());
        List<Map<String, Object>> pacientes = pacientesDesdeCitas(citas);
        LocalDate hoy = LocalDate.now();

        long totalCitasHoy = citas.stream()
                .filter(cita -> hoy.equals(cita.getFecha()))
                .count();

        long pacientesAtendidos = citas.stream()
                .filter(cita -> {
                    String estado = cita.getEstado();
                    return "Confirmada".equalsIgnoreCase(estado)
                            || "Completada".equalsIgnoreCase(estado)
                            || "Atendida".equalsIgnoreCase(estado);
                })
                .count();

        List<ExpedienteClinico> expedientesAsignados = expedienteRepository.findAll().stream()
                .filter(expediente -> idsMascotasAsignadas.contains(expediente.getMascota().getIdMascota()))
                .toList();
        Set<Integer> idsExpedientesAsignados = expedientesAsignados.stream()
                .map(ExpedienteClinico::getIdExpediente)
                .collect(Collectors.toSet());
        long expedientesActualizados = expedientesAsignados.size();
        long vacunasAplicadas = vacunaRepository.findAll().stream()
                .filter(vacuna -> idsExpedientesAsignados.contains(vacuna.getExpediente().getIdExpediente()))
                .count();

        List<Map<String, Object>> citasHoy = citas.stream()
                .filter(cita -> hoy.equals(cita.getFecha()))
                .sorted(Comparator.comparing(Cita::getHora))
                .map(this::citaDashboardDto)
                .toList();

        Set<Integer> pacientesAgregados = new HashSet<>();
        List<Map<String, Object>> pacientesRecientes = citas.stream()
                .filter(cita -> cita.getMascota() != null)
                .filter(cita -> pacientesAgregados.add(cita.getMascota().getIdMascota()))
                .limit(8)
                .map(cita -> {
                    Map<String, Object> paciente = new LinkedHashMap<>();
                    paciente.put("idMascota", cita.getMascota().getIdMascota());
                    paciente.put("mascota", cita.getMascota().getNombre());
                    paciente.put("propietario", cita.getMascota().getUsuario() != null
                            ? cita.getMascota().getUsuario().getNombre()
                            : cita.getMascota().getInvitado() != null
                                    ? cita.getMascota().getInvitado().getNombre()
                                    : "Sin propietario");
                    paciente.put("servicio", extraerServicio(cita.getMotivo()));
                    paciente.put("ultimaAtencion", cita.getFecha());
                    paciente.put("estado", cita.getEstado());
                    return paciente;
                })
                .toList();

        return Map.of(
                "totalCitasHoy", totalCitasHoy,
                "pacientesAtendidos", pacientesAtendidos,
                "expedientesActualizados", expedientesActualizados,
                "vacunasAplicadas", vacunasAplicadas,
                "pacientes", pacientes,
                "citasHoy", citasHoy,
                "pacientesRecientes", pacientesRecientes
        );
    }

    private List<Cita> citasClinicasVeterinario(Integer idVeterinario) {
        return citaRepository.findByVeterinario_IdUsuarioAndEstadoInOrderByFechaDescHoraDesc(
                idVeterinario, ESTADOS_CLINICOS_PERMITIDOS
        );
    }

    private List<Map<String, Object>> pacientesDesdeCitas(List<Cita> citas) {
        Map<Integer, Mascota> pacientesUnicos = new LinkedHashMap<>();
        citas.stream()
                .map(Cita::getMascota)
                .filter(java.util.Objects::nonNull)
                .forEach(mascota -> pacientesUnicos.putIfAbsent(mascota.getIdMascota(), mascota));
        return pacientesUnicos.values().stream().map(this::pacienteDto).toList();
    }

    public List<Map<String, Object>> agendaVeterinarioHoy(Integer idVeterinario) {
        return citaRepository.findByVeterinario_IdUsuarioAndFechaOrderByHoraAsc(
                idVeterinario, LocalDate.now()
        ).stream().map(this::citaDashboardDto).toList();
    }

    public Map<String, Object> cambiarEstadoCita(
            Integer idCita, Integer idVeterinario, String esperado, String nuevo
    ) {
        Cita cita = citaRepository.findById(idCita)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cita no encontrada."));
        if (cita.getVeterinario() == null
                || !idVeterinario.equals(cita.getVeterinario().getIdUsuario())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "No puedes modificar una cita asignada a otro veterinario.");
        }
        if (!esperado.equalsIgnoreCase(cita.getEstado())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "La transición de estado no es válida.");
        }
        cita.setEstado(nuevo);
        return citaDashboardDto(citaRepository.save(cita));
    }

    private Map<String, Object> citaDashboardDto(Cita cita) {
        return Map.of(
                "idCita", cita.getIdCita(),
                "hora", cita.getHora(),
                "mascota", cita.getMascota() != null ? cita.getMascota().getNombre() : "Sin mascota",
                "servicio", extraerServicio(cita.getMotivo()),
                "propietario", cita.getMascota() != null && cita.getMascota().getUsuario() != null
                        ? cita.getMascota().getUsuario().getNombre()
                        : cita.getInvitado() != null ? cita.getInvitado().getNombre() : "Sin propietario",
                "estado", cita.getEstado(),
                "idMascota", cita.getMascota() != null ? cita.getMascota().getIdMascota() : null
        );
    }

    private String extraerServicio(String motivo) {
        if (motivo == null || motivo.isBlank()) {
            return "Sin servicio";
        }

        if (motivo.contains("| Recepción:")) {
            return motivo.split("\\| Recepción:")[0].trim();
        }

        return motivo.trim();
    }

    @Transactional
    public Map<String, Object> actualizarExpediente(Integer idMascota, ExpedienteRequest request) {
        Mascota mascota = mascotaRepository.findById(idMascota)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Mascota no encontrada."));

        ExpedienteClinico expediente = expedienteRepository.findFirstByMascota_IdMascota(idMascota)
                .orElseGet(() -> {
                    ExpedienteClinico nuevo = new ExpedienteClinico();
                    nuevo.setMascota(mascota);
                    return nuevo;
                });

        expediente.setHistorial(request.historial());
        expediente.setDiagnostico(request.diagnostico());
        expediente.setTratamiento(request.tratamiento());

        return expedienteDto(expedienteRepository.save(expediente));
    }

    @Transactional
    public Map<String, Object> agregarVacuna(Integer idExpediente, VacunaRequest request) {
        ExpedienteClinico expediente = expedienteRepository.findById(idExpediente)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Expediente no encontrado."));

        Vacuna vacuna = new Vacuna();
        vacuna.setNombre(request.nombre().trim());
        vacuna.setFechaAplicacion(request.fechaAplicacion());
        vacuna.setProximaAplicacion(request.proximaAplicacion());
        vacuna.setExpediente(expediente);
        vacuna = vacunaRepository.save(vacuna);

        return vacunaDto(vacuna);
    }

    private Map<String, Object> mascotaDto(Mascota mascota) {
        return Map.of(
                "idMascota", mascota.getIdMascota(),
                "nombre", mascota.getNombre(),
                "especie", mascota.getEspecie() == null ? "" : mascota.getEspecie(),
                "raza", mascota.getRaza() == null ? "" : mascota.getRaza(),
                "edad", mascota.getEdad() == null ? 0 : mascota.getEdad()
        );
    }

    private Map<String, Object> pacienteDto(Mascota mascota) {
        String propietario = "Sin información";
        String telefono = "Sin teléfono";
        String origen = "Sin información";

        if (mascota.getUsuario() != null) {
            propietario = mascota.getUsuario().getNombre() != null ? mascota.getUsuario().getNombre() : "Sin información";
            telefono = mascota.getUsuario().getTelefono() != null
                    ? mascota.getUsuario().getTelefono()
                    : "Sin teléfono";
            origen = "Cliente";
        } else if (mascota.getInvitado() != null) {
            propietario = mascota.getInvitado().getNombre() != null ? mascota.getInvitado().getNombre() : "Sin información";
            telefono = mascota.getInvitado().getTelefono() != null ? mascota.getInvitado().getTelefono() : "Sin teléfono";
            origen = "Invitado";
        }

        Map<String, Object> paciente = new LinkedHashMap<>();
        paciente.put("idMascota", mascota.getIdMascota());
        paciente.put("nombre", mascota.getNombre());
        paciente.put("especie", mascota.getEspecie() == null ? "Sin información" : mascota.getEspecie());
        paciente.put("raza", mascota.getRaza() == null ? "Sin información" : mascota.getRaza());
        paciente.put("edad", mascota.getEdad());
        paciente.put("propietario", propietario);
        paciente.put("telefono", telefono);
        paciente.put("origen", origen);
        return paciente;
    }

    private Map<String, Object> expedienteDto(ExpedienteClinico expediente) {
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("idExpediente", expediente.getIdExpediente());
        dto.put("idMascota", expediente.getMascota().getIdMascota());
        dto.put("mascota", expediente.getMascota().getNombre());
        dto.put("especie", expediente.getMascota().getEspecie());
        dto.put("raza", expediente.getMascota().getRaza());
        dto.put("historial", expediente.getHistorial());
        dto.put("diagnostico", expediente.getDiagnostico());
        dto.put("tratamiento", expediente.getTratamiento());
        dto.put("vacunas", vacunaRepository.findByExpediente_IdExpedienteOrderByFechaAplicacionDesc(
                expediente.getIdExpediente()
        ).stream().map(this::vacunaDto).toList());
        return dto;
    }

    private Map<String, Object> vacunaDto(Vacuna vacuna) {
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("idVacuna", vacuna.getIdVacuna());
        dto.put("nombre", vacuna.getNombre());
        dto.put("fechaAplicacion", vacuna.getFechaAplicacion());
        dto.put("proximaAplicacion", vacuna.getProximaAplicacion());
        return dto;
    }
}
