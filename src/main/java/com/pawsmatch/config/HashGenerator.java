package com.pawsmatch.config;

import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

public final class HashGenerator {

    private HashGenerator() {
        // Clase de utilidad: no debe instanciarse.
    }

    public static void main(String[] args) {
        String passwordPlano = "123456";
        PasswordEncoder encoder = new BCryptPasswordEncoder();
        String hash = encoder.encode(passwordPlano);

        System.out.println("Hash BCrypt:");
        System.out.println(hash);
        System.out.println("Longitud: " + hash.length());
        System.out.println(
                "Validación de 123456: "
                        + encoder.matches(passwordPlano, hash)
        );
    }
}
