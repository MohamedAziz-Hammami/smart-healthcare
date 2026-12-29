package com.smarthealthcare1.backend.model;

import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;

@Data
@Document(collection = "email_alerts")
public class EmailAlertLog {
    @Id
    private String id;

    private String recipientUserId;
    private String recipientEmail;
    private String recipientNom;

    private String alertType;      // PRESCRIPTION_CREATED, MEDICATION_REMINDER, RENEWAL_REQUEST, RENEWAL_DECISION, DOCTOR_ACCOUNT_DECISION
    private String subject;
    private String htmlBody;
    private String plainSummary;

    private String prescriptionId;
    private String doseSlot;
    private String dedupKey;

    private String deliveryStatus; // SENT_SMTP, SIMULATED_OUTBOX, FAILED
    private String errorMessage;
    private LocalDateTime createdAt = LocalDateTime.now();
}
