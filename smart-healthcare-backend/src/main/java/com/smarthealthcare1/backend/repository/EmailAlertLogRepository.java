package com.smarthealthcare1.backend.repository;

import com.smarthealthcare1.backend.model.EmailAlertLog;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface EmailAlertLogRepository extends MongoRepository<EmailAlertLog, String> {
    List<EmailAlertLog> findByRecipientUserIdOrderByCreatedAtDesc(String recipientUserId);
    boolean existsByDedupKey(String dedupKey);
}
