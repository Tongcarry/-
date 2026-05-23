package cn.nwclimate.backend.controller;

import cn.nwclimate.backend.service.AuthService;
import cn.nwclimate.backend.service.PlatformService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
public class MapController {
    private final AuthService authService;
    private final PlatformService platformService;

    public MapController(AuthService authService, PlatformService platformService) {
        this.authService = authService;
        this.platformService = platformService;
    }

    @GetMapping("/api/map/config")
    public Map<String, Object> config(@RequestHeader(value = "Authorization", required = false) String auth) {
        authService.requireUser(auth);
        return platformService.mapConfig();
    }

    @GetMapping("/api/map/cities")
    public Map<String, Object> cities(@RequestHeader(value = "Authorization", required = false) String auth) {
        authService.requireUser(auth);
        return platformService.mapCities();
    }

    @GetMapping("/api/map/cities/{city}")
    public Map<String, Object> city(
        @RequestHeader(value = "Authorization", required = false) String auth,
        @PathVariable String city
    ) {
        authService.requireUser(auth);
        return platformService.cityDetail(city);
    }

    @PostMapping("/api/map/rebuild")
    public Map<String, Object> rebuild(@RequestHeader(value = "Authorization", required = false) String auth) {
        authService.requireUser(auth);
        return platformService.mapRebuild();
    }
}
