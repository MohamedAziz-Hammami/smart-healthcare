package com.smarthealthcare1.backend.controller;

import com.smarthealthcare1.backend.dto.LoginRequest;
import com.smarthealthcare1.backend.dto.LoginResponse;
import com.smarthealthcare1.backend.dto.RegisterRequest;
import com.smarthealthcare1.backend.model.DiplomaFile;
import com.smarthealthcare1.backend.repository.DiplomaFileRepository;
import com.smarthealthcare1.backend.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin(originPatterns = "*")
public class AuthController {

    @Autowired
    private AuthService authService;

    @Autowired
    private DiplomaFileRepository diplomaFileRepository;

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(@RequestBody LoginRequest request) {
        LoginResponse response = authService.login(request);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/register")
    public ResponseEntity<LoginResponse> register(@RequestBody RegisterRequest request) {
        LoginResponse response = authService.register(request);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/upload-diploma")
    public ResponseEntity<?> uploadDiploma(
            @RequestParam("file") MultipartFile file,
            HttpServletRequest request
    ) {
        try {
            if (file == null || file.isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("message", "Fichier manquant."));
            }
            if (file.getSize() > 8 * 1024 * 1024) {
                return ResponseEntity.badRequest().body(Map.of("message", "Taille maximale autorisée : 8 Mo."));
            }
            String contentType = file.getContentType() != null ? file.getContentType() : "application/octet-stream";
            boolean allowed = contentType.equalsIgnoreCase("application/pdf")
                    || contentType.equalsIgnoreCase("image/jpeg")
                    || contentType.equalsIgnoreCase("image/jpg")
                    || contentType.equalsIgnoreCase("image/png");
            if (!allowed) {
                return ResponseEntity.badRequest().body(Map.of("message", "Format autorisé : PDF, JPG ou PNG."));
            }

            DiplomaFile df = new DiplomaFile();
            df.setFileName(file.getOriginalFilename() != null ? file.getOriginalFilename() : "diplome");
            df.setContentType(contentType);
            df.setSize(file.getSize());
            df.setData(file.getBytes());
            DiplomaFile saved = diplomaFileRepository.save(df);

            String baseUrl = request.getScheme() + "://" + request.getServerName()
                    + ((request.getServerPort() == 80 || request.getServerPort() == 443) ? "" : ":" + request.getServerPort());
            String publicUrl = baseUrl + "/api/auth/diplomas/" + saved.getId();

            return ResponseEntity.ok(Map.of(
                    "id", saved.getId(),
                    "url", publicUrl,
                    "fileName", saved.getFileName(),
                    "contentType", saved.getContentType(),
                    "size", saved.getSize()
            ));
        } catch (Exception ex) {
            return ResponseEntity.status(500).body(Map.of("message", "Erreur lors de l'enregistrement du document."));
        }
    }

    @GetMapping("/diplomas/{id}")
    public ResponseEntity<byte[]> getDiploma(@PathVariable String id) {
        Optional<DiplomaFile> opt = diplomaFileRepository.findById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        DiplomaFile df = opt.get();
        MediaType mt = MediaType.APPLICATION_OCTET_STREAM;
        try {
            if (df.getContentType() != null) {
                mt = MediaType.parseMediaType(df.getContentType());
            }
        } catch (Exception ignored) {}

        return ResponseEntity.ok()
                .contentType(mt)
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + (df.getFileName() != null ? df.getFileName() : "diplome") + "\"")
                .body(df.getData());
    }
}