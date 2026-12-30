package com.smarthealthcare1.backend.controller;

import com.smarthealthcare1.backend.model.DossierMedical;
import com.smarthealthcare1.backend.model.MedicalScanFile;
import com.smarthealthcare1.backend.repository.DossierMedicalRepository;
import com.smarthealthcare1.backend.repository.MedicalScanFileRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/dossier-medical")
@CrossOrigin(originPatterns = "*")
public class DossierMedicalController {

    @Autowired
    private DossierMedicalRepository dossierMedicalRepository;

    @Autowired
    private MedicalScanFileRepository medicalScanFileRepository;

    @GetMapping("/patient/{patientId}")
    public ResponseEntity<DossierMedical> getByPatient(@PathVariable String patientId) {
        Optional<DossierMedical> dossier = dossierMedicalRepository.findByPatientId(patientId);
        return dossier.map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PutMapping("/patient/{patientId}")
    public ResponseEntity<DossierMedical> updateByPatient(
            @PathVariable String patientId,
            @RequestBody DossierMedical updated) {

        Optional<DossierMedical> existing = dossierMedicalRepository.findByPatientId(patientId);
        DossierMedical dossier = existing.orElse(new DossierMedical());

        if (dossier.getPatientId() == null) {
            dossier.setPatientId(patientId);
            dossier.setDateCreation(LocalDate.now().toString());
        }

        if (updated.getPatientNom() != null) dossier.setPatientNom(updated.getPatientNom());
        dossier.setGroupeSanguin(updated.getGroupeSanguin());
        dossier.setAllergies(updated.getAllergies());
        dossier.setAntecedents(updated.getAntecedents());
        dossier.setTraitementActuel(updated.getTraitementActuel());
        dossier.setAutresInformations(updated.getAutresInformations());
        if (updated.getLastUpdatedById() != null) dossier.setLastUpdatedById(updated.getLastUpdatedById());
        if (updated.getLastUpdatedByNom() != null) dossier.setLastUpdatedByNom(updated.getLastUpdatedByNom());
        if (dossier.getImagesMedicales() == null) dossier.setImagesMedicales(new ArrayList<>());
        if (dossier.getMesuresIoT() == null) dossier.setMesuresIoT(new ArrayList<>());
        dossier.setDateMiseAJour(LocalDate.now().toString());

        DossierMedical saved = dossierMedicalRepository.save(dossier);
        return ResponseEntity.ok(saved);
    }

    @PostMapping("/patient/{patientId}/images")
    public ResponseEntity<?> uploadMedicalScan(
            @PathVariable String patientId,
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "titre", required = false) String titre,
            @RequestParam(value = "typeExamen", required = false) String typeExamen,
            @RequestParam(value = "notes", required = false) String notes,
            @RequestParam(value = "patientNom", required = false) String patientNom,
            @RequestParam(value = "uploadedById", required = false) String uploadedById,
            @RequestParam(value = "uploadedByNom", required = false) String uploadedByNom
    ) {
        try {
            if (file == null || file.isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("message", "Fichier image ou scan requis."));
            }
            if (file.getSize() > 8L * 1024L * 1024L) {
                return ResponseEntity.badRequest().body(Map.of("message", "Taille maximale autorisée : 8 Mo."));
            }

            String ct = file.getContentType() != null ? file.getContentType().toLowerCase() : "";
            String orig = file.getOriginalFilename() != null ? file.getOriginalFilename() : "scanner.png";
            String lower = orig.toLowerCase();
            if (!ct.startsWith("image/") && !"application/pdf".equals(ct)) {
                if (lower.endsWith(".png")) ct = "image/png";
                else if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) ct = "image/jpeg";
                else if (lower.endsWith(".webp")) ct = "image/webp";
                else if (lower.endsWith(".pdf")) ct = "application/pdf";
                else return ResponseEntity.badRequest().body(Map.of("message", "Format autorisé : JPG, PNG, WEBP ou PDF."));
            }

            MedicalScanFile scan = new MedicalScanFile();
            scan.setPatientId(patientId);
            scan.setFileName(orig);
            scan.setContentType(ct);
            scan.setSize(file.getSize());
            scan.setData(file.getBytes());
            scan.setUploadedAt(LocalDateTime.now().toString());
            MedicalScanFile savedScan = medicalScanFileRepository.save(scan);

            DossierMedical dossier = dossierMedicalRepository.findByPatientId(patientId).orElseGet(() -> {
                DossierMedical d = new DossierMedical();
                d.setPatientId(patientId);
                d.setPatientNom(patientNom);
                d.setDateCreation(LocalDate.now().toString());
                return d;
            });

            if (dossier.getImagesMedicales() == null) {
                dossier.setImagesMedicales(new ArrayList<>());
            }

            DossierMedical.MedicalImageItem item = new DossierMedical.MedicalImageItem();
            item.setId(savedScan.getId());
            item.setTitre(titre != null && !titre.isBlank() ? titre.trim() : orig);
            item.setTypeExamen(typeExamen != null && !typeExamen.isBlank() ? typeExamen.trim() : "Scanner");
            item.setNotes(notes != null ? notes.trim() : "");
            item.setFileName(orig);
            item.setContentType(ct);
            item.setSizeBytes(file.getSize());
            item.setUrl("/api/dossier-medical/images/" + savedScan.getId());
            item.setUploadedById(uploadedById);
            item.setUploadedByNom(uploadedByNom);
            item.setUploadedAt(LocalDateTime.now().toString());

            dossier.getImagesMedicales().add(0, item);
            dossier.setDateMiseAJour(LocalDate.now().toString());
            DossierMedical savedDossier = dossierMedicalRepository.save(dossier);

            return ResponseEntity.ok(savedDossier);
        } catch (Exception ex) {
            return ResponseEntity.status(500).body(Map.of("message", "Erreur lors de l'enregistrement de l'imagerie."));
        }
    }

    @GetMapping("/images/{imageId}")
    public ResponseEntity<byte[]> getMedicalScan(@PathVariable String imageId) {
        Optional<MedicalScanFile> opt = medicalScanFileRepository.findById(imageId);
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        MedicalScanFile f = opt.get();
        MediaType mt = MediaType.APPLICATION_OCTET_STREAM;
        try {
            if (f.getContentType() != null) mt = MediaType.parseMediaType(f.getContentType());
        } catch (Exception ignored) {}
        return ResponseEntity.ok()
                .contentType(mt)
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + (f.getFileName() != null ? f.getFileName().replace("\"", "") : "scan") + "\"")
                .body(f.getData());
    }

    @DeleteMapping("/patient/{patientId}/images/{imageId}")
    public ResponseEntity<DossierMedical> deleteMedicalScan(
            @PathVariable String patientId,
            @PathVariable String imageId) {
        Optional<DossierMedical> opt = dossierMedicalRepository.findByPatientId(patientId);
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        DossierMedical dossier = opt.get();
        if (dossier.getImagesMedicales() != null) {
            dossier.getImagesMedicales().removeIf(img -> imageId.equals(img.getId()));
        }
        dossier.setDateMiseAJour(LocalDate.now().toString());
        DossierMedical saved = dossierMedicalRepository.save(dossier);
        medicalScanFileRepository.deleteById(imageId);
        return ResponseEntity.ok(saved);
    }
}
