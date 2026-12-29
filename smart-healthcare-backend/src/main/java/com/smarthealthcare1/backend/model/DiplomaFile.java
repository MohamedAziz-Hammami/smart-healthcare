package com.smarthealthcare1.backend.model;

import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;

@Data
@Document(collection = "diploma_files")
public class DiplomaFile {
    @Id
    private String id;
    private String fileName;
    private String contentType;
    private long size;
    private byte[] data;
    private LocalDateTime uploadedAt = LocalDateTime.now();
}
