package com.smarthealthcare1.backend.model;

import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.util.ArrayList;
import java.util.List;

@Data
@Document(collection = "dossiers_medicaux")
public class DossierMedical {

    @Id
    private String id;

    private String patientId;
    private String patientNom;
    private String groupeSanguin;

    private String allergies;
    private String antecedents;
    private String traitementActuel;
    private String autresInformations;

    private String lastUpdatedById;
    private String lastUpdatedByNom;

    private List<MedicalImageItem> imagesMedicales = new ArrayList<>();
    private List<VitalMeasurement> mesuresIoT = new ArrayList<>();

    private String dateCreation;
    private String dateMiseAJour;

    @Data
    public static class VitalMeasurement {
        private String id;
        private String recordedAt;
        private String medecinId;
        private String medecinNom;
        private String rdvId;
        private String deviceId;
        private Integer heartRateBpm;
        private Double spo2Percent;
        private Double temperatureC;
        private String ecgRhythm;
        private Integer batteryPercent;
        private String alertLevel;
        private String notesCliniques;
    }

    @Data
    public static class MedicalImageItem {
        private String id;
        private String titre;
        private String typeExamen; // Scanner, IRM, Radio, Échographie, ECG, Bilan
        private String notes;
        private String fileName;
        private String contentType;
        private long sizeBytes;
        private String url;
        private String uploadedById;
        private String uploadedByNom;
        private String uploadedAt;
    }
}
