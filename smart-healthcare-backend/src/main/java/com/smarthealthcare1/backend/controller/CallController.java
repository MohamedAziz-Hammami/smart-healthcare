package com.smarthealthcare1.backend.controller;

import com.smarthealthcare1.backend.model.ChatConversation;
import com.smarthealthcare1.backend.model.ChatMessage;
import com.smarthealthcare1.backend.model.User;
import com.smarthealthcare1.backend.repository.ChatConversationRepository;
import com.smarthealthcare1.backend.repository.ChatMessageRepository;
import com.smarthealthcare1.backend.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.time.LocalDateTime;
import java.util.*;

@RestController
@RequestMapping("/api/chat/calls")
@CrossOrigin(originPatterns = "*")
public class CallController {

    private static final Set<String> ALLOWED_SIGNAL_TYPES = Set.of(
            "CALL_INVITE",
            "CALL_RINGING",
            "CALL_ACCEPT",
            "CALL_REJECT",
            "CALL_CANCEL",
            "CALL_BUSY",
            "CALL_ENDED",
            "WEBRTC_OFFER",
            "WEBRTC_ANSWER",
            "WEBRTC_ICE",
            "MEDIA_STATE"
    );

    @Autowired
    private ChatConversationRepository conversationRepository;

    @Autowired
    private ChatMessageRepository messageRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private SimpMessagingTemplate messagingTemplate;

    private User getAuthenticatedRestUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth.getName() == null) {
            return null;
        }
        return userRepository.findByEmail(auth.getName()).orElse(null);
    }

    /**
     * Fast low-latency STOMP WebRTC & call signaling relay.
     * Server derives sender identity and target peer from the authenticated conversation.
     */
    @MessageMapping("/call.signal")
    public void handleStompSignal(@Payload Map<String, Object> payload, Principal principal) {
        if (principal == null || payload == null) return;
        User caller = userRepository.findById(principal.getName()).orElse(null);
        if (caller == null) return;
        relaySignal(caller, payload);
    }

    /**
     * REST fallback for reliable signaling relay (used if STOMP send coincides with reconnect).
     */
    @PostMapping("/signal")
    public ResponseEntity<?> handleRestSignal(@RequestBody Map<String, Object> payload) {
        User caller = getAuthenticatedRestUser();
        if (caller == null) {
            return ResponseEntity.status(401).body(Map.of("message", "Authentification requise."));
        }
        String err = relaySignal(caller, payload);
        if (err != null) {
            return ResponseEntity.badRequest().body(Map.of("message", err));
        }
        return ResponseEntity.ok(Map.of("ok", true));
    }

    private String relaySignal(User caller, Map<String, Object> payload) {
        if ("BANNI".equalsIgnoreCase(caller.getStatut()) || "INACTIF".equalsIgnoreCase(caller.getStatut())) {
            return "Compte suspendu.";
        }
        String signalType = payload.get("signalType") != null ? String.valueOf(payload.get("signalType")) : "";
        String conversationId = payload.get("conversationId") != null ? String.valueOf(payload.get("conversationId")) : "";
        if (!ALLOWED_SIGNAL_TYPES.contains(signalType) || conversationId.isBlank()) {
            return "Signal ou conversation invalide.";
        }

        ChatConversation conv = conversationRepository.findById(conversationId).orElse(null);
        if (conv == null) {
            return "Conversation introuvable.";
        }
        if (!caller.getId().equals(conv.getPatientId()) && !caller.getId().equals(conv.getMedecinId())) {
            return "Accès refusé.";
        }

        String targetUserId = caller.getId().equals(conv.getPatientId())
                ? conv.getMedecinId()
                : conv.getPatientId();

        User target = userRepository.findById(targetUserId).orElse(null);
        if (target == null || "BANNI".equalsIgnoreCase(target.getStatut())) {
            return "Destinataire indisponible.";
        }

        Map<String, Object> forward = new LinkedHashMap<>();
        forward.put("event", "CALL_SIGNAL");
        forward.put("signalType", signalType);
        forward.put("conversationId", conversationId);
        forward.put("callId", payload.get("callId"));
        forward.put("callMode", payload.getOrDefault("callMode", "VIDEO"));
        forward.put("fromUserId", caller.getId());
        forward.put("fromNom", caller.getNom());
        forward.put("fromRole", caller.getRole());
        forward.put("fromSpecialite", caller.getSpecialite());
        forward.put("targetUserId", targetUserId);
        if (payload.containsKey("sdp")) forward.put("sdp", payload.get("sdp"));
        if (payload.containsKey("candidate")) forward.put("candidate", payload.get("candidate"));
        if (payload.containsKey("reason")) forward.put("reason", payload.get("reason"));
        if (payload.containsKey("micEnabled")) forward.put("micEnabled", payload.get("micEnabled"));
        if (payload.containsKey("camEnabled")) forward.put("camEnabled", payload.get("camEnabled"));
        if (payload.containsKey("screenSharing")) forward.put("screenSharing", payload.get("screenSharing"));
        forward.put("timestamp", LocalDateTime.now().toString());

        messagingTemplate.convertAndSend("/topic/user." + targetUserId + ".inbox", forward);
        return null;
    }

    /**
     * Persists a structured call summary bubble inside the Messenger conversation thread.
     */
    @PostMapping("/log")
    public ResponseEntity<?> logCallEvent(@RequestBody Map<String, Object> body) {
        User caller = getAuthenticatedRestUser();
        if (caller == null) {
            return ResponseEntity.status(401).body(Map.of("message", "Authentification requise."));
        }

        String conversationId = body.get("conversationId") != null ? String.valueOf(body.get("conversationId")) : "";
        ChatConversation conv = conversationRepository.findById(conversationId).orElse(null);
        if (conv == null || (!caller.getId().equals(conv.getPatientId()) && !caller.getId().equals(conv.getMedecinId()))) {
            return ResponseEntity.status(403).body(Map.of("message", "Accès refusé."));
        }

        String callMode = "AUDIO".equalsIgnoreCase(String.valueOf(body.get("callMode"))) ? "AUDIO" : "VIDEO";
        String callStatus = body.get("callStatus") != null ? String.valueOf(body.get("callStatus")).toUpperCase() : "COMPLETED";
        int durationSec = 0;
        if (body.get("durationSeconds") instanceof Number num) {
            durationSec = Math.max(0, num.intValue());
        }

        String recipientId = caller.getId().equals(conv.getPatientId()) ? conv.getMedecinId() : conv.getPatientId();

        String modeLabel = "AUDIO".equals(callMode) ? "Appel audio" : "Appel vidéo";
        String text;
        switch (callStatus) {
            case "COMPLETED" -> text = modeLabel + " terminé · " + formatDuration(durationSec);
            case "DECLINED" -> text = modeLabel + " refusé";
            case "CANCELLED" -> text = modeLabel + " annulé";
            default -> text = modeLabel + " manqué";
        }

        ChatMessage msg = new ChatMessage();
        msg.setConversationId(conversationId);
        msg.setSenderId(caller.getId());
        msg.setSenderNom(caller.getNom());
        msg.setSenderRole(caller.getRole());
        msg.setRecipientId(recipientId);
        msg.setMessageType("CALL");
        msg.setCallMode(callMode);
        msg.setCallStatus(callStatus);
        msg.setCallDurationSeconds(durationSec);
        msg.setContent(text);
        msg.setCreatedAt(LocalDateTime.now().toString());
        msg.setRead(false);

        ChatMessage saved = messageRepository.save(msg);

        conv.setLastMessagePreview(text);
        conv.setLastMessageAt(saved.getCreatedAt());
        conv.setLastSenderId(caller.getId());
        if ("MISSED".equals(callStatus)) {
            if (caller.getId().equals(conv.getPatientId())) {
                conv.setUnreadForMedecin(conv.getUnreadForMedecin() + 1);
            } else {
                conv.setUnreadForPatient(conv.getUnreadForPatient() + 1);
            }
        }
        ChatConversation updatedConv = conversationRepository.save(conv);

        Map<String, Object> threadEvent = new LinkedHashMap<>();
        threadEvent.put("event", "NEW_MESSAGE");
        threadEvent.put("message", saved);
        threadEvent.put("conversation", updatedConv);
        messagingTemplate.convertAndSend("/topic/chat." + conversationId, threadEvent);

        Map<String, Object> inboxEvent = new LinkedHashMap<>();
        inboxEvent.put("event", "INBOX_UPDATE");
        inboxEvent.put("conversationId", conversationId);
        inboxEvent.put("senderNom", caller.getNom());
        inboxEvent.put("preview", text);
        messagingTemplate.convertAndSend("/topic/user." + recipientId + ".inbox", inboxEvent);

        return ResponseEntity.ok(saved);
    }

    private String formatDuration(int totalSeconds) {
        int mins = totalSeconds / 60;
        int secs = totalSeconds % 60;
        return String.format("%02d:%02d", mins, secs);
    }
}
