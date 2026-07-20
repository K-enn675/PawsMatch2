package com.pawsmatch.service;

import com.pawsmatch.dto.PawsDtos.ExpedienteRequest;
import com.pawsmatch.dto.PawsDtos.MascotaRequest;
import com.pawsmatch.dto.PawsDtos.VacunaRequest;
import com.pawsmatch.model.*;
import com.pawsmatch.repository.*;
import jakarta.transaction.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class ClinicaService {

    private final MascotaRepository mascotaRepository;
    private final ExpedienteClinicoRepository expedienteRepository;
    private final VacunaRepository vacunaRepository;

    public ClinicaService(
            MascotaRepository mascotaRepository,
            ExpedienteClinicoRepository expedienteRepository,
            VacunaRepository vacunaRepository
    ) {
        this.mascotaRepository = mascotaRepository;
        this.expedienteRepository = expedienteRepository;
        this.vacunaRepository = vacunaRepository;
    }

    public List<Map<String, Object>> mascotasCliente(Integer idUsuario) {
        return mascotaRepository.findByUsuario_IdUsuarioOrderByNombreAsc(idUsuario)
                .stream().map(this::mascotaDto).toList();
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
