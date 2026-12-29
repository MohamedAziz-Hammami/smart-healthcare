package com.smarthealthcare1.backend.repository;

import com.smarthealthcare1.backend.model.HealthPassport;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface HealthPassportRepository extends MongoRepository<HealthPassport, String> {
    Optional<HealthPassport> findByPatientId(String patientId);
    Optional<HealthPassport> findByPassportCode(String passportCode);
}
