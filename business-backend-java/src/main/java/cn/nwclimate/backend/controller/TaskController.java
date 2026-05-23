package cn.nwclimate.backend.controller;

import cn.nwclimate.backend.User;
import cn.nwclimate.backend.service.AuthService;
import cn.nwclimate.backend.service.PlatformService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
public class TaskController {
    private final AuthService authService;
    private final PlatformService platformService;

    public TaskController(AuthService authService, PlatformService platformService) {
        this.authService = authService;
        this.platformService = platformService;
    }

    @GetMapping("/api/task-builder")
    public Map<String, Object> taskBuilder(@RequestHeader(value = "Authorization", required = false) String auth) {
        authService.requireUser(auth);
        return platformService.taskBuilder();
    }

    @GetMapping("/api/tasks")
    public List<Map<String, Object>> tasks(@RequestHeader(value = "Authorization", required = false) String auth) {
        authService.requireUser(auth);
        return platformService.taskList();
    }

    @PostMapping("/api/tasks")
    public Map<String, Object> createTask(
        @RequestHeader(value = "Authorization", required = false) String auth,
        @RequestBody Map<String, Object> body
    ) {
        User user = authService.requireUser(auth);
        return platformService.createTask(body, user);
    }
}
