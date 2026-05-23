package cn.nwclimate.backend.controller;

import cn.nwclimate.backend.service.AuthService;
import cn.nwclimate.backend.service.PlatformService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
public class DashboardController {
    private final AuthService authService;
    private final PlatformService platformService;

    public DashboardController(AuthService authService, PlatformService platformService) {
        this.authService = authService;
        this.platformService = platformService;
    }

    @GetMapping("/api/dashboard")
    public Map<String, Object> dashboard(@RequestHeader(value = "Authorization", required = false) String auth) {
        authService.requireUser(auth);
        return platformService.dashboard();
    }
}
