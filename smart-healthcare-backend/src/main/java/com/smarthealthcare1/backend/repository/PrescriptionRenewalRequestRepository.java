package com.smarthealthcare1.backend.repository;

import com.smarthealthcare1.backend.model.PrescriptionRenewalRequest;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface PrescriptionRenewalRequestRepository extends MongoRepository<PrescriptionRenewalRequest, String> {
    List<PrescriptionRenewalRequest> findByPatientIdOrderByCreatedAtDesc(String patientId);
    List<PrescriptionRenewalRequest> findByMedecinIdOrderByCreatedAtDesc(String medecinId);
    List<PrescriptionRenewalRequest> findByPrescriptionIdOrderByCreatedAtDesc(String prescriptionId);
}
