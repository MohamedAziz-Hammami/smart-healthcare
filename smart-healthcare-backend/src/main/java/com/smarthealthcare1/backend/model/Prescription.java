package com.smarthealthcare1.backend.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;
import java.util.List;

@Document(collection = "prescriptions")
public class Prescription {
    @Id
    private String id;
    private String medecinId;
    private String medecinNom;
    private String patientId;
    private String patientNom;
    private String rdvId;
    private String type; // e.g., draft_suggestion, sent
    private String titre;
    private List<String> medicaments;
    private String posologie;
    private String duree;
    private String notes;
    private String date; // YYYY-MM-DD string for simplicity

    // Feature 3: Cryptographic QR verification & pharmacy lifecycle
    private String verificationCode;
    private String signatureHash;
    private String status; // ACTIVE, DISPENSED, EXPIRED, REVOKED
    private String expiresAt;
    private String dispensedAt;
    private String dispensedBy;
    private String medecinSignature;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getMedecinId() { return medecinId; }
    public void setMedecinId(String medecinId) { this.medecinId = medecinId; }

    public String getMedecinNom() { return medecinNom; }
    public void setMedecinNom(String medecinNom) { this.medecinNom = medecinNom; }

    public String getPatientId() { return patientId; }
    public void setPatientId(String patientId) { this.patientId = patientId; }

    public String getPatientNom() { return patientNom; }
    public void setPatientNom(String patientNom) { this.patientNom = patientNom; }

    public String getRdvId() { return rdvId; }
    public void setRdvId(String rdvId) { this.rdvId = rdvId; }

    public String getType() { return type; }
    public void setType(String type) { this.type = type; }

    public String getTitre() { return titre; }
    public void setTitre(String titre) { this.titre = titre; }

    public List<String> getMedicaments() { return medicaments; }
    public void setMedicaments(List<String> medicaments) { this.medicaments = medicaments; }

    public String getPosologie() { return posologie; }
    public void setPosologie(String posologie) { this.posologie = posologie; }

    public String getDuree() { return duree; }
    public void setDuree(String duree) { this.duree = duree; }

    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }

    public String getDate() { return date; }
    public void setDate(String date) { this.date = date; }

    public String getVerificationCode() { return verificationCode; }
    public void setVerificationCode(String verificationCode) { this.verificationCode = verificationCode; }

    public String getSignatureHash() { return signatureHash; }
    public void setSignatureHash(String signatureHash) { this.signatureHash = signatureHash; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getExpiresAt() { return expiresAt; }
    public void setExpiresAt(String expiresAt) { this.expiresAt = expiresAt; }

    public String getDispensedAt() { return dispensedAt; }
    public void setDispensedAt(String dispensedAt) { this.dispensedAt = dispensedAt; }

    public String getDispensedBy() { return dispensedBy; }
    public void setDispensedBy(String dispensedBy) { this.dispensedBy = dispensedBy; }

    public String getMedecinSignature() { return medecinSignature; }
    public void setMedecinSignature(String medecinSignature) { this.medecinSignature = medecinSignature; }
}