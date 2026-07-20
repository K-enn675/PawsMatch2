package com.pawsmatch.config;

import com.pawsmatch.model.*;
import com.pawsmatch.repository.*;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.LocalDate;
import java.time.LocalTime;

@Configuration
public class DataInitializer {

    @Bean
    CommandLineRunner initData(
            UsuarioRepository usuarioRepository,
            MascotaRepository mascotaRepository,
            ExpedienteClinicoRepository expedienteRepository,
            CitaRepository citaRepository,
            PasswordEncoder passwordEncoder
    ) {
        return args -> {
            if (usuarioRepository.count() > 0) {
                return;
            }

            Usuario admin = crearUsuario(
                    usuarioRepository, passwordEncoder,
                    "Administrador PawsMatch", "admin@pawsmatch.com", RolUsuario.Administrador
            );

            Usuario recepcion = crearUsuario(
                    usuarioRepository, passwordEncoder,
                    "Recepción PawsMatch", "recepcion@pawsmatch.com", RolUsuario.Recepcionista
            );

            Usuario veterinario = crearUsuario(
                    usuarioRepository, passwordEncoder,
                    "Dra. Ana Veterinaria", "veterinario@pawsmatch.com", RolUsuario.Veterinario
            );

            Usuario cliente = crearUsuario(
                    usuarioRepository, passwordEncoder,
                    "Cliente Demostración", "cliente@pawsmatch.com", RolUsuario.Cliente
            );

            Mascota mascota = new Mascota();
            mascota.setNombre("Luna");
            mascota.setEspecie("Gato");
            mascota.setRaza("Siamés");
            mascota.setEdad(3);
            mascota.setUsuario(cliente);
            mascota = mascotaRepository.save(mascota);

            ExpedienteClinico expediente = new ExpedienteClinico();
            expediente.setMascota(mascota);
            expediente.setHistorial("Paciente registrado para demostración.");
            expediente.setDiagnostico("Sin diagnóstico actual.");
            expediente.setTratamiento("Sin tratamiento actual.");
            expedienteRepository.save(expediente);

            Cita cita = new Cita();
            cita.setFecha(LocalDate.now().plusDays(1));
            cita.setHora(LocalTime.of(10, 30));
            cita.setMotivo("Consulta general");
            cita.setEstado("Confirmada");
            cita.setMascota(mascota);
            cita.setRecepcionista(recepcion);
            cita.setVeterinario(veterinario);
            citaRepository.save(cita);

            System.out.println("Usuarios de demostración creados. Contraseña: 123456");
        };
    }

    private Usuario crearUsuario(
            UsuarioRepository repository,
            PasswordEncoder encoder,
            String nombre,
            String correo,
            RolUsuario rol
    ) {
        Usuario usuario = new Usuario();
        usuario.setNombre(nombre);
        usuario.setCorreo(correo);
        usuario.setPassword(encoder.encode("123456"));
        usuario.setRol(rol);
        return repository.save(usuario);
    }
}
