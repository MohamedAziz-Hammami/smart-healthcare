package com.smarthealthcare1.backend.controller;

import com.smarthealthcare1.backend.model.DossierMedical;
import com.smarthealthcare1.backend.model.HealthPassport;
import com.smarthealthcare1.backend.model.Notification;
import com.smarthealthcare1.backend.model.Prescription;
import com.smarthealthcare1.backend.model.User;
import com.smarthealthcare1.backend.repository.DossierMedicalRepository;
import com.smarthealthcare1.backend.repository.HealthPassportRepository;
import com.smarthealthcare1.backend.repository.NotificationRepository;
import com.smarthealthcare1.backend.repository.PrescriptionRepository;
import com.smarthealthcare1.backend.repository.UserRepository;
import com.smarthealthcare1.backend.service.MedicalCryptoService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Enumeration;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/verify")
@CrossOrigin(originPatterns = "*")
public class VerificationController {

    @Autowired
    private PrescriptionRepository prescriptionRepository;

    @Autowired
    private HealthPassportRepository healthPassportRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private DossierMedicalRepository dossierMedicalRepository;

    @Autowired
    private NotificationRepository notificationRepository;

    @Autowired
    private MedicalCryptoService medicalCryptoService;

    @GetMapping("/lan-origin")
    public ResponseEntity<Map<String, String>> getLanOrigin() {
        String ip = detectActiveLanIp();
        Map<String, String> out = new LinkedHashMap<>();
        out.put("lanIp", ip);
        out.put("frontendOrigin", "http://" + ip + ":4200");
        out.put("backendOrigin", "http://" + ip + ":8081");
        return ResponseEntity.ok(out);
    }

    private String detectActiveLanIp() {
        String fallback = null;
        try {
            Enumeration<NetworkInterface> interfaces = NetworkInterface.getNetworkInterfaces();
            while (interfaces != null && interfaces.hasMoreElements()) {
                NetworkInterface nif = interfaces.nextElement();
                if (!nif.isUp() || nif.isLoopback() || nif.isVirtual()) {
                    continue;
                }
                String label = ((nif.getDisplayName() != null ? nif.getDisplayName() : "") + " " + nif.getName()).toLowerCase();
                boolean isVirtualAdapter = label.contains("virtualbox") || label.contains("vbox")
                        || label.contains("vmware") || label.contains("hyper-v")
                        || label.contains("wsl") || label.contains("vethernet")
                        || label.contains("docker") || label.contains("loopback")
                        || label.contains("bluetooth") || label.contains("teredo");

                Enumeration<InetAddress> addrs = nif.getInetAddresses();
                while (addrs.hasMoreElements()) {
                    InetAddress addr = addrs.nextElement();
                    if (!(addr instanceof Inet4Address) || addr.isLoopbackAddress() || !addr.isSiteLocalAddress()) {
                        continue;
                    }
                    String host = addr.getHostAddress();
                    if (!isVirtualAdapter && !host.startsWith("192.168.56.") && !host.startsWith("172.17.")) {
                        return host;
                    }
                    if (fallback == null) {
                        fallback = host;
                    }
                }
            }
        } catch (Exception ignored) {
        }
        return fallback != null ? fallback : "127.0.0.1";
    }

    @GetMapping("/prescription/{code}")
    public ResponseEntity<Map<String, Object>> verifyPrescription(@PathVariable String code) {
        String normalized = code == null ? "" : code.trim().toUpperCase();
        Optional<Prescription> opt = prescriptionRepository.findByVerificationCode(normalized);

        if (opt.isEmpty()) {
            return ResponseEntity.ok(Map.of(
                    "found", false,
                    "authentic", false,
                    "verdict", "NOT_FOUND",
                    "code", normalized,
                    "message", "Aucune ordonnance enregistrée ne correspond à ce code de vérification."
            ));
        }

        Prescription p = opt.get();
        return ResponseEntity.ok(buildPrescriptionVerdict(p));
    }

    @PostMapping("/prescription/{code}/dispense")
    public ResponseEntity<Map<String, Object>> dispensePrescription(
            @PathVariable String code,
            @RequestBody(required = false) Map<String, String> payload) {

        String normalized = code == null ? "" : code.trim().toUpperCase();
        Optional<Prescription> opt = prescriptionRepository.findByVerificationCode(normalized);

        if (opt.isEmpty()) {
            return ResponseEntity.status(404).body(Map.of(
                    "authentic", false,
                    "verdict", "NOT_FOUND",
                    "message", "Ordonnance introuvable."
            ));
        }

        Prescription p = opt.get();
        Map<String, Object> current = buildPrescriptionVerdict(p);
        String verdict = String.valueOf(current.get("verdict"));

        if (!"VALID".equals(verdict)) {
            return ResponseEntity.badRequest().body(Map.of(
                    "authentic", Boolean.TRUE.equals(current.get("authentic")),
                    "verdict", verdict,
                    "message", "Délivrance impossible : statut actuel (" + verdict + ").",
                    "prescription", current
            ));
        }

        String pharmacyName = payload != null && payload.get("pharmacyName") != null && !payload.get("pharmacyName").isBlank()
                ? payload.get("pharmacyName").trim()
                : "Pharmacie Officinale Vérifiée";

        p.setStatus("DISPENSED");
        p.setDispensedBy(pharmacyName);
        p.setDispensedAt(LocalDateTime.now().toString());
        prescriptionRepository.save(p);

        Notification notif = new Notification();
        notif.setUserId(p.getPatientId());
        notif.setTitre("Ordonnance délivrée en pharmacie");
        notif.setMessage("Votre ordonnance " + p.getVerificationCode() + " a été validée et délivrée par " + pharmacyName + ".");
        notif.setType("ORDONNANCE");
        notificationRepository.save(notif);

        return ResponseEntity.ok(buildPrescriptionVerdict(p));
    }

    @GetMapping("/passport/{code}")
    public ResponseEntity<Map<String, Object>> verifyPassport(@PathVariable String code) {
        String normalized = code == null ? "" : code.trim().toUpperCase();
        Optional<HealthPassport> opt = healthPassportRepository.findByPassportCode(normalized);

        if (opt.isEmpty()) {
            return ResponseEntity.ok(Map.of(
                    "found", false,
                    "authentic", false,
                    "verdict", "NOT_FOUND",
                    "code", normalized,
                    "message", "Ce code de Passeport Santé n'existe pas ou a été remplacé par un nouveau QR."
            ));
        }

        HealthPassport hp = opt.get();
        boolean sigValid = medicalCryptoService.verifyPassport(hp);

        if (!sigValid) {
            return ResponseEntity.ok(Map.of(
                    "found", true,
                    "authentic", false,
                    "verdict", "TAMPERED",
                    "code", normalized,
                    "message", "La signature cryptographique de ce Passeport Santé est invalide."
            ));
        }

        if (!hp.isActive()) {
            return ResponseEntity.ok(Map.of(
                    "found", true,
                    "authentic", true,
                    "verdict", "SUSPENDED",
                    "code", normalized,
                    "message", "Le patient a temporairement suspendu l'accès public à son Passeport Santé."
            ));
        }

        hp.setScanCount(hp.getScanCount() + 1);
        hp.setLastScannedAt(LocalDateTime.now().toString());
        healthPassportRepository.save(hp);

        User user = userRepository.findById(hp.getPatientId()).orElse(null);
        DossierMedical dossier = dossierMedicalRepository.findByPatientId(hp.getPatientId()).orElse(null);

        String fullName = user != null ? user.getNom() : (dossier != null ? dossier.getPatientNom() : "Patient SmartHealthCare");
        String bloodGroup = dossier != null && dossier.getGroupeSanguin() != null && !dossier.getGroupeSanguin().isBlank()
                ? dossier.getGroupeSanguin()
                : (user != null ? user.getGroupeSanguin() : null);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("found", true);
        out.put("authentic", true);
        out.put("verdict", "ACTIVE");
        out.put("code", hp.getPassportCode());
        out.put("signatureSeal", hp.getSignatureHash());
        out.put("issuedAt", hp.getIssuedAt());
        out.put("scanCount", hp.getScanCount());
        out.put("patientNom", fullName);
        out.put("sexe", user != null ? user.getSexe() : null);
        out.put("dateNaissance", user != null ? user.getDateNaissance() : null);

        out.put("bloodGroup", hp.isShareBloodGroup() ? bloodGroup : "Masqué par le patient");
        out.put("allergies", hp.isShareAllergies() ? (dossier != null ? dossier.getAllergies() : null) : "Masqué par le patient");
        out.put("antecedents", hp.isShareConditions() ? (dossier != null ? dossier.getAntecedents() : null) : "Masqué par le patient");
        out.put("traitementActuel", hp.isShareMedications() ? (dossier != null ? dossier.getTraitementActuel() : null) : "Masqué par le patient");
        out.put("emergencyContactName", hp.isShareEmergencyContact() ? hp.getEmergencyContactName() : null);
        out.put("emergencyContactPhone", hp.isShareEmergencyContact() ? hp.getEmergencyContactPhone() : null);

        out.put("shareBloodGroup", hp.isShareBloodGroup());
        out.put("shareAllergies", hp.isShareAllergies());
        out.put("shareConditions", hp.isShareConditions());
        out.put("shareMedications", hp.isShareMedications());
        out.put("shareEmergencyContact", hp.isShareEmergencyContact());
        return ResponseEntity.ok(out);
    }

    private Map<String, Object> buildPrescriptionVerdict(Prescription p) {
        boolean sigValid = medicalCryptoService.verifyPrescription(p);
        boolean expired = isExpired(p.getExpiresAt());
        String status = p.getStatus() != null ? p.getStatus().toUpperCase() : "ACTIVE";

        String verdict;
        String message;
        if (!sigValid) {
            verdict = "TAMPERED";
            message = "Alerte sécurité : la signature cryptographique ne correspond pas aux données enregistrées.";
        } else if ("REVOKED".equals(status)) {
            verdict = "REVOKED";
            message = "Cette ordonnance a été révoquée par le praticien ou le système.";
        } else if ("DISPENSED".equals(status)) {
            verdict = "DISPENSED";
            message = "Ordonnance authentique déjà délivrée en pharmacie (usage unique protégé).";
        } else if ("EXPIRED".equals(status) || expired) {
            verdict = "EXPIRED";
            message = "Ordonnance authentique mais arrivée à expiration le " + p.getExpiresAt() + ".";
        } else {
            verdict = "VALID";
            message = "Ordonnance médicale authentique, signée cryptographiquement et active pour délivrance.";
        }

        User patient = p.getPatientId() != null ? userRepository.findById(p.getPatientId()).orElse(null) : null;
        User medecin = p.getMedecinId() != null ? userRepository.findById(p.getMedecinId()).orElse(null) : null;

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("found", true);
        out.put("authentic", sigValid);
        out.put("verdict", verdict);
        out.put("message", message);
        out.put("code", p.getVerificationCode());
        out.put("signatureSeal", p.getSignatureHash());
        out.put("date", p.getDate());
        out.put("expiresAt", p.getExpiresAt());
        out.put("status", status);
        out.put("dispensedAt", p.getDispensedAt());
        out.put("dispensedBy", p.getDispensedBy());
        out.put("medecinNom", p.getMedecinNom());
        out.put("medecinSignature", (p.getMedecinSignature() != null && !p.getMedecinSignature().isBlank())
                ? p.getMedecinSignature()
                : (medecin != null ? medecin.getSignatureData() : null));
        out.put("specialite", medecin != null && medecin.getSpecialite() != null ? medecin.getSpecialite() : "Médecine Générale");
        out.put("patientNomMasked", maskName(patient != null ? patient.getNom() : p.getPatientNom()));
        out.put("medicaments", p.getMedicaments());
        out.put("posologie", p.getPosologie());
        out.put("duree", p.getDuree());
        out.put("notes", p.getNotes());
        return out;
    }

    private boolean isExpired(String expiresAt) {
        if (expiresAt == null || expiresAt.isBlank()) {
            return false;
        }
        try {
            return LocalDate.now().isAfter(LocalDate.parse(expiresAt));
        } catch (Exception e) {
            return false;
        }
    }

    private String maskName(String raw) {
        if (raw == null || raw.isBlank()) {
            return "Patient vérifié";
        }
        String[] parts = raw.trim().split("\\s+");
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < parts.length; i++) {
            String part = parts[i];
            if (part.length() <= 2) {
                sb.append(part);
            } else {
                sb.append(part, 0, 2).append("***");
            }
            if (i < parts.length - 1) {
                sb.append(' ');
            }
        }
        return sb.toString();
    }
}
