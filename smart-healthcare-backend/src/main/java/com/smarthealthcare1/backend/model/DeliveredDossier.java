package com.smarthealthcare1.backend.model;

import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.util.ArrayList;
import java.util.List;

@Data
@Document(collection = "delivered_dossiers")
public class DeliveredDossier {
    @Id
    private String id;

    private String patientId;
    private String patientNom;
    private String patientEmail;
    private String patientTelephone;
    private String groupeSanguin;
    private String allergies;
    private String antecedents;
    private String traitementActuel;
    private String autresInformations;

    private List<DossierMedical.MedicalImageItem> imagesMedicales = new ArrayList<>();

    private String fromMedecinId;
    private String fromMedecinNom;
    private String fromMedecinSpecialite;
    private String fromMedecinSignature;

    private String toMedecinId;
    private String toMedecinNom;
    private String toMedecinSpecialite;

    private String motifTransfert;
    private String notesCliniques;
    private String urgence = "STANDARD"; // STANDARD | PRIORITAIRE | URGENT

    private boolean lu = false;
    private String deliveredAt;
    private String readAt;
}
