package com.smarthealthcare1.backend.model;

import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;
import java.util.List;

@Data
@Document(collection = "prescription_renewals")
public class PrescriptionRenewalRequest {
    @Id
    private String id;

    private String prescriptionId;
    private String verificationCode;
    private String patientId;
    private String patientNom;
    private String medecinId;
    private String medecinNom;

    private List<String> medicaments;
    private String posologie;
    private String duree;
    private String patientNote;

    private String status = "EN_ATTENTE"; // EN_ATTENTE, APPROUVE, REFUSE
    private String newPrescriptionId;
    private String newVerificationCode;
    private String medecinComment;
    private LocalDateTime createdAt = LocalDateTime.now();
    private LocalDateTime processedAt;
}
