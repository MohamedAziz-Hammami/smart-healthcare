package com.smarthealthcare1.backend.service;

import com.smarthealthcare1.backend.model.DiplomaFile;
import com.smarthealthcare1.backend.model.User;
import com.smarthealthcare1.backend.repository.DiplomaFileRepository;
import com.smarthealthcare1.backend.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestTemplate;

import java.time.LocalDateTime;
import java.util.*;

@Service
public class DiplomaVerificationService {

    @Value("${ai.flask.url:http://localhost:5000}")
    private String aiFlaskUrl;

    @Autowired
    private DiplomaFileRepository diplomaFileRepository;

    @Autowired
    private UserRepository userRepository;

    private final RestTemplate restTemplate = new RestTemplate();

    @SuppressWarnings("unchecked")
    public Map<String, Object> analyzeDoctorDiploma(User doctor) {
        String docUrl = doctor.getDocumentProfessionnel() != null ? doctor.getDocumentProfessionnel().trim() : "";
        String docId = extractLocalDiplomaId(docUrl);

        try {
            if (docId != null) {
                Optional<DiplomaFile> fileOpt = diplomaFileRepository.findById(docId);
                if (fileOpt.isPresent()) {
                    DiplomaFile df = fileOpt.get();
                    HttpHeaders headers = new HttpHeaders();
                    headers.setContentType(MediaType.MULTIPART_FORM_DATA);

                    MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
                    ByteArrayResource resource = new ByteArrayResource(df.getData()) {
                        @Override
                        public String getFilename() {
                            return df.getFileName() != null ? df.getFileName() : "diplome.pdf";
                        }
                    };
                    HttpHeaders partHeaders = new HttpHeaders();
                    partHeaders.setContentType(MediaType.parseMediaType(
                            df.getContentType() != null ? df.getContentType() : "application/octet-stream"));
                    body.add("file", new HttpEntity<>(resource, partHeaders));
                    body.add("doctorNom", doctor.getNom() != null ? doctor.getNom() : "");
                    body.add("specialite", doctor.getSpecialite() != null ? doctor.getSpecialite() : "");
                    body.add("documentUrl", docUrl);

                    ResponseEntity<Map> res = restTemplate.postForEntity(
                            AIService.normalizeBaseUrl(aiFlaskUrl) + "/verify-diploma",
                            new HttpEntity<>(body, headers),
                            Map.class
                    );
                    if (res.getBody() != null) {
                        return res.getBody();
                    }
                }
            }

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("documentUrl", docUrl);
            payload.put("doctorNom", doctor.getNom() != null ? doctor.getNom() : "");
            payload.put("specialite", doctor.getSpecialite() != null ? doctor.getSpecialite() : "");

            ResponseEntity<Map> res = restTemplate.postForEntity(
                    AIService.normalizeBaseUrl(aiFlaskUrl) + "/verify-diploma",
                    new HttpEntity<>(payload, headers),
                    Map.class
            );
            if (res.getBody() != null) {
                return res.getBody();
            }
        } catch (Exception ex) {
            return buildFallbackReport(docUrl, ex.getMessage());
        }

        return buildFallbackReport(docUrl, "Réponse vide du service IA.");
    }

    public User analyzeAndAttach(User doctor) {
        Map<String, Object> report = analyzeDoctorDiploma(doctor);
        String verdict = String.valueOf(report.getOrDefault("verdict", "A_VERIFIER"));
        int score = 50;
        Object rawScore = report.get("confidenceScore");
        if (rawScore instanceof Number num) {
            score = num.intValue();
        }
        doctor.setDiplomaAiAnalysis(report);
        doctor.setDiplomaAiStatus(verdict);
        doctor.setDiplomaAiScore(score);
        return userRepository.save(doctor);
    }

    private String extractLocalDiplomaId(String url) {
        if (url == null || url.isBlank()) return null;
        int idx = url.indexOf("/api/auth/diplomas/");
        if (idx < 0) return null;
        String tail = url.substring(idx + "/api/auth/diplomas/".length());
        int q = tail.indexOf('?');
        if (q >= 0) tail = tail.substring(0, q);
        return tail.trim().isEmpty() ? null : tail.trim();
    }

    private Map<String, Object> buildFallbackReport(String docUrl, String err) {
        boolean missing = docUrl == null || docUrl.isBlank() || docUrl.toLowerCase().contains("example.com");
        Map<String, Object> report = new LinkedHashMap<>();
        report.put("verdict", missing ? "SUSPECT" : "A_VERIFIER");
        report.put("confidenceScore", missing ? 15 : 52);
        report.put("authenticityProbability", missing ? 0.15 : 0.52);
        report.put("documentType", docUrl != null && docUrl.toLowerCase().endsWith(".pdf") ? "PDF" : "UNKNOWN");
        report.put("detectedInstitution", null);
        report.put("nameMatched", null);
        report.put("specialtyMatched", null);
        report.put("extractedExcerpt", "");
        report.put("checks", List.of(Map.of(
                "label", "Connexion module IA DocGuard",
                "status", missing ? "FAIL" : "WARN",
                "detail", missing ? "Lien document manquant ou invalide." : ("Analyse hors-ligne partielle (" + err + ")")
        )));
        report.put("flags", missing
                ? List.of("Document justificatif absent ou lien d'exemple non valide.")
                : List.of("Service IA temporairement indisponible — vérification manuelle recommandée."));
        report.put("summary", missing
                ? "Justificatif invalide ou manquant."
                : "Revue manuelle requise (module IA indisponible).");
        report.put("modelVersion", "SmartHealth-Fallback-v1");
        report.put("analyzedAt", LocalDateTime.now().toString());
        return report;
    }
}
