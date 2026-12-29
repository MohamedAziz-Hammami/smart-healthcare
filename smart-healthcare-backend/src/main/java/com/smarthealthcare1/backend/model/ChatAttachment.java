package com.smarthealthcare1.backend.model;

import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Data
@Document(collection = "chat_attachments")
public class ChatAttachment {

    @Id
    private String id;

    private String conversationId;
    private String uploaderId;
    private String originalFilename;
    private String storedFilename;
    private String mimeType;
    private String kind; // IMAGE | PDF
    private long sizeBytes;
    private String createdAt;
}
