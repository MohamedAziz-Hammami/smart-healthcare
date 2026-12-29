package com.smarthealthcare1.backend.repository;

import com.smarthealthcare1.backend.model.DiplomaFile;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface DiplomaFileRepository extends MongoRepository<DiplomaFile, String> {
}
