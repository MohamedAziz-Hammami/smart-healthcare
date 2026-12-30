package com.smarthealthcare1.backend.controller;

import com.smarthealthcare1.backend.model.ChatAttachment;
import com.smarthealthcare1.backend.model.ChatConversation;
import com.smarthealthcare1.backend.model.ChatMessage;
import com.smarthealthcare1.backend.model.ConversationReport;
import com.smarthealthcare1.backend.model.Notification;
import com.smarthealthcare1.backend.model.User;
import com.smarthealthcare1.backend.repository.ChatAttachmentRepository;
import com.smarthealthcare1.backend.repository.ChatConversationRepository;
import com.smarthealthcare1.backend.repository.ChatMessageRepository;
import com.smarthealthcare1.backend.repository.ConversationReportRepository;
import com.smarthealthcare1.backend.repository.NotificationRepository;
import com.smarthealthcare1.backend.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.LocalDateTime;
import java.util.*;

@RestController
@RequestMapping("/api/chat")
@CrossOrigin(originPatterns = "*")
public class ChatController {

    private static final long MAX_ATTACHMENT_BYTES = 10L * 1024L * 1024L;
    private static final Set<String> ALLOWED_MIME_TYPES = Set.of(
            "image/jpeg",
            "image/jpg",
            "image/png",
            "image/webp",
            "image/gif",
            "application/pdf"
    );

    private static final Path UPLOAD_DIR = Paths.get("uploads", "chat").toAbsolutePath().normalize();

    @Autowired
    private ChatConversationRepository conversationRepository;

    @Autowired
    private ChatMessageRepository messageRepository;

    @Autowired
    private ChatAttachmentRepository attachmentRepository;

    @Autowired
    private ConversationReportRepository reportRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private NotificationRepository notificationRepository;

    @Autowired
    private SimpMessagingTemplate messagingTemplate;

    private User getAuthenticatedUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth.getName() == null) {
            return null;
        }
        return userRepository.findByEmail(auth.getName()).orElse(null);
    }

    private boolean isParticipantOrAdmin(ChatConversation conv, User caller) {
        if (conv == null || caller == null) return false;
        if ("ADMIN".equalsIgnoreCase(caller.getRole())) return true;
        return caller.getId().equals(conv.getPatientId()) || caller.getId().equals(conv.getMedecinId());
    }

    @GetMapping("/doctors")
    public ResponseEntity<?> getAvailableDoctors() {
        User caller = getAuthenticatedUser();
        if (caller == null) return ResponseEntity.status(401).body(Map.of("message", "Authentification requise."));

        List<User> doctors = userRepository.findByRole("MEDECIN");
        List<Map<String, Object>> result = new ArrayList<>();
        for (User doc : doctors) {
            if (!"ACTIF".equalsIgnoreCase(doc.getStatut())) continue;
            if ("MEDECIN".equalsIgnoreCase(caller.getRole()) && doc.getId().equals(caller.getId())) continue;
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", doc.getId());
            item.put("nom", doc.getNom());
            item.put("specialite", doc.getSpecialite() != null ? doc.getSpecialite() : "Médecine Générale");
            item.put("adresseCabinet", doc.getAdresseCabinet());
            item.put("telephone", doc.getTelephone());
            item.put("anneesExperience", doc.getAnneesExperience());
            item.put("ratingMoyen", doc.getRatingMoyen());
            item.put("nombreAvis", doc.getNombreAvis());
            result.add(item);
        }
        result.sort(Comparator.comparing(m -> String.valueOf(m.getOrDefault("nom", ""))));
        return ResponseEntity.ok(result);
    }

    @GetMapping("/patients")
    public ResponseEntity<?> getAvailablePatientsForDoctor() {
        User caller = getAuthenticatedUser();
        if (caller == null) return ResponseEntity.status(401).body(Map.of("message", "Authentification requise."));
        if (!"MEDECIN".equalsIgnoreCase(caller.getRole()) && !"ADMIN".equalsIgnoreCase(caller.getRole())) {
            return ResponseEntity.status(403).body(Map.of("message", "Accès réservé aux médecins."));
        }

        List<User> patients = userRepository.findByRole("PATIENT");
        List<Map<String, Object>> result = new ArrayList<>();
        for (User p : patients) {
            if ("BANNI".equalsIgnoreCase(p.getStatut()) || "INACTIF".equalsIgnoreCase(p.getStatut())) continue;
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", p.getId());
            item.put("nom", p.getNom());
            item.put("sexe", p.getSexe());
            item.put("telephone", p.getTelephone());
            result.add(item);
        }
        result.sort(Comparator.comparing(m -> String.valueOf(m.getOrDefault("nom", ""))));
        return ResponseEntity.ok(result);
    }

    @GetMapping("/conversations")
    public ResponseEntity<?> listConversations() {
        User caller = getAuthenticatedUser();
        if (caller == null) return ResponseEntity.status(401).body(Map.of("message", "Authentification requise."));

        List<ChatConversation> list;
        if ("MEDECIN".equalsIgnoreCase(caller.getRole())) {
            Map<String, ChatConversation> merged = new LinkedHashMap<>();
            for (ChatConversation c : conversationRepository.findByMedecinIdOrderByLastMessageAtDesc(caller.getId())) {
                merged.put(c.getId(), c);
            }
            for (ChatConversation c : conversationRepository.findByPatientIdOrderByLastMessageAtDesc(caller.getId())) {
                merged.putIfAbsent(c.getId(), c);
            }
            list = new ArrayList<>(merged.values());
            list.sort((a, b) -> String.valueOf(b.getLastMessageAt() != null ? b.getLastMessageAt() : "")
                    .compareTo(String.valueOf(a.getLastMessageAt() != null ? a.getLastMessageAt() : "")));
        } else if ("PATIENT".equalsIgnoreCase(caller.getRole())) {
            list = conversationRepository.findByPatientIdOrderByLastMessageAtDesc(caller.getId());
        } else {
            list = conversationRepository.findAll();
        }

        // Refresh partner names/specialties & infer PEER_MEDECIN when both participants are doctors
        for (ChatConversation c : list) {
            User pUser = userRepository.findById(c.getPatientId()).orElse(null);
            User mUser = userRepository.findById(c.getMedecinId()).orElse(null);
            if (pUser != null) {
                c.setPatientNom(pUser.getNom());
                if ("MEDECIN".equalsIgnoreCase(pUser.getRole())) {
                    c.setPatientSpecialite(pUser.getSpecialite() != null ? pUser.getSpecialite() : "Médecine Générale");
                }
            }
            if (mUser != null) {
                c.setMedecinNom(mUser.getNom());
                if (mUser.getSpecialite() != null) c.setMedecinSpecialite(mUser.getSpecialite());
            }
            if (pUser != null && mUser != null
                    && "MEDECIN".equalsIgnoreCase(pUser.getRole())
                    && "MEDECIN".equalsIgnoreCase(mUser.getRole())) {
                c.setConversationType("PEER_MEDECIN");
            } else if (c.getConversationType() == null) {
                c.setConversationType("PATIENT_MEDECIN");
            }
        }
        return ResponseEntity.ok(list);
    }

    @PostMapping("/conversations/open")
    public ResponseEntity<?> openOrCreateConversation(@RequestBody Map<String, String> body) {
        User caller = getAuthenticatedUser();
        if (caller == null) return ResponseEntity.status(401).body(Map.of("message", "Authentification requise."));

        String rawPartnerId = body.get("partnerId");
        String patientId = body.get("patientId");
        String medecinId = body.get("medecinId");

        // Resolve peer when a doctor opens either a patient chat or a peer doctor chat
        String firstId;
        String secondId;
        if (rawPartnerId != null && !rawPartnerId.isBlank()) {
            firstId = caller.getId();
            secondId = rawPartnerId.trim();
        } else if ("PATIENT".equalsIgnoreCase(caller.getRole())) {
            firstId = caller.getId();
            secondId = medecinId;
        } else if ("MEDECIN".equalsIgnoreCase(caller.getRole())) {
            String other = (patientId != null && !patientId.equals(caller.getId())) ? patientId : medecinId;
            firstId = caller.getId();
            secondId = other;
        } else {
            firstId = patientId;
            secondId = medecinId;
        }

        if (firstId == null || firstId.isBlank() || secondId == null || secondId.isBlank() || firstId.equals(secondId)) {
            return ResponseEntity.badRequest().body(Map.of("message", "Deux participants distincts sont requis."));
        }

        Optional<User> u1Opt = userRepository.findById(firstId);
        Optional<User> u2Opt = userRepository.findById(secondId);
        if (u1Opt.isEmpty() || u2Opt.isEmpty()) {
            return ResponseEntity.status(404).body(Map.of("message", "Participant introuvable."));
        }

        User u1 = u1Opt.get();
        User u2 = u2Opt.get();
        if ("BANNI".equalsIgnoreCase(u1.getStatut()) || "BANNI".equalsIgnoreCase(u2.getStatut())) {
            return ResponseEntity.status(403).body(Map.of("message", "Impossible d'ouvrir une discussion avec un compte banni."));
        }

        boolean u1Doc = "MEDECIN".equalsIgnoreCase(u1.getRole());
        boolean u2Doc = "MEDECIN".equalsIgnoreCase(u2.getRole());
        boolean u1Pat = "PATIENT".equalsIgnoreCase(u1.getRole());
        boolean u2Pat = "PATIENT".equalsIgnoreCase(u2.getRole());

        boolean isPeerDoctors = u1Doc && u2Doc;
        boolean isPatientDoctor = (u1Pat && u2Doc) || (u1Doc && u2Pat);
        if (!isPeerDoctors && !isPatientDoctor) {
            return ResponseEntity.badRequest().body(Map.of("message", "Conversations autorisées entre Patient-Médecin ou entre Confrères Médecins."));
        }

        User slot1;
        User slot2;
        if (isPatientDoctor) {
            slot1 = u1Pat ? u1 : u2;
            slot2 = u1Doc ? u1 : u2;
        } else {
            // Canonical ordering for peer doctors so either side finds the exact same thread
            if (u1.getId().compareTo(u2.getId()) <= 0) {
                slot1 = u1;
                slot2 = u2;
            } else {
                slot1 = u2;
                slot2 = u1;
            }
        }

        Optional<ChatConversation> existing = conversationRepository.findByPatientIdAndMedecinId(slot1.getId(), slot2.getId());
        if (existing.isEmpty() && isPeerDoctors) {
            existing = conversationRepository.findByPatientIdAndMedecinId(slot2.getId(), slot1.getId());
        }
        if (existing.isPresent()) {
            ChatConversation found = existing.get();
            found.setConversationType(isPeerDoctors ? "PEER_MEDECIN" : "PATIENT_MEDECIN");
            if (isPeerDoctors) {
                found.setPatientSpecialite(slot1.getSpecialite() != null ? slot1.getSpecialite() : "Médecine Générale");
            }
            return ResponseEntity.ok(found);
        }

        String now = LocalDateTime.now().toString();
        ChatConversation conv = new ChatConversation();
        conv.setPatientId(slot1.getId());
        conv.setPatientNom(slot1.getNom());
        if (isPeerDoctors) {
            conv.setPatientSpecialite(slot1.getSpecialite() != null ? slot1.getSpecialite() : "Médecine Générale");
        }
        conv.setMedecinId(slot2.getId());
        conv.setMedecinNom(slot2.getNom());
        conv.setMedecinSpecialite(slot2.getSpecialite() != null ? slot2.getSpecialite() : "Médecine Générale");
        conv.setConversationType(isPeerDoctors ? "PEER_MEDECIN" : "PATIENT_MEDECIN");
        conv.setCreatedAt(now);
        conv.setLastMessageAt(now);
        conv.setLastMessagePreview(isPeerDoctors ? "Échange confraternel sécurisé" : "Nouvelle conversation sécurisée");
        conv.setUnreadForPatient(0);
        conv.setUnreadForMedecin(0);

        return ResponseEntity.ok(conversationRepository.save(conv));
    }

    @GetMapping("/conversations/{conversationId}/messages")
    public ResponseEntity<?> getConversationMessages(@PathVariable String conversationId) {
        User caller = getAuthenticatedUser();
        if (caller == null) return ResponseEntity.status(401).body(Map.of("message", "Authentification requise."));

        ChatConversation conv = conversationRepository.findById(conversationId).orElse(null);
        if (!isParticipantOrAdmin(conv, caller)) {
            return ResponseEntity.status(403).body(Map.of("message", "Accès refusé à cette conversation."));
        }

        List<ChatMessage> messages = messageRepository.findByConversationIdOrderByCreatedAtAsc(conversationId);
        boolean readChanged = false;
        for (ChatMessage msg : messages) {
            if (!msg.isRead() && caller.getId().equals(msg.getRecipientId())) {
                msg.setRead(true);
                readChanged = true;
            }
        }
        if (readChanged) {
            messageRepository.saveAll(messages);
        }

        if (caller.getId().equals(conv.getPatientId()) && conv.getUnreadForPatient() > 0) {
            conv.setUnreadForPatient(0);
            conversationRepository.save(conv);
            messagingTemplate.convertAndSend("/topic/chat." + conversationId, Map.of(
                    "event", "MESSAGES_READ",
                    "conversationId", conversationId,
                    "readerId", caller.getId()
            ));
        } else if (caller.getId().equals(conv.getMedecinId()) && conv.getUnreadForMedecin() > 0) {
            conv.setUnreadForMedecin(0);
            conversationRepository.save(conv);
            messagingTemplate.convertAndSend("/topic/chat." + conversationId, Map.of(
                    "event", "MESSAGES_READ",
                    "conversationId", conversationId,
                    "readerId", caller.getId()
            ));
        }

        return ResponseEntity.ok(messages);
    }

    @PostMapping("/conversations/{conversationId}/attachments")
    public ResponseEntity<?> uploadAttachment(
            @PathVariable String conversationId,
            @RequestParam("file") MultipartFile file
    ) {
        User caller = getAuthenticatedUser();
        if (caller == null) return ResponseEntity.status(401).body(Map.of("message", "Authentification requise."));

        ChatConversation conv = conversationRepository.findById(conversationId).orElse(null);
        if (!isParticipantOrAdmin(conv, caller)) {
            return ResponseEntity.status(403).body(Map.of("message", "Accès refusé."));
        }
        if (file == null || file.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Aucun fichier sélectionné."));
        }
        if (file.getSize() > MAX_ATTACHMENT_BYTES) {
            return ResponseEntity.badRequest().body(Map.of("message", "Le fichier dépasse la limite autorisée de 10 Mo."));
        }

        String rawMime = file.getContentType() != null ? file.getContentType().toLowerCase() : "";
        String originalName = file.getOriginalFilename() != null ? file.getOriginalFilename() : "document";
        String lowerName = originalName.toLowerCase();

        // Fallback MIME check by extension only among strict allowlisted formats
        if (!ALLOWED_MIME_TYPES.contains(rawMime)) {
            if (lowerName.endsWith(".pdf")) rawMime = "application/pdf";
            else if (lowerName.endsWith(".png")) rawMime = "image/png";
            else if (lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg")) rawMime = "image/jpeg";
            else if (lowerName.endsWith(".webp")) rawMime = "image/webp";
            else if (lowerName.endsWith(".gif")) rawMime = "image/gif";
            else {
                return ResponseEntity.badRequest().body(Map.of("message", "Format non supporté. Seules les images (PNG, JPG, WEBP) et fichiers PDF sont autorisés."));
            }
        }

        String kind = "application/pdf".equals(rawMime) ? "PDF" : "IMAGE";
        String safeName = originalName.replaceAll("[^a-zA-Z0-9._-]", "_");
        if (safeName.isBlank()) safeName = "fichier." + ("PDF".equals(kind) ? "pdf" : "png");
        String storedFilename = UUID.randomUUID() + "_" + safeName;

        try {
            Files.createDirectories(UPLOAD_DIR);
            Path destination = UPLOAD_DIR.resolve(storedFilename).normalize();
            if (!destination.startsWith(UPLOAD_DIR)) {
                return ResponseEntity.badRequest().body(Map.of("message", "Nom de fichier invalide."));
            }
            file.transferTo(destination.toFile());

            ChatAttachment att = new ChatAttachment();
            att.setConversationId(conversationId);
            att.setUploaderId(caller.getId());
            att.setOriginalFilename(originalName);
            att.setStoredFilename(storedFilename);
            att.setMimeType(rawMime);
            att.setKind(kind);
            att.setSizeBytes(file.getSize());
            att.setCreatedAt(LocalDateTime.now().toString());
            ChatAttachment saved = attachmentRepository.save(att);

            return ResponseEntity.ok(Map.of(
                    "id", saved.getId(),
                    "name", saved.getOriginalFilename(),
                    "type", saved.getKind(),
                    "mimeType", saved.getMimeType(),
                    "size", saved.getSizeBytes()
            ));
        } catch (IOException e) {
            return ResponseEntity.status(500).body(Map.of("message", "Erreur lors de l'enregistrement du fichier."));
        }
    }

    @GetMapping("/attachments/{attachmentId}")
    public ResponseEntity<?> downloadAttachment(@PathVariable String attachmentId) {
        User caller = getAuthenticatedUser();
        if (caller == null) return ResponseEntity.status(401).body(Map.of("message", "Authentification requise."));

        Optional<ChatAttachment> attOpt = attachmentRepository.findById(attachmentId);
        if (attOpt.isEmpty()) return ResponseEntity.notFound().build();

        ChatAttachment att = attOpt.get();
        ChatConversation conv = conversationRepository.findById(att.getConversationId()).orElse(null);
        if (!isParticipantOrAdmin(conv, caller)) {
            return ResponseEntity.status(403).body(Map.of("message", "Accès refusé à cette pièce jointe."));
        }

        try {
            Path filePath = UPLOAD_DIR.resolve(att.getStoredFilename()).normalize();
            if (!filePath.startsWith(UPLOAD_DIR) || !Files.exists(filePath)) {
                return ResponseEntity.notFound().build();
            }
            byte[] bytes = Files.readAllBytes(filePath);
            MediaType mediaType = MediaType.parseMediaType(att.getMimeType() != null ? att.getMimeType() : MediaType.APPLICATION_OCTET_STREAM_VALUE);
            return ResponseEntity.ok()
                    .contentType(mediaType)
                    .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + att.getOriginalFilename().replace("\"", "") + "\"")
                    .body(new ByteArrayResource(bytes));
        } catch (IOException e) {
            return ResponseEntity.status(500).build();
        }
    }

    @PostMapping("/conversations/{conversationId}/messages")
    public ResponseEntity<?> sendMessage(
            @PathVariable String conversationId,
            @RequestBody Map<String, String> body
    ) {
        User caller = getAuthenticatedUser();
        if (caller == null) return ResponseEntity.status(401).body(Map.of("message", "Authentification requise."));

        ChatConversation conv = conversationRepository.findById(conversationId).orElse(null);
        if (!isParticipantOrAdmin(conv, caller)) {
            return ResponseEntity.status(403).body(Map.of("message", "Accès refusé à cette conversation."));
        }

        String content = body.get("content") != null ? body.get("content").trim() : "";
        String attachmentId = body.get("attachmentId");

        if (content.isEmpty() && (attachmentId == null || attachmentId.isBlank())) {
            return ResponseEntity.badRequest().body(Map.of("message", "Le message ou une pièce jointe est requis."));
        }

        String recipientId = caller.getId().equals(conv.getPatientId()) ? conv.getMedecinId() : conv.getPatientId();
        User recipient = userRepository.findById(recipientId).orElse(null);
        if (recipient == null || "BANNI".equalsIgnoreCase(recipient.getStatut())) {
            return ResponseEntity.status(403).body(Map.of("message", "Impossible d'envoyer un message à ce compte (banni ou introuvable)."));
        }

        ChatMessage msg = new ChatMessage();
        msg.setConversationId(conversationId);
        msg.setSenderId(caller.getId());
        msg.setSenderNom(caller.getNom());
        msg.setSenderRole(caller.getRole());
        msg.setRecipientId(recipientId);
        msg.setContent(content);
        msg.setCreatedAt(LocalDateTime.now().toString());
        msg.setRead(false);

        if (attachmentId != null && !attachmentId.isBlank()) {
            ChatAttachment att = attachmentRepository.findById(attachmentId).orElse(null);
            if (att == null || !conversationId.equals(att.getConversationId())) {
                return ResponseEntity.badRequest().body(Map.of("message", "Pièce jointe invalide."));
            }
            msg.setAttachmentId(att.getId());
            msg.setAttachmentName(att.getOriginalFilename());
            msg.setAttachmentType(att.getKind());
            msg.setAttachmentMimeType(att.getMimeType());
            msg.setAttachmentSize(att.getSizeBytes());
        }

        ChatMessage saved = messageRepository.save(msg);

        String preview = !content.isEmpty()
                ? (content.length() > 75 ? content.substring(0, 75) + "..." : content)
                : ("PDF".equals(saved.getAttachmentType()) ? "Document PDF : " + saved.getAttachmentName() : "Image envoyée : " + saved.getAttachmentName());

        conv.setLastMessagePreview(preview);
        conv.setLastMessageAt(saved.getCreatedAt());
        conv.setLastSenderId(caller.getId());
        if (caller.getId().equals(conv.getPatientId())) {
            conv.setUnreadForMedecin(conv.getUnreadForMedecin() + 1);
        } else {
            conv.setUnreadForPatient(conv.getUnreadForPatient() + 1);
        }
        ChatConversation updatedConv = conversationRepository.save(conv);

        // Push real-time WebSocket STOMP events to active thread and recipient inbox
        Map<String, Object> threadEvent = new LinkedHashMap<>();
        threadEvent.put("event", "NEW_MESSAGE");
        threadEvent.put("message", saved);
        threadEvent.put("conversation", updatedConv);
        messagingTemplate.convertAndSend("/topic/chat." + conversationId, threadEvent);

        Map<String, Object> inboxEvent = new LinkedHashMap<>();
        inboxEvent.put("event", "INBOX_UPDATE");
        inboxEvent.put("conversationId", conversationId);
        inboxEvent.put("senderNom", caller.getNom());
        inboxEvent.put("preview", preview);
        messagingTemplate.convertAndSend("/topic/user." + recipientId + ".inbox", inboxEvent);

        return ResponseEntity.ok(saved);
    }

    @PostMapping("/conversations/{conversationId}/report")
    public ResponseEntity<?> reportConversation(
            @PathVariable String conversationId,
            @RequestBody Map<String, String> body
    ) {
        User caller = getAuthenticatedUser();
        if (caller == null) return ResponseEntity.status(401).body(Map.of("message", "Authentification requise."));

        ChatConversation conv = conversationRepository.findById(conversationId).orElse(null);
        if (!isParticipantOrAdmin(conv, caller)) {
            return ResponseEntity.status(403).body(Map.of("message", "Accès refusé."));
        }

        String reason = body.get("reason") != null ? body.get("reason").trim() : "Manque de respect / Propos inappropriés";
        String details = body.get("details") != null ? body.get("details").trim() : "";

        String reportedUserId = caller.getId().equals(conv.getPatientId()) ? conv.getMedecinId() : conv.getPatientId();
        User reportedUser = userRepository.findById(reportedUserId).orElse(null);
        if (reportedUser == null) {
            return ResponseEntity.status(404).body(Map.of("message", "Compte signalé introuvable."));
        }

        List<ChatMessage> history = messageRepository.findByConversationIdOrderByCreatedAtAsc(conversationId);
        List<ConversationReport.CapturedMessage> snapshot = new ArrayList<>();
        for (ChatMessage m : history) {
            ConversationReport.CapturedMessage cm = new ConversationReport.CapturedMessage();
            cm.setMessageId(m.getId());
            cm.setSenderId(m.getSenderId());
            cm.setSenderNom(m.getSenderNom());
            cm.setSenderRole(m.getSenderRole());
            cm.setContent(m.getContent());
            cm.setAttachmentId(m.getAttachmentId());
            cm.setAttachmentName(m.getAttachmentName());
            cm.setAttachmentType(m.getAttachmentType());
            cm.setCreatedAt(m.getCreatedAt());
            snapshot.add(cm);
        }

        ConversationReport report = new ConversationReport();
        report.setConversationId(conversationId);
        report.setReporterId(caller.getId());
        report.setReporterNom(caller.getNom());
        report.setReporterRole(caller.getRole());
        report.setReportedUserId(reportedUser.getId());
        report.setReportedUserNom(reportedUser.getNom());
        report.setReportedUserRole(reportedUser.getRole());
        report.setReportedUserEmail(reportedUser.getEmail());
        report.setReportedUserStatut(reportedUser.getStatut());
        report.setReason(reason);
        report.setDetails(details);
        report.setCreatedAt(LocalDateTime.now().toString());
        report.setStatus("EN_ATTENTE");
        report.setCapturedMessages(snapshot);

        ConversationReport saved = reportRepository.save(report);

        // Notify all administrators
        List<User> admins = userRepository.findByRole("ADMIN");
        for (User admin : admins) {
            Notification notif = new Notification();
            notif.setUserId(admin.getId());
            notif.setTitre("Signalement messagerie : " + reason);
            notif.setMessage(caller.getNom() + " (" + caller.getRole() + ") a signalé "
                    + reportedUser.getNom() + " (" + reportedUser.getRole() + "). Capture de "
                    + snapshot.size() + " message(s) jointe.");
            notif.setType("ALERTE");
            notificationRepository.save(notif);
        }

        messagingTemplate.convertAndSend("/topic/admin.reports", Map.of(
                "event", "NEW_REPORT",
                "reportId", saved.getId()
        ));

        return ResponseEntity.ok(Map.of(
                "id", saved.getId(),
                "message", "Signalement transmis à l'administration avec capture complète de la conversation.",
                "capturedCount", snapshot.size()
        ));
    }
}
