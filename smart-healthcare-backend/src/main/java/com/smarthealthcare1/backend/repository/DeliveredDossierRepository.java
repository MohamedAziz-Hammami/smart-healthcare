package com.smarthealthcare1.backend.repository;

import com.smarthealthcare1.backend.model.DeliveredDossier;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface DeliveredDossierRepository extends MongoRepository<DeliveredDossier, String> {
    List<DeliveredDossier> findByToMedecinIdOrderByDeliveredAtDesc(String toMedecinId);
    List<DeliveredDossier> findByFromMedecinIdOrderByDeliveredAtDesc(String fromMedecinId);
}
