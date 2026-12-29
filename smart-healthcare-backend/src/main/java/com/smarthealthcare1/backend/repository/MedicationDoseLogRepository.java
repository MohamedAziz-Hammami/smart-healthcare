package com.smarthealthcare1.backend.repository;

import com.smarthealthcare1.backend.model.MedicationDoseLog;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;
import java.util.Optional;

public interface MedicationDoseLogRepository extends MongoRepository<MedicationDoseLog, String> {
    List<MedicationDoseLog> findByPatientId(String patientId);
    List<MedicationDoseLog> findByPatientIdAndScheduledDate(String patientId, String scheduledDate);
    Optional<MedicationDoseLog> findByPatientIdAndPrescriptionIdAndMedicamentAndScheduledDateAndDoseSlot(
            String patientId,
            String prescriptionId,
            String medicament,
            String scheduledDate,
            String doseSlot
    );
}
