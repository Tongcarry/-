package cn.nwclimate.backend.controller;

import cn.nwclimate.backend.service.AuthService;
import cn.nwclimate.backend.service.PlatformService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
public class AssistantController {
    private final AuthService authService;
    private final PlatformService platformService;

    public AssistantController(AuthService authService, PlatformService platformService) {
        this.authService = authService;
        this.platformService = platformService;
    }

    @GetMapping("/api/assistant/meta")
    public Map<String, Object> meta(@RequestHeader(value = "Authorization", required = false) String auth) {
        authService.requireUser(auth);
        return platformService.assistantMeta();
    }

    @GetMapping("/api/assistant/resources")
    public Map<String, Object> resources(@RequestHeader(value = "Authorization", required = false) String auth) {
        authService.requireUser(auth);
        return platformService.assistantResources();
    }

    @GetMapping("/api/assistant/documents")
    public Map<String, Object> documents(@RequestHeader(value = "Authorization", required = false) String auth) {
        authService.requireUser(auth);
        return platformService.assistantDocuments();
    }

    @PostMapping("/api/assistant/reindex")
    public Map<String, Object> reindex(@RequestHeader(value = "Authorization", required = false) String auth) {
        authService.requireUser(auth);
        return platformService.assistantReindex();
    }

    @PostMapping("/api/assistant/chat")
    public Map<String, Object> chat(
        @RequestHeader(value = "Authorization", required = false) String auth,
        @RequestBody Map<String, Object> body
    ) {
        authService.requireUser(auth);
        return platformService.assistantChat(body);
    }
}
