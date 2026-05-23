package cn.nwclimate.backend.service;

import cn.nwclimate.backend.DataStore;
import cn.nwclimate.backend.User;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;

@Service
public class PlatformService {
    private final DataStore dataStore;

    public PlatformService(DataStore dataStore) {
        this.dataStore = dataStore;
    }

    public Map<String, Object> systemStatus() {
        return dataStore.systemStatus();
    }

    public Map<String, Object> dashboard() {
        return dataStore.dashboard();
    }

    public Map<String, Object> monitoring() {
        return dataStore.monitoring();
    }

    public Map<String, Object> taskBuilder() {
        return dataStore.taskBuilder();
    }

    public Map<String, Object> createTask(Map<String, Object> body, User user) {
        return dataStore.createTask(body, user);
    }

    public List<Map<String, Object>> taskList() {
        return dataStore.taskList();
    }

    public Map<String, Object> analysis(String task) {
        return dataStore.analysis(task);
    }

    public Map<String, Object> reports() {
        return dataStore.reports();
    }

    public Map<String, Object> report(String id) {
        return dataStore.report(id);
    }

    public Map<String, Object> assistantMeta() {
        return dataStore.assistantMeta();
    }

    public Map<String, Object> assistantResources() {
        return dataStore.assistantResources();
    }

    public Map<String, Object> assistantDocuments() {
        return dataStore.assistantDocuments();
    }

    public Map<String, Object> assistantReindex() {
        return dataStore.assistantReindex();
    }

    public Map<String, Object> assistantChat(Map<String, Object> body) {
        return dataStore.assistantChat(body);
    }

    public Map<String, Object> mapConfig() {
        return dataStore.mapConfig();
    }

    public Map<String, Object> mapCities() {
        return dataStore.mapCities();
    }

    public Map<String, Object> cityDetail(String city) {
        return dataStore.cityDetail(city);
    }

    public Map<String, Object> mapRebuild() {
        return DataStore.mapOf("status", "ok");
    }

    public Map<String, Object> adminUsers() {
        return dataStore.adminUsers();
    }
}
