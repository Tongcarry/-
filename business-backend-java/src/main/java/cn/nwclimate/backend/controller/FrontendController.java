package cn.nwclimate.backend.controller;

import cn.nwclimate.backend.ApiError;
import cn.nwclimate.backend.config.BackendConfig;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;

import java.io.IOException;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

@Controller
public class FrontendController {
    private final Path frontendRoot = BackendConfig.frontendDist();

    @RequestMapping(value = "/**", method = RequestMethod.GET)
    public ResponseEntity<ByteArrayResource> frontend(HttpServletRequest request) throws IOException {
        String uri = URLDecoder.decode(request.getRequestURI(), StandardCharsets.UTF_8);
        if (uri.startsWith("/api/") || "/health".equals(uri) || uri.startsWith("/actuator")) {
            throw new ApiError(404, "接口不存在");
        }

        Path target = "/".equals(uri)
            ? frontendRoot.resolve("index.html")
            : frontendRoot.resolve(uri.substring(1)).normalize();
        if (!target.startsWith(frontendRoot)) {
            throw new ApiError(403, "禁止访问");
        }
        if (!Files.exists(target) || Files.isDirectory(target)) {
            target = frontendRoot.resolve("index.html").normalize();
        }
        if (!Files.exists(target)) {
            throw new ApiError(404, "前端构建文件不存在，请先执行 npm run build");
        }

        byte[] bytes = Files.readAllBytes(target);
        return ResponseEntity.ok()
            .header(HttpHeaders.CACHE_CONTROL, cacheControl(target))
            .contentType(mediaType(target))
            .body(new ByteArrayResource(bytes));
    }

    private String cacheControl(Path path) {
        return path.getFileName().toString().equals("index.html")
            ? "no-cache"
            : "public, max-age=31536000, immutable";
    }

    private MediaType mediaType(Path path) {
        String name = path.getFileName().toString().toLowerCase();
        if (name.endsWith(".html")) {
            return MediaType.TEXT_HTML;
        }
        if (name.endsWith(".js")) {
            return MediaType.valueOf("text/javascript");
        }
        if (name.endsWith(".css")) {
            return MediaType.valueOf("text/css");
        }
        if (name.endsWith(".svg")) {
            return MediaType.valueOf("image/svg+xml");
        }
        if (name.endsWith(".png")) {
            return MediaType.IMAGE_PNG;
        }
        if (name.endsWith(".jpg") || name.endsWith(".jpeg")) {
            return MediaType.IMAGE_JPEG;
        }
        return MediaType.APPLICATION_OCTET_STREAM;
    }
}
