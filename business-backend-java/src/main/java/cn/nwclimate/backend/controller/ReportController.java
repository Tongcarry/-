package cn.nwclimate.backend.controller;

import cn.nwclimate.backend.service.AuthService;
import cn.nwclimate.backend.service.PlatformService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
public class ReportController {
    private final AuthService authService;
    private final PlatformService platformService;

    public ReportController(AuthService authService, PlatformService platformService) {
        this.authService = authService;
        this.platformService = platformService;
    }

    @GetMapping("/api/reports")
    public Map<String, Object> reports(@RequestHeader(value = "Authorization", required = false) String auth) {
        authService.requireUser(auth);
        return platformService.reports();
    }

    @GetMapping("/api/reports/{id}")
    public Map<String, Object> report(
        @RequestHeader(value = "Authorization", required = false) String auth,
        @PathVariable String id
    ) {
        authService.requireUser(auth);
        return platformService.report(id);
    }
}
