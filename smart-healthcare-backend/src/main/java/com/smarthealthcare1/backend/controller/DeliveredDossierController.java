package com.smarthealthcare1.backend.controller;

import com.smarthealthcare1.backend.model.DeliveredDossier;
import com.smarthealthcare1.backend.model.DossierMedical;
import com.smarthealthcare1.backend.model.Notification;
import com.smarthealthcare1.backend.model.User;
import com.smarthealthcare1.backend.repository.DeliveredDossierRepository;
import com.smarthealthcare1.backend.repository.DossierMedicalRepository;
import com.smarthealthcare1.backend.repository.NotificationRepository;
import com.smarthealthcare1.backend.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.*;

@RestController
@RequestMapping("/api/delivered-dossiers")
@CrossOrigin(originPatterns = "*")
public class DeliveredDossierController {

    @Autowired
    private DeliveredDossierRepository deliveredDossierRepository;

    @Autowired
    private DossierMedicalRepository dossierMedicalRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private NotificationRepository notificationRepository;

    @Autowired
    private SimpMessagingTemplate messagingTemplate;

    @PostMapping
    public ResponseEntity<?> deliverDossier(@RequestBody Map<String, Object> body) {
        String patientId = body.get("patientId") != null ? String.valueOf(body.get("patientId")) : "";
        String fromMedecinId = body.get("fromMedecinId") != null ? String.valueOf(body.get("fromMedecinId")) : "";
        String toMedecinId = body.get("toMedecinId") != null ? String.valueOf(body.get("toMedecinId")) : "";

        if (patientId.isBlank() || fromMedecinId.isBlank() || toMedecinId.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Patient, médecin expéditeur et destinataire requis."));
        }
        if (fromMedecinId.equals(toMedecinId)) {
            return ResponseEntity.badRequest().body(Map.of("message", "Veuillez choisir un confrère différent."));
        }

        User patient = userRepository.findById(patientId).orElse(null);
        User fromDoc = userRepository.findById(fromMedecinId).orElse(null);
        User toDoc = userRepository.findById(toMedecinId).orElse(null);
        if (fromDoc == null || toDoc == null) {
            return ResponseEntity.status(404).body(Map.of("message", "Médecin expéditeur ou destinataire introuvable."));
        }

        DossierMedical dossier = dossierMedicalRepository.findByPatientId(patientId).orElse(null);
        String bodyPatientNom = body.get("patientNom") != null ? String.valueOf(body.get("patientNom")).trim() : "";
        String resolvedPatientNom = (patient != null && patient.getNom() != null && !patient.getNom().isBlank())
                ? patient.getNom()
                : (dossier != null && dossier.getPatientNom() != null && !dossier.getPatientNom().isBlank()
                    ? dossier.getPatientNom()
                    : (!bodyPatientNom.isBlank() ? bodyPatientNom : "Patient"));

        DeliveredDossier dd = new DeliveredDossier();
        dd.setPatientId(patient != null ? patient.getId() : patientId);
        dd.setPatientNom(resolvedPatientNom);
        dd.setPatientEmail(patient != null ? patient.getEmail() : null);
        dd.setPatientTelephone(patient != null ? patient.getTelephone() : null);

        if (dossier != null) {
            dd.setGroupeSanguin(dossier.getGroupeSanguin());
            dd.setAllergies(dossier.getAllergies());
            dd.setAntecedents(dossier.getAntecedents());
            dd.setTraitementActuel(dossier.getTraitementActuel());
            dd.setAutresInformations(dossier.getAutresInformations());
            if (dossier.getImagesMedicales() != null) {
                dd.setImagesMedicales(new ArrayList<>(dossier.getImagesMedicales()));
            }
        } else if (patient != null) {
            dd.setGroupeSanguin(patient.getGroupeSanguin());
        }

        dd.setFromMedecinId(fromDoc.getId());
        dd.setFromMedecinNom(fromDoc.getNom());
        dd.setFromMedecinSpecialite(fromDoc.getSpecialite() != null ? fromDoc.getSpecialite() : "Médecine Générale");
        String explicitSig = body.get("fromMedecinSignature") != null ? String.valueOf(body.get("fromMedecinSignature")) : "";
        dd.setFromMedecinSignature(!explicitSig.isBlank() ? explicitSig : fromDoc.getSignatureData());

        dd.setToMedecinId(toDoc.getId());
        dd.setToMedecinNom(toDoc.getNom());
        dd.setToMedecinSpecialite(toDoc.getSpecialite() != null ? toDoc.getSpecialite() : "Médecine Générale");

        String motif = body.get("motifTransfert") != null ? String.valueOf(body.get("motifTransfert")).trim() : "";
        String notes = body.get("notesCliniques") != null ? String.valueOf(body.get("notesCliniques")).trim() : "";
        String urgence = body.get("urgence") != null ? String.valueOf(body.get("urgence")).trim().toUpperCase() : "STANDARD";

        dd.setMotifTransfert(!motif.isBlank() ? motif : "Avis confraternel / Transfert dossier médical");
        dd.setNotesCliniques(notes);
        dd.setUrgence(urgence);
        dd.setLu(false);
        dd.setDeliveredAt(LocalDateTime.now().toString());

        DeliveredDossier saved = deliveredDossierRepository.save(dd);

        Notification notif = new Notification();
        notif.setUserId(toDoc.getId());
        notif.setTitre("Dossier patient livré : " + resolvedPatientNom);
        notif.setMessage("Dr. " + fromDoc.getNom() + " vous a transmis le dossier médical de " + resolvedPatientNom
                + " (" + dd.getMotifTransfert() + ").");
        notif.setType("DOSSIER_LIVRE");
        notificationRepository.save(notif);

        messagingTemplate.convertAndSend("/topic/user." + toDoc.getId() + ".inbox", Map.of(
                "event", "DOSSIER_LIVRE",
                "deliveredDossierId", saved.getId(),
                "patientNom", resolvedPatientNom,
                "fromMedecinNom", fromDoc.getNom()
        ));

        return ResponseEntity.ok(saved);
    }

    @GetMapping("/received/{medecinId}")
    public List<DeliveredDossier> getReceived(@PathVariable String medecinId) {
        return deliveredDossierRepository.findByToMedecinIdOrderByDeliveredAtDesc(medecinId);
    }

    @GetMapping("/sent/{medecinId}")
    public List<DeliveredDossier> getSent(@PathVariable String medecinId) {
        return deliveredDossierRepository.findByFromMedecinIdOrderByDeliveredAtDesc(medecinId);
    }

    @PutMapping("/{id}/read")
    public ResponseEntity<DeliveredDossier> markRead(@PathVariable String id) {
        Optional<DeliveredDossier> opt = deliveredDossierRepository.findById(id);
        if (opt.isEmpty()) return ResponseEntity.notFound().build();
        DeliveredDossier dd = opt.get();
        if (!dd.isLu()) {
            dd.setLu(true);
            dd.setReadAt(LocalDateTime.now().toString());
            dd = deliveredDossierRepository.save(dd);
        }
        return ResponseEntity.ok(dd);
    }
}
