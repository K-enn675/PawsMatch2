package com.pawsmatch.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
public class SecurityConfig {

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
            .csrf(csrf -> csrf.disable())
            .authorizeHttpRequests(auth -> auth
                .requestMatchers(
                    "/",
                    "/index.html",
                    "/login.html",
                    "/cita-express.html",

                    "/citas-cliente.html",
                    "/citas-recepcion.html",

                    "/dashboard-admin.html",
                    "/dashboard-cliente.html",
                    "/dashboard-recepcion.html",
                    "/dashboard-veterinario.html",

                    "/expediente-veterinario.html",
                    "/mascotas-cliente.html",
                    "/pacientes-veterinario.html",
                    "/reportes-admin.html",
                    "/usuarios-admin.html",

                    "/auth/**",
                    "/api/**",

                    "/css/**",
                    "/js/**",
                    "/img/**",
                    "/images/**",
                    "/assets/**"
                ).permitAll()
                .anyRequest().permitAll()
            )
            .formLogin(form -> form.disable())
            .httpBasic(basic -> basic.disable());

        return http.build();
    }
}