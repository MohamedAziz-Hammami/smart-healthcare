package com.smarthealthcare1.backend.model;

import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.util.ArrayList;
import java.util.List;

@Data
@Document(collection = "conversation_reports")
public class ConversationReport {

    @Id
    private String id;

    private String conversationId;
    private String reporterId;
    private String reporterNom;
    private String reporterRole;

    private String reportedUserId;
    private String reportedUserNom;
    private String reportedUserRole;
    private String reportedUserEmail;
    private String reportedUserStatut;

    private String reason;
    private String details;
    private String createdAt;

    private String status = "EN_ATTENTE"; // EN_ATTENTE | BANNI | REJETE
    private String adminNote;
    private String resolvedAt;
    private String resolvedBy;

    private List<CapturedMessage> capturedMessages = new ArrayList<>();

    @Data
    public static class CapturedMessage {
        private String messageId;
        private String senderId;
        private String senderNom;
        private String senderRole;
        private String content;
        private String attachmentId;
        private String attachmentName;
        private String attachmentType;
        private String createdAt;
    }
}
