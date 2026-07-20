package com.pawsmatch.repository;

import com.pawsmatch.model.ExpedienteClinico;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface ExpedienteClinicoRepository extends JpaRepository<ExpedienteClinico, Integer> {
    Optional<ExpedienteClinico> findFirstByMascota_IdMascota(Integer idMascota);
}
