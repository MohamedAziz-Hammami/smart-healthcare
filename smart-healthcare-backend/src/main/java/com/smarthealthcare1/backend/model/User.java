package com.smarthealthcare1.backend.model;

import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Data
@Document(collection = "utilisateurs")
public class User {

    @Id
    private String id;

    private String nom;
    private String email;
    private String motDePasse;
    private String telephone;
    private String role;        // "PATIENT", "MEDECIN", "ADMIN"
    private String statut;      // "ACTIF", "EN_ATTENTE", "INACTIF"
    private String sexe;
    private String dateNaissance;
    private String dateInscription;
    private String resetToken;
    private LocalDateTime resetTokenExpiry;
    
    // Identity management
    private int nameChangeCount = 0;
    private LocalDateTime lastIdentityUpdate;
    private List<String> nameHistory = new ArrayList<>();

    private List<Disponibilite> disponibilites = new ArrayList<>();

    // Patient specific
    private String adresse;
    private String groupeSanguin;
    private int absencesNonJustifiees;
    private LocalDateTime dateFinBlocage;

    // Medecin specific
    private String specialite;
    private Integer anneesExperience;
    private String adresseCabinet;
    private String documentProfessionnel;
    private String signatureData; // Base64 PNG/JPG doctor signature
    private Integer dureeCreneauPersonnalise; // null = use global config, otherwise override

    // Ratings embedded (for doctors only)
    private List<DoctorRating> ratings = new ArrayList<>();
    private Double ratingMoyen;
    private Integer nombreAvis;
    // Moderation / Ban metadata
    private String banReason;
    private LocalDateTime bannedAt;

    // AI Diploma Verification & Admin review metadata (doctors)
    private String diplomaAiStatus;
    private Integer diplomaAiScore;
    private Map<String, Object> diplomaAiAnalysis;
    private String adminDecisionReason;
    private LocalDateTime adminDecisionAt;
}