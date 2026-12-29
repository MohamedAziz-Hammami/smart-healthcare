package com.smarthealthcare1.backend.repository;

import com.smarthealthcare1.backend.model.ChatAttachment;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface ChatAttachmentRepository extends MongoRepository<ChatAttachment, String> {
}
