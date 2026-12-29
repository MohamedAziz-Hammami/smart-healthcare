package com.smarthealthcare1.backend.model;

import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;

@Data
@Document(collection = "medication_dose_logs")
public class MedicationDoseLog {
    @Id
    private String id;

    private String patientId;
    private String prescriptionId;
    private String medecinId;
    private String medecinNom;

    private String medicament;
    private String doseSlot;      // MATIN, MIDI, SOIR, NUIT
    private String scheduledDate; // YYYY-MM-DD
    private String scheduledTime; // 08:00, 12:30, 19:30, 22:00
    private String mealRelation;  // avant, pendant, apres, jeun, libre

    private String status;        // PRIS, OUBLIE
    private LocalDateTime takenAt;
    private String note;
}
