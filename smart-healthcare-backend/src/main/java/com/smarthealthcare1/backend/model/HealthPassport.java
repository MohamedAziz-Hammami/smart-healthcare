package com.smarthealthcare1.backend.model;

import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Data
@Document(collection = "health_passports")
public class HealthPassport {

    @Id
    private String id;

    private String patientId;
    private String passportCode;
    private String signatureHash;
    private boolean active = true;

    private String issuedAt;
    private String updatedAt;

    private String emergencyContactName;
    private String emergencyContactPhone;

    private boolean shareBloodGroup = true;
    private boolean shareAllergies = true;
    private boolean shareConditions = true;
    private boolean shareMedications = true;
    private boolean shareEmergencyContact = true;

    private int scanCount = 0;
    private String lastScannedAt;
}
