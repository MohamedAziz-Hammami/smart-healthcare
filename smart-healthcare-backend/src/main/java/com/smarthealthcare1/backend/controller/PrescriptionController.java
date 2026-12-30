package com.smarthealthcare1.backend.controller;

import com.smarthealthcare1.backend.model.Notification;
import com.smarthealthcare1.backend.model.Prescription;
import com.smarthealthcare1.backend.model.User;
import com.smarthealthcare1.backend.repository.NotificationRepository;
import com.smarthealthcare1.backend.repository.PrescriptionRepository;
import com.smarthealthcare1.backend.repository.UserRepository;
import com.smarthealthcare1.backend.service.EmailNotificationService;
import com.smarthealthcare1.backend.service.MedicalCryptoService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/prescriptions")
@CrossOrigin(originPatterns = "*")
public class PrescriptionController {

    @Autowired
    private PrescriptionRepository prescriptionRepository;

    @Autowired
    private NotificationRepository notificationRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private MedicalCryptoService medicalCryptoService;

    @Autowired
    private EmailNotificationService emailNotificationService;

    @GetMapping("/patient/{patientId}")
    public List<Prescription> getByPatient(@PathVariable String patientId, @RequestParam(required = false) String type) {
        List<Prescription> list;
        if (type != null && !type.isBlank()) {
            list = prescriptionRepository.findByPatientIdAndType(patientId, type);
        } else {
            list = prescriptionRepository.findByPatientIdAndTypeNot(patientId, "draft_suggestion");
        }
        for (Prescription p : list) {
            userRepository.findById(p.getPatientId()).ifPresent(u -> p.setPatientNom(u.getNom()));
            ensureSignedAndSaved(p);
        }
        return list;
    }

    @GetMapping("/medecin/{medecinId}")
    public List<Prescription> getByMedecin(@PathVariable String medecinId, @RequestParam(required = false) String type) {
        List<Prescription> list;
        if (type != null && !type.isBlank()) {
            list = prescriptionRepository.findByMedecinIdAndType(medecinId, type);
        } else {
            list = prescriptionRepository.findByMedecinIdAndTypeNot(medecinId, "draft_suggestion");
        }

        List<User> patients = userRepository.findByRole("PATIENT");
        java.util.Map<String, String> nameMap = new java.util.HashMap<>();
        for (User p : patients) {
            nameMap.put(p.getId(), p.getNom());
        }

        for (Prescription p : list) {
            String pid = p.getPatientId();
            if (pid != null && nameMap.containsKey(pid)) {
                p.setPatientNom(nameMap.get(pid));
            }
            ensureSignedAndSaved(p);
        }
        return list;
    }

    @GetMapping("/rdv/{rdvId}")
    public List<Prescription> getByRdv(@PathVariable String rdvId, @RequestParam(required = false) String type) {
        List<Prescription> list = (type != null && !type.isBlank())
                ? prescriptionRepository.findByRdvIdAndType(rdvId, type)
                : prescriptionRepository.findByRdvId(rdvId);
        for (Prescription p : list) {
            ensureSignedAndSaved(p);
        }
        return list;
    }

    @PostMapping
    public Prescription createPrescription(@RequestBody Prescription prescription) {
        if (prescription.getDate() == null || prescription.getDate().isBlank()) {
            prescription.setDate(LocalDate.now().toString());
        }

        if (prescription.getType() == null || prescription.getType().isBlank()) {
            prescription.setType("sent");
        }

        if (!"draft_suggestion".equalsIgnoreCase(prescription.getType())) {
            if ((prescription.getMedecinSignature() == null || prescription.getMedecinSignature().isBlank())
                    && prescription.getMedecinId() != null) {
                userRepository.findById(prescription.getMedecinId()).ifPresent(doc -> {
                    if (doc.getSignatureData() != null && !doc.getSignatureData().isBlank()) {
                        prescription.setMedecinSignature(doc.getSignatureData());
                    }
                });
            }
            applyCryptographicSeal(prescription);
        }

        Prescription saved = prescriptionRepository.save(prescription);

        if (!"draft_suggestion".equalsIgnoreCase(prescription.getType())) {
            Notification notif = new Notification();
            notif.setUserId(prescription.getPatientId());
            notif.setTitre("Nouvelle ordonnance vérifiée disponible");
            notif.setMessage("Dr. " + prescription.getMedecinNom() +
                " vous a rédigé une ordonnance signée QR (" + saved.getVerificationCode() + ").");
            notif.setType("ORDONNANCE");
            notificationRepository.save(notif);

            if (saved.getMedicaments() != null && !saved.getMedicaments().isEmpty() && saved.getPatientId() != null) {
                userRepository.findById(saved.getPatientId()).ifPresent(patient -> {
                    try {
                        emailNotificationService.sendPrescriptionCreatedEmail(patient, saved);
                    } catch (Exception ignored) {}
                });
            }
        }

        return saved;
    }

    @DeleteMapping("/{id}")
    public void deletePrescription(@PathVariable String id) {
        prescriptionRepository.deleteById(id);
    }

    @PutMapping("/{id}/titre")
    public Prescription updateTitre(@PathVariable String id, @RequestBody java.util.Map<String, String> payload) {
        Prescription prescription = prescriptionRepository.findById(id).orElse(null);
        if (prescription != null && payload.containsKey("titre")) {
            prescription.setTitre(payload.get("titre"));
            return prescriptionRepository.save(prescription);
        }
        return prescription;
    }

    @PostMapping("/{id}/revoke")
    public Prescription revokePrescription(@PathVariable String id) {
        Prescription p = prescriptionRepository.findById(id).orElse(null);
        if (p != null) {
            p.setStatus("REVOKED");
            return prescriptionRepository.save(p);
        }
        return null;
    }

    private void ensureSignedAndSaved(Prescription p) {
        if (p == null || "draft_suggestion".equalsIgnoreCase(p.getType())) {
            return;
        }
        boolean changed = false;
        if (p.getDate() == null || p.getDate().isBlank()) {
            p.setDate(LocalDate.now().toString());
            changed = true;
        }
        if (p.getExpiresAt() == null || p.getExpiresAt().isBlank()) {
            p.setExpiresAt(computeExpiry(p.getDate()));
            changed = true;
        }
        if (p.getVerificationCode() == null || p.getVerificationCode().isBlank()) {
            p.setVerificationCode(medicalCryptoService.generateCode("SH-RX"));
            changed = true;
        }
        if (p.getStatus() == null || p.getStatus().isBlank()) {
            p.setStatus("ACTIVE");
            changed = true;
        }
        if (p.getSignatureHash() == null || p.getSignatureHash().isBlank()) {
            p.setSignatureHash(medicalCryptoService.signPrescription(p));
            changed = true;
        }
        if (changed) {
            prescriptionRepository.save(p);
        }
    }

    private void applyCryptographicSeal(Prescription p) {
        if (p.getExpiresAt() == null || p.getExpiresAt().isBlank()) {
            p.setExpiresAt(computeExpiry(p.getDate()));
        }
        if (p.getVerificationCode() == null || p.getVerificationCode().isBlank()) {
            p.setVerificationCode(medicalCryptoService.generateCode("SH-RX"));
        }
        if (p.getStatus() == null || p.getStatus().isBlank()) {
            p.setStatus("ACTIVE");
        }
        p.setSignatureHash(medicalCryptoService.signPrescription(p));
    }

    private String computeExpiry(String issueDate) {
        try {
            return LocalDate.parse(issueDate).plusDays(30).toString();
        } catch (Exception e) {
            return LocalDate.now().plusDays(30).toString();
        }
    }
}
