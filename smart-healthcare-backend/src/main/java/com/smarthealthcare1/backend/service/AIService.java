package com.smarthealthcare1.backend.service;

import com.smarthealthcare1.backend.dto.AIRequest;
import com.smarthealthcare1.backend.dto.AIResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

@Service
public class AIService {

    @Value("${ai.flask.url}")
    private String flaskUrl;

    private final RestTemplate restTemplate = new RestTemplate();

    public AIResponse predict(AIRequest request) {
        String endpoint = normalizeBaseUrl(flaskUrl) + "/predict";
        return restTemplate.postForObject(endpoint, request, AIResponse.class);
    }

    public static String normalizeBaseUrl(String raw) {
        String clean = raw == null ? "http://127.0.0.1:5000" : raw.trim().replaceAll("/+$", "");
        if (!clean.startsWith("http://") && !clean.startsWith("https://")) {
            clean = "http://" + clean;
        }
        return clean;
    }
}