package com.smarthealthcare1.backend.repository;

import com.smarthealthcare1.backend.model.MedicalScanFile;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface MedicalScanFileRepository extends MongoRepository<MedicalScanFile, String> {
}
