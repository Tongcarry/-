package cn.nwclimate.backend;

import java.util.List;

public record User(
    int id,
    String username,
    String password,
    String displayName,
    List<String> roles
) {
}
