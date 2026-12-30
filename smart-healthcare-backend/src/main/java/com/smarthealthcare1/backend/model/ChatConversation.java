package com.smarthealthcare1.backend.model;

import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Data
@Document(collection = "conversations")
public class ChatConversation {

    @Id
    private String id;

    private String patientId;
    private String patientNom;
    private String patientSpecialite;
    private String medecinId;
    private String medecinNom;
    private String medecinSpecialite;
    private String conversationType; // PATIENT_MEDECIN | PEER_MEDECIN

    private String lastMessagePreview;
    private String lastMessageAt;
    private String lastSenderId;

    private int unreadForPatient = 0;
    private int unreadForMedecin = 0;

    private String createdAt;
}
