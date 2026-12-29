package com.smarthealthcare1.backend.service;

import com.smarthealthcare1.backend.model.Prescription;
import com.smarthealthcare1.backend.model.User;
import com.smarthealthcare1.backend.repository.MedicationDoseLogRepository;
import com.smarthealthcare1.backend.repository.PrescriptionRepository;
import com.smarthealthcare1.backend.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

@Service
public class MedicationSchedulerService {

    @Autowired
    private PrescriptionRepository prescriptionRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private MedicationDoseLogRepository doseLogRepository;

    @Autowired
    private EmailNotificationService emailNotificationService;

    /**
     * Checks active prescriptions every 5 minutes and triggers slot-aligned email & STOMP alerts
     * for medications that have not yet been checked off today.
     */
    @Scheduled(cron = "0 */5 * * * *")
    public void dispatchDueMedicationReminders() {
        String currentSlot = resolveActiveSlotWindow(LocalTime.now());
        if (currentSlot == null) return;

        LocalDate today = LocalDate.now();
        String todayStr = today.toString();

        List<Prescription> all = prescriptionRepository.findAll();
        for (Prescription rx : all) {
            if (!MedicationScheduleParser.coversDate(rx, today)) continue;

            List<MedicationScheduleParser.SlotDef> slots = MedicationScheduleParser.parseSlots(rx.getPosologie());
            MedicationScheduleParser.SlotDef matchingSlot = slots.stream()
                    .filter(s -> s.key().equals(currentSlot))
                    .findFirst()
                    .orElse(null);
            if (matchingSlot == null) continue;

            boolean allLoggedForSlot = rx.getMedicaments().stream().allMatch(med ->
                    doseLogRepository.findByPatientIdAndPrescriptionIdAndMedicamentAndScheduledDateAndDoseSlot(
                            rx.getPatientId(), rx.getId(), med, todayStr, matchingSlot.key()
                    ).isPresent()
            );
            if (allLoggedForSlot) continue;

            User patient = userRepository.findById(rx.getPatientId()).orElse(null);
            if (patient == null || "BANNI".equalsIgnoreCase(patient.getStatut())) continue;

            String dedupKey = rx.getId() + "_" + todayStr + "_" + matchingSlot.key();
            String mealLabel = MedicationScheduleParser.parseMealRelation(rx.getPosologie());
            emailNotificationService.sendMedicationReminderEmail(
                    patient,
                    rx,
                    matchingSlot.label(),
                    matchingSlot.time(),
                    mealLabel,
                    dedupKey
            );
        }
    }

    private String resolveActiveSlotWindow(LocalTime now) {
        int mins = now.getHour() * 60 + now.getMinute();
        if (mins >= 8 * 60 && mins < 11 * 60) return "MATIN";
        if (mins >= 12 * 60 && mins < 15 * 60) return "MIDI";
        if (mins >= 19 * 60 && mins < 21 * 60) return "SOIR";
        if (mins >= 21 * 60 + 30 && mins <= 23 * 60 + 30) return "NUIT";
        return null;
    }
}
