package com.pawsmatch.repository;

import com.pawsmatch.model.Vacuna;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface VacunaRepository extends JpaRepository<Vacuna, Integer> {
    List<Vacuna> findByExpediente_IdExpedienteOrderByFechaAplicacionDesc(Integer idExpediente);
}
