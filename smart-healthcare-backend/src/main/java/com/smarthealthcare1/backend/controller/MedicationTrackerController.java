package com.smarthealthcare1.backend.controller;

import com.smarthealthcare1.backend.model.EmailAlertLog;
import com.smarthealthcare1.backend.model.MedicationDoseLog;
import com.smarthealthcare1.backend.model.Prescription;
import com.smarthealthcare1.backend.model.PrescriptionRenewalRequest;
import com.smarthealthcare1.backend.model.User;
import com.smarthealthcare1.backend.repository.EmailAlertLogRepository;
import com.smarthealthcare1.backend.repository.MedicationDoseLogRepository;
import com.smarthealthcare1.backend.repository.PrescriptionRenewalRequestRepository;
import com.smarthealthcare1.backend.repository.PrescriptionRepository;
import com.smarthealthcare1.backend.repository.UserRepository;
import com.smarthealthcare1.backend.service.EmailNotificationService;
import com.smarthealthcare1.backend.service.MedicalCryptoService;
import com.smarthealthcare1.backend.service.MedicationScheduleParser;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.TextStyle;
import java.util.*;

@RestController
@RequestMapping("/api/medication-tracker")
@CrossOrigin(originPatterns = "*")
public class MedicationTrackerController {

    @Autowired
    private PrescriptionRepository prescriptionRepository;

    @Autowired
    private MedicationDoseLogRepository doseLogRepository;

    @Autowired
    private PrescriptionRenewalRequestRepository renewalRepository;

    @Autowired
    private EmailAlertLogRepository emailAlertLogRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private EmailNotificationService emailNotificationService;

    @Autowired
    private MedicalCryptoService medicalCryptoService;

    @Autowired
    private SimpMessagingTemplate messagingTemplate;

    @GetMapping("/patient/{patientId}/today")
    public ResponseEntity<?> getPatientDashboard(
            @PathVariable String patientId,
            @RequestParam(required = false) String date
    ) {
        LocalDate targetDate = LocalDate.now();
        if (date != null && !date.isBlank()) {
            try {
                targetDate = LocalDate.parse(date);
            } catch (Exception ignored) {}
        }
        String targetDateStr = targetDate.toString();

        List<Prescription> prescriptions = prescriptionRepository.findByPatientIdAndTypeNot(patientId, "draft_suggestion");
        List<MedicationDoseLog> targetLogs = doseLogRepository.findByPatientIdAndScheduledDate(patientId, targetDateStr);
        List<MedicationDoseLog> allLogs = doseLogRepository.findByPatientId(patientId);
        List<PrescriptionRenewalRequest> renewals = renewalRepository.findByPatientIdOrderByCreatedAtDesc(patientId);

        Map<String, MedicationDoseLog> todayLogMap = new HashMap<>();
        for (MedicationDoseLog log : targetLogs) {
            todayLogMap.put(logKey(log.getPrescriptionId(), log.getMedicament(), log.getDoseSlot()), log);
        }

        Map<String, PrescriptionRenewalRequest> latestRenewalByRx = new HashMap<>();
        for (PrescriptionRenewalRequest rr : renewals) {
            latestRenewalByRx.putIfAbsent(rr.getPrescriptionId(), rr);
        }

        List<Map<String, Object>> timeline = new ArrayList<>();
        List<Map<String, Object>> treatments = new ArrayList<>();

        for (Prescription rx : prescriptions) {
            if ("draft_suggestion".equalsIgnoreCase(rx.getType())) continue;
            if ("REVOKED".equalsIgnoreCase(rx.getStatus())) continue;

            LocalDate start = MedicationScheduleParser.parseStartDate(rx);
            int totalDays = MedicationScheduleParser.parseDurationDays(rx.getDuree());
            LocalDate end = start.plusDays(Math.max(1, totalDays) - 1L);
            boolean activeToday = MedicationScheduleParser.coversDate(rx, targetDate);

            long dayIndex = Math.max(1, Math.min(totalDays, targetDate.toEpochDay() - start.toEpochDay() + 1));
            long remainingDays = Math.max(0, end.toEpochDay() - targetDate.toEpochDay());
            int progress = (int) Math.min(100, Math.round((dayIndex * 100.0) / Math.max(1, totalDays)));

            PrescriptionRenewalRequest latestRen = latestRenewalByRx.get(rx.getId());
            if (rx.getMedicaments() != null && !rx.getMedicaments().isEmpty()) {
                Map<String, Object> tr = new LinkedHashMap<>();
                tr.put("prescriptionId", rx.getId());
                tr.put("verificationCode", rx.getVerificationCode());
                tr.put("medecinId", rx.getMedecinId());
                tr.put("medecinNom", rx.getMedecinNom());
                tr.put("medicaments", rx.getMedicaments());
                tr.put("posologie", rx.getPosologie());
                tr.put("duree", rx.getDuree());
                tr.put("startDate", start.toString());
                tr.put("endDate", end.toString());
                tr.put("totalDays", totalDays);
                tr.put("currentDay", activeToday ? dayIndex : totalDays);
                tr.put("remainingDays", remainingDays);
                tr.put("progressPercent", activeToday ? progress : 100);
                tr.put("activeToday", activeToday);
                tr.put("endingSoon", activeToday && remainingDays <= 2);
                tr.put("renewalStatus", latestRen != null ? latestRen.getStatus() : null);
                tr.put("renewalId", latestRen != null ? latestRen.getId() : null);
                tr.put("medecinComment", latestRen != null ? latestRen.getMedecinComment() : null);
                treatments.add(tr);
            }

            if (!activeToday) continue;

            List<MedicationScheduleParser.SlotDef> slots = MedicationScheduleParser.parseSlots(rx.getPosologie());
            String mealLabel = MedicationScheduleParser.parseMealRelation(rx.getPosologie());
            for (MedicationScheduleParser.SlotDef slot : slots) {
                for (String med : rx.getMedicaments()) {
                    MedicationDoseLog log = todayLogMap.get(logKey(rx.getId(), med, slot.key()));
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("prescriptionId", rx.getId());
                    item.put("verificationCode", rx.getVerificationCode());
                    item.put("medecinId", rx.getMedecinId());
                    item.put("medecinNom", rx.getMedecinNom());
                    item.put("medicament", med);
                    item.put("doseSlot", slot.key());
                    item.put("slotLabel", slot.label());
                    item.put("scheduledTime", slot.time());
                    item.put("scheduledDate", targetDateStr);
                    item.put("mealRelation", mealLabel);
                    item.put("posologie", rx.getPosologie());
                    item.put("status", log != null ? log.getStatus() : "PENDING");
                    item.put("takenAt", log != null && log.getTakenAt() != null ? log.getTakenAt().toString() : null);
                    timeline.add(item);
                }
            }
        }

        timeline.sort(Comparator.comparing(m -> String.valueOf(m.get("scheduledTime")) + "|" + String.valueOf(m.get("medicament"))));

        long todayTaken = timeline.stream().filter(t -> "PRIS".equals(t.get("status"))).count();
        long todayMissed = timeline.stream().filter(t -> "OUBLIE".equals(t.get("status"))).count();
        long todayPending = timeline.stream().filter(t -> "PENDING".equals(t.get("status"))).count();
        int todayTotal = timeline.size();
        int todayRate = todayTotal > 0 ? (int) Math.round((todayTaken * 100.0) / todayTotal) : 100;

        // 7-day trend + 14-day adherence rate & streak
        Map<String, List<MedicationDoseLog>> logsByDate = new HashMap<>();
        for (MedicationDoseLog l : allLogs) {
            logsByDate.computeIfAbsent(l.getScheduledDate(), k -> new ArrayList<>()).add(l);
        }

        List<Map<String, Object>> weeklyTrend = new ArrayList<>();
        int totalLogged14 = 0;
        int taken14 = 0;
        for (int i = 6; i >= 0; i--) {
            LocalDate d = targetDate.minusDays(i);
            String ds = d.toString();
            int scheduledForDay = countScheduledForDate(prescriptions, d);
            List<MedicationDoseLog> dLogs = logsByDate.getOrDefault(ds, List.of());
            long dTaken = dLogs.stream().filter(l -> "PRIS".equals(l.getStatus())).count();
            long dMissed = dLogs.stream().filter(l -> "OUBLIE".equals(l.getStatus())).count();
            int denom = Math.max(scheduledForDay, (int) (dTaken + dMissed));
            int rate = denom > 0 ? (int) Math.min(100, Math.round((dTaken * 100.0) / denom)) : 0;

            Map<String, Object> dayObj = new LinkedHashMap<>();
            dayObj.put("date", ds);
            dayObj.put("dayLabel", d.getDayOfWeek().getDisplayName(TextStyle.SHORT, Locale.FRENCH));
            dayObj.put("scheduled", denom);
            dayObj.put("taken", dTaken);
            dayObj.put("missed", dMissed);
            dayObj.put("rate", rate);
            weeklyTrend.add(dayObj);
        }

        for (int i = 0; i < 14; i++) {
            LocalDate d = targetDate.minusDays(i);
            List<MedicationDoseLog> dLogs = logsByDate.getOrDefault(d.toString(), List.of());
            for (MedicationDoseLog l : dLogs) {
                totalLogged14++;
                if ("PRIS".equals(l.getStatus())) taken14++;
            }
        }
        int adherenceRate = totalLogged14 > 0 ? (int) Math.round((taken14 * 100.0) / totalLogged14) : (todayTotal > 0 ? todayRate : 100);

        int streakDays = 0;
        for (int i = 0; i < 30; i++) {
            LocalDate d = targetDate.minusDays(i);
            List<MedicationDoseLog> dLogs = logsByDate.getOrDefault(d.toString(), List.of());
            long dTaken = dLogs.stream().filter(l -> "PRIS".equals(l.getStatus())).count();
            long dMissed = dLogs.stream().filter(l -> "OUBLIE".equals(l.getStatus())).count();
            if (i == 0 && dTaken == 0 && dMissed == 0) {
                continue; // Today hasn't finished yet
            }
            if (dTaken > 0 && dMissed == 0) {
                streakDays++;
            } else {
                break;
            }
        }

        List<EmailAlertLog> emails = emailAlertLogRepository.findByRecipientUserIdOrderByCreatedAtDesc(patientId);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("date", targetDateStr);
        res.put("timeline", timeline);
        res.put("treatments", treatments);
        res.put("todayTotal", todayTotal);
        res.put("todayTaken", todayTaken);
        res.put("todayMissed", todayMissed);
        res.put("todayPending", todayPending);
        res.put("todayRate", todayRate);
        res.put("adherenceRate", adherenceRate);
        res.put("streakDays", streakDays);
        res.put("weeklyTrend", weeklyTrend);
        res.put("emailCount", emails.size());
        return ResponseEntity.ok(res);
    }

    @PostMapping("/dose")
    public ResponseEntity<?> logDose(@RequestBody Map<String, String> body) {
        String patientId = body.get("patientId");
        String prescriptionId = body.get("prescriptionId");
        String medicament = body.get("medicament");
        String doseSlot = body.get("doseSlot");
        String scheduledDate = body.getOrDefault("scheduledDate", LocalDate.now().toString());
        String status = body.getOrDefault("status", "PRIS").toUpperCase();

        if (patientId == null || prescriptionId == null || medicament == null || doseSlot == null) {
            return ResponseEntity.badRequest().body(Map.of("message", "Paramètres incomplets."));
        }
        if (!"PRIS".equals(status) && !"OUBLIE".equals(status)) {
            return ResponseEntity.badRequest().body(Map.of("message", "Statut invalide."));
        }

        Prescription rx = prescriptionRepository.findById(prescriptionId).orElse(null);

        MedicationDoseLog log = doseLogRepository
                .findByPatientIdAndPrescriptionIdAndMedicamentAndScheduledDateAndDoseSlot(
                        patientId, prescriptionId, medicament, scheduledDate, doseSlot)
                .orElseGet(MedicationDoseLog::new);

        log.setPatientId(patientId);
        log.setPrescriptionId(prescriptionId);
        log.setMedecinId(rx != null ? rx.getMedecinId() : null);
        log.setMedecinNom(rx != null ? rx.getMedecinNom() : null);
        log.setMedicament(medicament);
        log.setDoseSlot(doseSlot);
        log.setScheduledDate(scheduledDate);
        log.setScheduledTime(slotToTime(doseSlot));
        log.setMealRelation(rx != null ? MedicationScheduleParser.parseMealRelation(rx.getPosologie()) : "");
        log.setStatus(status);
        log.setTakenAt(LocalDateTime.now());
        doseLogRepository.save(log);

        return getPatientDashboard(patientId, scheduledDate);
    }

    @PostMapping("/patient/{patientId}/send-reminder")
    public ResponseEntity<?> triggerManualReminder(
            @PathVariable String patientId,
            @RequestBody(required = false) Map<String, String> body
    ) {
        User patient = userRepository.findById(patientId).orElse(null);
        if (patient == null) {
            return ResponseEntity.notFound().build();
        }
        String reqRxId = body != null ? body.get("prescriptionId") : null;
        String slot = body != null && body.get("slotLabel") != null ? body.get("slotLabel") : "Prochaine prise";

        List<Prescription> prescriptions = prescriptionRepository.findByPatientIdAndTypeNot(patientId, "draft_suggestion");
        Prescription target = null;
        if (reqRxId != null && !reqRxId.isBlank()) {
            target = prescriptions.stream().filter(p -> reqRxId.equals(p.getId())).findFirst().orElse(null);
        }
        if (target == null) {
            LocalDate today = LocalDate.now();
            target = prescriptions.stream()
                    .filter(p -> MedicationScheduleParser.coversDate(p, today))
                    .findFirst()
                    .orElse(prescriptions.stream()
                            .filter(p -> p.getMedicaments() != null && !p.getMedicaments().isEmpty())
                            .findFirst()
                            .orElse(null));
        }

        if (target == null) {
            return ResponseEntity.badRequest().body(Map.of("message", "Aucune ordonnance active avec médicaments trouvée."));
        }

        List<MedicationScheduleParser.SlotDef> slots = MedicationScheduleParser.parseSlots(target.getPosologie());
        MedicationScheduleParser.SlotDef firstSlot = !slots.isEmpty()
                ? slots.get(0)
                : new MedicationScheduleParser.SlotDef("MATIN", slot, "08:00");

        EmailAlertLog email = emailNotificationService.sendMedicationReminderEmail(
                patient,
                target,
                firstSlot.label(),
                firstSlot.time(),
                MedicationScheduleParser.parseMealRelation(target.getPosologie()),
                null
        );

        return ResponseEntity.ok(Map.of(
                "ok", true,
                "email", email,
                "message", "Alerte e-mail & notification temps réel envoyées à " + patient.getEmail()
        ));
    }

    @GetMapping("/patient/{patientId}/emails")
    public List<EmailAlertLog> getPatientEmails(@PathVariable String patientId) {
        return emailAlertLogRepository.findByRecipientUserIdOrderByCreatedAtDesc(patientId);
    }

    @PostMapping("/renewals")
    public ResponseEntity<?> requestRenewal(@RequestBody Map<String, String> body) {
        String prescriptionId = body.get("prescriptionId");
        String patientNote = body.getOrDefault("note", "");
        if (prescriptionId == null || prescriptionId.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("message", "prescriptionId requis."));
        }

        Prescription rx = prescriptionRepository.findById(prescriptionId).orElse(null);
        if (rx == null) {
            return ResponseEntity.notFound().build();
        }

        List<PrescriptionRenewalRequest> existing = renewalRepository.findByPrescriptionIdOrderByCreatedAtDesc(prescriptionId);
        if (!existing.isEmpty() && "EN_ATTENTE".equals(existing.get(0).getStatus())) {
            return ResponseEntity.ok(existing.get(0));
        }

        User patient = userRepository.findById(rx.getPatientId()).orElse(null);
        User medecin = userRepository.findById(rx.getMedecinId()).orElse(null);

        PrescriptionRenewalRequest req = new PrescriptionRenewalRequest();
        req.setPrescriptionId(rx.getId());
        req.setVerificationCode(rx.getVerificationCode());
        req.setPatientId(rx.getPatientId());
        req.setPatientNom(patient != null ? patient.getNom() : rx.getPatientNom());
        req.setMedecinId(rx.getMedecinId());
        req.setMedecinNom(medecin != null ? medecin.getNom() : rx.getMedecinNom());
        req.setMedicaments(rx.getMedicaments());
        req.setPosologie(rx.getPosologie());
        req.setDuree(rx.getDuree());
        req.setPatientNote(patientNote);
        req.setStatus("EN_ATTENTE");
        PrescriptionRenewalRequest saved = renewalRepository.save(req);

        if (medecin != null) {
            emailNotificationService.sendRenewalEmail(
                    medecin,
                    "Demande de renouvellement d'ordonnance — " + saved.getPatientNom(),
                    "Demande de renouvellement en 1 clic",
                    saved.getPatientNom() + " demande le renouvellement de son ordonnance (" + safe(rx.getVerificationCode()) + ").",
                    rx.getMedicaments(),
                    rx.getVerificationCode(),
                    "RENEWAL_REQUEST",
                    "Renouvellement demandé par " + saved.getPatientNom()
            );

            messagingTemplate.convertAndSend("/topic/user." + medecin.getId() + ".inbox", Map.of(
                    "event", "RENEWAL_REQUEST",
                    "renewalId", saved.getId(),
                    "patientNom", saved.getPatientNom(),
                    "prescriptionId", rx.getId()
            ));
        }

        return ResponseEntity.ok(saved);
    }

    @GetMapping("/renewals/patient/{patientId}")
    public List<PrescriptionRenewalRequest> getRenewalsForPatient(@PathVariable String patientId) {
        return renewalRepository.findByPatientIdOrderByCreatedAtDesc(patientId);
    }

    @GetMapping("/renewals/medecin/{medecinId}")
    public List<PrescriptionRenewalRequest> getRenewalsForMedecin(@PathVariable String medecinId) {
        return renewalRepository.findByMedecinIdOrderByCreatedAtDesc(medecinId);
    }

    @PostMapping("/renewals/{id}/approve")
    public ResponseEntity<?> approveRenewal(
            @PathVariable String id,
            @RequestBody(required = false) Map<String, String> body
    ) {
        PrescriptionRenewalRequest req = renewalRepository.findById(id).orElse(null);
        if (req == null) return ResponseEntity.notFound().build();

        Prescription orig = prescriptionRepository.findById(req.getPrescriptionId()).orElse(null);
        if (orig == null) return ResponseEntity.notFound().build();

        Prescription renewed = new Prescription();
        renewed.setMedecinId(orig.getMedecinId());
        renewed.setMedecinNom(orig.getMedecinNom());
        renewed.setPatientId(orig.getPatientId());
        renewed.setPatientNom(orig.getPatientNom());
        renewed.setRdvId(orig.getRdvId());
        renewed.setType("sent");
        renewed.setTitre(orig.getTitre() != null ? orig.getTitre() : "Renouvellement d'ordonnance");
        renewed.setMedicaments(orig.getMedicaments());
        renewed.setPosologie(orig.getPosologie());
        renewed.setDuree(orig.getDuree());
        renewed.setNotes(orig.getNotes());
        renewed.setMedecinSignature(orig.getMedecinSignature());
        LocalDate today = LocalDate.now();
        renewed.setDate(today.toString());
        int durDays = MedicationScheduleParser.parseDurationDays(orig.getDuree());
        renewed.setExpiresAt(today.plusDays(Math.max(30, durDays)).toString());
        renewed.setVerificationCode(medicalCryptoService.generateCode("SH-RX"));
        renewed.setStatus("ACTIVE");
        renewed.setSignatureHash(medicalCryptoService.signPrescription(renewed));
        Prescription savedRx = prescriptionRepository.save(renewed);

        req.setStatus("APPROUVE");
        req.setNewPrescriptionId(savedRx.getId());
        req.setNewVerificationCode(savedRx.getVerificationCode());
        req.setMedecinComment(body != null ? body.getOrDefault("comment", "Renouvellement approuvé.") : "Renouvellement approuvé.");
        req.setProcessedAt(LocalDateTime.now());
        renewalRepository.save(req);

        userRepository.findById(req.getPatientId()).ifPresent(patient ->
                emailNotificationService.sendRenewalEmail(
                        patient,
                        "Ordonnance renouvelée — Nouveau QR " + savedRx.getVerificationCode(),
                        "Votre ordonnance a été renouvelée",
                        "Dr. " + safe(req.getMedecinNom()).replaceFirst("(?i)^Dr\\.\\s*", "") + " a renouvelé votre prescription. Votre nouveau planning quotidien et code QR sont actifs.",
                        savedRx.getMedicaments(),
                        savedRx.getVerificationCode(),
                        "RENEWAL_DECISION",
                        "Renouvellement approuvé par Dr. " + safe(req.getMedecinNom()).replaceFirst("(?i)^Dr\\.\\s*", "")
                )
        );

        return ResponseEntity.ok(Map.of("renewal", req, "prescription", savedRx));
    }

    @PostMapping("/renewals/{id}/reject")
    public ResponseEntity<?> rejectRenewal(
            @PathVariable String id,
            @RequestBody(required = false) Map<String, String> body
    ) {
        PrescriptionRenewalRequest req = renewalRepository.findById(id).orElse(null);
        if (req == null) return ResponseEntity.notFound().build();

        String comment = body != null ? body.getOrDefault("comment", "Une consultation de suivi est requise avant renouvellement.") : "Une consultation de suivi est requise.";
        req.setStatus("REFUSE");
        req.setMedecinComment(comment);
        req.setProcessedAt(LocalDateTime.now());
        renewalRepository.save(req);

        userRepository.findById(req.getPatientId()).ifPresent(patient ->
                emailNotificationService.sendRenewalEmail(
                        patient,
                        "Mise à jour de votre demande de renouvellement",
                        "Renouvellement non accordé directement",
                        "Dr. " + safe(req.getMedecinNom()).replaceFirst("(?i)^Dr\\.\\s*", "") + " recommande : " + comment,
                        req.getMedicaments(),
                        req.getVerificationCode(),
                        "RENEWAL_DECISION",
                        "Réponse renouvellement Dr. " + safe(req.getMedecinNom()).replaceFirst("(?i)^Dr\\.\\s*", "")
                )
        );

        return ResponseEntity.ok(req);
    }

    private int countScheduledForDate(List<Prescription> prescriptions, LocalDate d) {
        int count = 0;
        for (Prescription rx : prescriptions) {
            if (MedicationScheduleParser.coversDate(rx, d)) {
                int slots = MedicationScheduleParser.parseSlots(rx.getPosologie()).size();
                int meds = rx.getMedicaments() != null ? rx.getMedicaments().size() : 0;
                count += slots * meds;
            }
        }
        return count;
    }

    private String logKey(String rxId, String med, String slot) {
        return rxId + "|" + med + "|" + slot;
    }

    private String slotToTime(String slot) {
        return switch (slot) {
            case "MIDI" -> "12:30";
            case "SOIR" -> "19:30";
            case "NUIT" -> "22:00";
            default -> "08:00";
        };
    }

    private String safe(String v) {
        return v == null ? "" : v;
    }
}
