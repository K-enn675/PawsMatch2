package com.pawsmatch.repository;

import com.pawsmatch.model.RolUsuario;
import com.pawsmatch.model.Usuario;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UsuarioRepository extends JpaRepository<Usuario, Integer> {

    Optional<Usuario> findByCorreoIgnoreCase(String correo);

    List<Usuario> findByRolOrderByNombreAsc(RolUsuario rol);
    long countByRol(RolUsuario rol);
}
