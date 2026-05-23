package cn.nwclimate.backend.config;

import cn.nwclimate.backend.DataStore;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.nio.file.Path;

@Configuration
public class BackendConfig {
    @Bean
    DataStore dataStore() {
        return new DataStore(stateFile());
    }

    @Bean
    WebMvcConfigurer corsConfigurer() {
        return new WebMvcConfigurer() {
            @Override
            public void addCorsMappings(CorsRegistry registry) {
                registry.addMapping("/**")
                    .allowedOrigins("*")
                    .allowedMethods("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")
                    .allowedHeaders("*");
            }
        };
    }

    public static Path projectRoot() {
        Path current = Path.of(System.getProperty("user.dir")).toAbsolutePath().normalize();
        if (current.getFileName() != null && "business-backend-java".equals(current.getFileName().toString())) {
            return current.getParent();
        }
        return current;
    }

    public static Path frontendDist() {
        return projectRoot().resolve("frontend-app").resolve("dist").normalize();
    }

    private static Path stateFile() {
        return projectRoot().resolve("business-backend-java").resolve("data").resolve("state.json");
    }
}
