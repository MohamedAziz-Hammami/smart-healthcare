package com.smarthealthcare1.backend.model;

import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Data
@Document(collection = "messages")
public class ChatMessage {

    @Id
    private String id;

    private String conversationId;
    private String senderId;
    private String senderNom;
    private String senderRole; // PATIENT | MEDECIN
    private String recipientId;

    private String content;

    private String messageType = "TEXT"; // TEXT | CALL
    private String callMode; // VIDEO | AUDIO | null
    private String callStatus; // COMPLETED | MISSED | DECLINED | CANCELLED | null
    private Integer callDurationSeconds;

    private String attachmentId;
    private String attachmentName;
    private String attachmentType; // IMAGE | PDF | null
    private String attachmentMimeType;
    private long attachmentSize;

    private String createdAt;
    private boolean read = false;
}
