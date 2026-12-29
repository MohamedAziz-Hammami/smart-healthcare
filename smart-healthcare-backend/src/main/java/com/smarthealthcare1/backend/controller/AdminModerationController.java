package com.smarthealthcare1.backend.controller;

import com.smarthealthcare1.backend.model.ConversationReport;
import com.smarthealthcare1.backend.model.Notification;
import com.smarthealthcare1.backend.model.User;
import com.smarthealthcare1.backend.repository.ConversationReportRepository;
import com.smarthealthcare1.backend.repository.NotificationRepository;
import com.smarthealthcare1.backend.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
@CrossOrigin(originPatterns = "*")
public class AdminModerationController {

    @Autowired
    private ConversationReportRepository reportRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private NotificationRepository notificationRepository;

    @Autowired
    private SimpMessagingTemplate messagingTemplate;

    @GetMapping("/reports")
    public List<ConversationReport> getAllReports() {
        List<ConversationReport> reports = reportRepository.findAllByOrderByCreatedAtDesc();
        for (ConversationReport r : reports) {
            if (r.getReportedUserId() != null) {
                userRepository.findById(r.getReportedUserId()).ifPresent(u -> r.setReportedUserStatut(u.getStatut()));
            }
        }
        return reports;
    }

    @GetMapping("/reports/pending-count")
    public Map<String, Long> getPendingReportsCount() {
        return Map.of("count", reportRepository.countByStatus("EN_ATTENTE"));
    }

    @PostMapping("/reports/{reportId}/ban")
    public ResponseEntity<?> banReportedAccount(
            @PathVariable String reportId,
            @RequestBody(required = false) Map<String, String> body
    ) {
        ConversationReport report = reportRepository.findById(reportId).orElse(null);
        if (report == null) {
            return ResponseEntity.status(404).body(Map.of("message", "Signalement introuvable."));
        }

        User offendingUser = userRepository.findById(report.getReportedUserId()).orElse(null);
        if (offendingUser == null) {
            return ResponseEntity.status(404).body(Map.of("message", "Compte utilisateur introuvable."));
        }
        if ("ADMIN".equalsIgnoreCase(offendingUser.getRole())) {
            return ResponseEntity.badRequest().body(Map.of("message", "Impossible de bannir un administrateur."));
        }

        String adminNote = body != null && body.get("adminNote") != null && !body.get("adminNote").isBlank()
                ? body.get("adminNote").trim()
                : report.getReason();

        offendingUser.setStatut("BANNI");
        offendingUser.setBanReason(adminNote);
        offendingUser.setBannedAt(LocalDateTime.now());
        userRepository.save(offendingUser);

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String adminEmail = auth != null ? auth.getName() : "ADMIN";

        report.setStatus("BANNI");
        report.setAdminNote(adminNote);
        report.setResolvedAt(LocalDateTime.now().toString());
        report.setResolvedBy(adminEmail);
        report.setReportedUserStatut("BANNI");
        ConversationReport savedReport = reportRepository.save(report);

        // Notify the reporter that action was taken
        if (report.getReporterId() != null) {
            Notification reporterNotif = new Notification();
            reporterNotif.setUserId(report.getReporterId());
            reporterNotif.setTitre("Signalement traité par la modération");
            reporterNotif.setMessage("Suite à votre signalement concernant " + offendingUser.getNom()
                    + ", l'administration a banni le compte concerné.");
            reporterNotif.setType("SYSTEM");
            notificationRepository.save(reporterNotif);
        }

        // Real-time kick over WebSocket if user is online
        messagingTemplate.convertAndSend("/topic/user." + offendingUser.getId() + ".inbox", Map.of(
                "event", "ACCOUNT_BANNED",
                "reason", adminNote
        ));

        return ResponseEntity.ok(savedReport);
    }

    @PostMapping("/reports/{reportId}/dismiss")
    public ResponseEntity<?> dismissReport(
            @PathVariable String reportId,
            @RequestBody(required = false) Map<String, String> body
    ) {
        ConversationReport report = reportRepository.findById(reportId).orElse(null);
        if (report == null) {
            return ResponseEntity.status(404).body(Map.of("message", "Signalement introuvable."));
        }

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        report.setStatus("REJETE");
        report.setAdminNote(body != null ? body.get("adminNote") : "Classé sans suite");
        report.setResolvedAt(LocalDateTime.now().toString());
        report.setResolvedBy(auth != null ? auth.getName() : "ADMIN");

        return ResponseEntity.ok(reportRepository.save(report));
    }

    @PutMapping("/users/{userId}/unban")
    public ResponseEntity<?> unbanUser(@PathVariable String userId) {
        User user = userRepository.findById(userId).orElse(null);
        if (user == null) {
            return ResponseEntity.status(404).body(Map.of("message", "Utilisateur introuvable."));
        }
        user.setStatut("ACTIF");
        user.setBanReason(null);
        user.setBannedAt(null);
        userRepository.save(user);

        List<ConversationReport> allReports = reportRepository.findAllByOrderByCreatedAtDesc();
        for (ConversationReport r : allReports) {
            if (userId.equals(r.getReportedUserId())) {
                r.setReportedUserStatut("ACTIF");
                reportRepository.save(r);
            }
        }
        return ResponseEntity.ok(Map.of("message", "Compte réactivé avec succès.", "statut", "ACTIF"));
    }
}
