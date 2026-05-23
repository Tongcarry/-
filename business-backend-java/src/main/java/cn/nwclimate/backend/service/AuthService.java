package cn.nwclimate.backend.service;

import cn.nwclimate.backend.ApiError;
import cn.nwclimate.backend.DataStore;
import cn.nwclimate.backend.User;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class AuthService {
    private final Map<String, User> users = Map.of(
        "admin", new User(1, "admin", "admin123", "系统管理员", List.of("admin")),
        "analyst", new User(2, "analyst", "analyst123", "预测分析员", List.of("analyst")),
        "viewer", new User(3, "viewer", "viewer123", "业务查看员", List.of("viewer"))
    );
    private final Map<String, User> sessions = new ConcurrentHashMap<>();

    public Map<String, Object> login(Map<String, Object> body) {
        String username = String.valueOf(body.getOrDefault("username", ""));
        String password = String.valueOf(body.getOrDefault("password", ""));
        User user = users.get(username);
        if (user == null || !user.password().equals(password)) {
            throw new ApiError(401, "用户名或密码错误");
        }
        String token = UUID.randomUUID().toString();
        sessions.put(token, user);
        return DataStore.mapOf("token", token, "user", userPayload(user), "expires_in", 86400);
    }

    public User requireUser(String authHeader) {
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            throw new ApiError(401, "未登录");
        }
        User user = sessions.get(authHeader.substring("Bearer ".length()).trim());
        if (user == null) {
            throw new ApiError(401, "登录已过期");
        }
        return user;
    }

    public Map<String, Object> userPayload(User user) {
        List<String> roles = user.roles();
        List<String> pages = new java.util.ArrayList<>();
        List<String> actions = new java.util.ArrayList<>();

        // 根据角色分配页面权限
        if (roles.contains("admin")) {
            pages.addAll(List.of("dashboard", "tasks", "tasks-history", "analysis", "analysis-insights", "reports", "assistant", "map"));
            actions.addAll(List.of("create_task", "delete_task", "export_report", "manage_users"));
        } else if (roles.contains("analyst")) {
            pages.addAll(List.of("dashboard", "tasks", "tasks-history", "analysis", "analysis-insights", "reports", "assistant", "map"));
            actions.addAll(List.of("create_task", "export_report"));
        } else if (roles.contains("viewer")) {
            pages.addAll(List.of("dashboard", "tasks-history", "analysis", "analysis-insights", "reports", "assistant", "map"));
        }

        return DataStore.mapOf(
            "id", user.id(),
            "username", user.username(),
            "display_name", user.displayName(),
            "roles", roles,
            "capabilities", DataStore.mapOf(
                "pages", pages,
                "actions", actions
            )
        );
    }
}
