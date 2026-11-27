package io.muonica.demo;

import io.muonica.spring.config.MuonicaDocumentation;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class ApiDocumentationConfig {
    @Bean
    MuonicaDocumentation muonicaDocumentation() {
        return MuonicaDocumentation.builder()
                .project(
                        "Muonica demo API",
                        "0.1.0",
                        "A Spring MVC application used to demonstrate Muonica.")
                .server("https://api.muonica.example", "Production")
                .server("http://localhost:8080", "Local development")
                .pageFromFile("Getting started", "classpath:/muonica/getting-started.md")
                .bearerAuth("bearerAuth", "JWT")
                .apiKeyAuth("apiKey", "X-API-Key")
                .build();
    }
}
