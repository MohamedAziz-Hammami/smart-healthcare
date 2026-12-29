package com.smarthealthcare1.backend.repository;

import com.smarthealthcare1.backend.model.ConversationReport;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface ConversationReportRepository extends MongoRepository<ConversationReport, String> {
    List<ConversationReport> findAllByOrderByCreatedAtDesc();
    long countByStatus(String status);
}
