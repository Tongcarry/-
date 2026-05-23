package cn.nwclimate.backend.controller;

import cn.nwclimate.backend.service.AuthService;
import cn.nwclimate.backend.service.PlatformService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
public class AnalysisController {
    private final AuthService authService;
    private final PlatformService platformService;

    public AnalysisController(AuthService authService, PlatformService platformService) {
        this.authService = authService;
        this.platformService = platformService;
    }

    @GetMapping("/api/analysis")
    public Map<String, Object> analysis(
        @RequestHeader(value = "Authorization", required = false) String auth,
        @RequestParam(value = "task", required = false) String task
    ) {
        authService.requireUser(auth);
        return platformService.analysis(task);
    }

    @GetMapping("/api/analysis-insights")
    public Map<String, Object> analysisInsights(
        @RequestHeader(value = "Authorization", required = false) String auth,
        @RequestParam(value = "task", required = false) String task
    ) {
        authService.requireUser(auth);
        return platformService.analysis(task);
    }
}
