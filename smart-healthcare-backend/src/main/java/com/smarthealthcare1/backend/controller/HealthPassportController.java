package com.smarthealthcare1.backend.controller;

import com.smarthealthcare1.backend.model.DossierMedical;
import com.smarthealthcare1.backend.model.HealthPassport;
import com.smarthealthcare1.backend.model.Prescription;
import com.smarthealthcare1.backend.model.User;
import com.smarthealthcare1.backend.repository.DossierMedicalRepository;
import com.smarthealthcare1.backend.repository.HealthPassportRepository;
import com.smarthealthcare1.backend.repository.PrescriptionRepository;
import com.smarthealthcare1.backend.repository.UserRepository;
import com.smarthealthcare1.backend.service.MedicalCryptoService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/passport")
@CrossOrigin(originPatterns = "*")
public class HealthPassportController {

    @Autowired
    private HealthPassportRepository healthPassportRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private DossierMedicalRepository dossierMedicalRepository;

    @Autowired
    private PrescriptionRepository prescriptionRepository;

    @Autowired
    private MedicalCryptoService medicalCryptoService;

    @GetMapping("/patient/{patientId}")
    public ResponseEntity<Map<String, Object>> getPatientPassport(@PathVariable String patientId) {
        HealthPassport passport = getOrCreatePassport(patientId);
        return ResponseEntity.ok(buildPassportResponse(patientId, passport));
    }

    @PutMapping("/patient/{patientId}")
    public ResponseEntity<Map<String, Object>> updatePatientPassport(
            @PathVariable String patientId,
            @RequestBody HealthPassport payload) {

        HealthPassport passport = getOrCreatePassport(patientId);
        passport.setEmergencyContactName(payload.getEmergencyContactName());
        passport.setEmergencyContactPhone(payload.getEmergencyContactPhone());
        passport.setShareBloodGroup(payload.isShareBloodGroup());
        passport.setShareAllergies(payload.isShareAllergies());
        passport.setShareConditions(payload.isShareConditions());
        passport.setShareMedications(payload.isShareMedications());
        passport.setShareEmergencyContact(payload.isShareEmergencyContact());
        passport.setUpdatedAt(LocalDateTime.now().toString());
        passport.setSignatureHash(medicalCryptoService.signPassport(passport));

        HealthPassport saved = healthPassportRepository.save(passport);
        return ResponseEntity.ok(buildPassportResponse(patientId, saved));
    }

    @PostMapping("/patient/{patientId}/rotate")
    public ResponseEntity<Map<String, Object>> rotatePassportToken(@PathVariable String patientId) {
        HealthPassport passport = getOrCreatePassport(patientId);
        passport.setPassportCode(medicalCryptoService.generateCode("SH-ID"));
        passport.setIssuedAt(LocalDate.now().toString());
        passport.setUpdatedAt(LocalDateTime.now().toString());
        passport.setActive(true);
        passport.setSignatureHash(medicalCryptoService.signPassport(passport));

        HealthPassport saved = healthPassportRepository.save(passport);
        return ResponseEntity.ok(buildPassportResponse(patientId, saved));
    }

    @PostMapping("/patient/{patientId}/toggle-active")
    public ResponseEntity<Map<String, Object>> togglePassportActive(@PathVariable String patientId) {
        HealthPassport passport = getOrCreatePassport(patientId);
        passport.setActive(!passport.isActive());
        passport.setUpdatedAt(LocalDateTime.now().toString());
        passport.setSignatureHash(medicalCryptoService.signPassport(passport));

        HealthPassport saved = healthPassportRepository.save(passport);
        return ResponseEntity.ok(buildPassportResponse(patientId, saved));
    }

    private HealthPassport getOrCreatePassport(String patientId) {
        return healthPassportRepository.findByPatientId(patientId).orElseGet(() -> {
            HealthPassport hp = new HealthPassport();
            hp.setPatientId(patientId);
            hp.setPassportCode(medicalCryptoService.generateCode("SH-ID"));
            hp.setIssuedAt(LocalDate.now().toString());
            hp.setUpdatedAt(LocalDateTime.now().toString());
            hp.setActive(true);
            hp.setSignatureHash(medicalCryptoService.signPassport(hp));
            return healthPassportRepository.save(hp);
        });
    }

    private Map<String, Object> buildPassportResponse(String patientId, HealthPassport passport) {
        User user = userRepository.findById(patientId).orElse(null);
        DossierMedical dossier = dossierMedicalRepository.findByPatientId(patientId).orElse(null);
        List<Prescription> rxList = prescriptionRepository.findByPatientIdAndTypeNot(patientId, "draft_suggestion");

        long activeRxCount = rxList.stream()
                .filter(p -> p.getStatus() == null || "ACTIVE".equalsIgnoreCase(p.getStatus()))
                .count();

        String bloodGroup = dossier != null && dossier.getGroupeSanguin() != null && !dossier.getGroupeSanguin().isBlank()
                ? dossier.getGroupeSanguin()
                : (user != null ? user.getGroupeSanguin() : null);

        Map<String, Object> profile = new LinkedHashMap<>();
        profile.put("id", patientId);
        profile.put("nom", user != null ? user.getNom() : (dossier != null ? dossier.getPatientNom() : "Patient"));
        profile.put("dateNaissance", user != null ? user.getDateNaissance() : null);
        profile.put("sexe", user != null ? user.getSexe() : null);
        profile.put("telephone", user != null ? user.getTelephone() : null);
        profile.put("adresse", user != null ? user.getAdresse() : null);
        profile.put("groupeSanguin", bloodGroup);

        Map<String, Object> dossierMap = new LinkedHashMap<>();
        dossierMap.put("groupeSanguin", bloodGroup);
        dossierMap.put("allergies", dossier != null ? dossier.getAllergies() : null);
        dossierMap.put("antecedents", dossier != null ? dossier.getAntecedents() : null);
        dossierMap.put("traitementActuel", dossier != null ? dossier.getTraitementActuel() : null);
        dossierMap.put("dateMiseAJour", dossier != null ? dossier.getDateMiseAJour() : null);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("passport", passport);
        response.put("profile", profile);
        response.put("dossier", dossierMap);
        response.put("activePrescriptionsCount", activeRxCount);
        response.put("totalPrescriptionsCount", rxList.size());
        return response;
    }
}
