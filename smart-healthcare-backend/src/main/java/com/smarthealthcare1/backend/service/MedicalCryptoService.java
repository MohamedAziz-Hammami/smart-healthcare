package com.smarthealthcare1.backend.service;

import com.smarthealthcare1.backend.model.HealthPassport;
import com.smarthealthcare1.backend.model.Prescription;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.List;

@Service
public class MedicalCryptoService {

    private static final String ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private final SecureRandom secureRandom = new SecureRandom();

    @Value("${smarthealthcare.crypto.secret:SmartHealthCare-Medical-HMAC-Key-2026-v1}")
    private String hmacSecret;

    public String generateCode(String prefix) {
        StringBuilder sb = new StringBuilder(prefix).append('-');
        for (int i = 0; i < 12; i++) {
            if (i > 0 && i % 4 == 0) {
                sb.append('-');
            }
            sb.append(ALPHABET.charAt(secureRandom.nextInt(ALPHABET.length())));
        }
        return sb.toString();
    }

    public String signPrescription(Prescription p) {
        return hmacHex(canonicalPrescriptionPayload(p));
    }

    public boolean verifyPrescription(Prescription p) {
        if (p == null || p.getVerificationCode() == null || p.getSignatureHash() == null) {
            return false;
        }
        String expected = signPrescription(p);
        return MessageDigest.isEqual(
                expected.getBytes(StandardCharsets.UTF_8),
                p.getSignatureHash().getBytes(StandardCharsets.UTF_8)
        );
    }

    public String signPassport(HealthPassport hp) {
        return hmacHex(canonicalPassportPayload(hp));
    }

    public boolean verifyPassport(HealthPassport hp) {
        if (hp == null || hp.getPassportCode() == null || hp.getSignatureHash() == null) {
            return false;
        }
        String expected = signPassport(hp);
        return MessageDigest.isEqual(
                expected.getBytes(StandardCharsets.UTF_8),
                hp.getSignatureHash().getBytes(StandardCharsets.UTF_8)
        );
    }

    private String canonicalPrescriptionPayload(Prescription p) {
        List<String> meds = p.getMedicaments() != null ? p.getMedicaments() : List.of();
        return String.join("|",
                "RX",
                safe(p.getVerificationCode()),
                safe(p.getMedecinId()),
                safe(p.getPatientId()),
                safe(p.getDate()),
                safe(p.getExpiresAt()),
                String.join(",", meds),
                safe(p.getPosologie()),
                safe(p.getDuree())
        );
    }

    private String canonicalPassportPayload(HealthPassport hp) {
        return String.join("|",
                "PASSPORT",
                safe(hp.getPassportCode()),
                safe(hp.getPatientId()),
                safe(hp.getIssuedAt())
        );
    }

    private String hmacHex(String payload) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            SecretKeySpec keySpec = new SecretKeySpec(hmacSecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
            mac.init(keySpec);
            byte[] raw = mac.doFinal(payload.getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder(raw.length * 2);
            for (byte b : raw) {
                hex.append(String.format("%02x", b));
            }
            return hex.substring(0, 32).toUpperCase();
        } catch (Exception e) {
            throw new IllegalStateException("Unable to compute HMAC-SHA256 seal", e);
        }
    }

    private String safe(String val) {
        return val == null ? "" : val.trim();
    }
}
