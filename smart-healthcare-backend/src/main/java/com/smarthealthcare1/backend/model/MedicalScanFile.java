package com.smarthealthcare1.backend.model;

import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Data
@Document(collection = "medical_scan_files")
public class MedicalScanFile {
    @Id
    private String id;
    private String patientId;
    private String fileName;
    private String contentType;
    private long size;
    private byte[] data;
    private String uploadedAt;
}
