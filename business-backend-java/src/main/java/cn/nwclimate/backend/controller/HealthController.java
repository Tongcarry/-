package cn.nwclimate.backend.controller;

import cn.nwclimate.backend.DataStore;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
public class HealthController {
    @GetMapping("/health")
    public Map<String, Object> health() {
        return DataStore.mapOf("status", "ok", "service", "springboot-monolith-backend", "port", 8030);
    }
}
