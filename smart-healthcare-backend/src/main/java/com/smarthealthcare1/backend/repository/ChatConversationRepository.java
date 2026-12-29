package com.smarthealthcare1.backend.repository;

import com.smarthealthcare1.backend.model.ChatConversation;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;
import java.util.Optional;

public interface ChatConversationRepository extends MongoRepository<ChatConversation, String> {
    Optional<ChatConversation> findByPatientIdAndMedecinId(String patientId, String medecinId);
    List<ChatConversation> findByPatientIdOrderByLastMessageAtDesc(String patientId);
    List<ChatConversation> findByMedecinIdOrderByLastMessageAtDesc(String medecinId);
}
