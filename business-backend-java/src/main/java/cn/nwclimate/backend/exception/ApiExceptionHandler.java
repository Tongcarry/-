package cn.nwclimate.backend.exception;

import cn.nwclimate.backend.ApiError;
import cn.nwclimate.backend.DataStore;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.util.Map;

@RestControllerAdvice
public class ApiExceptionHandler {
    @ExceptionHandler(ApiError.class)
    public ResponseEntity<Map<String, Object>> apiError(ApiError error) {
        return ResponseEntity.status(HttpStatus.valueOf(error.status))
            .body(DataStore.mapOf("message", error.getMessage()));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, Object>> serverError(Exception error) {
        error.printStackTrace();
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
            .body(DataStore.mapOf("message", "Internal Server Error: " + error.getMessage()));
    }
}
