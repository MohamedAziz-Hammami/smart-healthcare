package com.smarthealthcare1.backend.service;

import com.smarthealthcare1.backend.model.EmailAlertLog;
import com.smarthealthcare1.backend.model.Notification;
import com.smarthealthcare1.backend.model.Prescription;
import com.smarthealthcare1.backend.model.User;
import com.smarthealthcare1.backend.repository.EmailAlertLogRepository;
import com.smarthealthcare1.backend.repository.NotificationRepository;
import jakarta.mail.internet.MimeMessage;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.*;

@Service
public class EmailNotificationService {

    @Autowired(required = false)
    private JavaMailSender mailSender;

    @Autowired
    private EmailAlertLogRepository emailAlertLogRepository;

    @Autowired
    private NotificationRepository notificationRepository;

    @Autowired
    private SimpMessagingTemplate messagingTemplate;

    @Value("${spring.mail.host:}")
    private String mailHost;

    @Value("${spring.mail.username:}")
    private String mailUsername;

    @Value("${app.mail.from:no-reply@smarthealthcare.tn}")
    private String mailFrom;

    public EmailAlertLog sendPrescriptionCreatedEmail(User patient, Prescription rx) {
        if (patient == null || rx == null) return null;
        String subject = "Nouveau plan de traitement — Ordonnance " + safe(rx.getVerificationCode());
        String html = buildMedicationHtml(
                patient.getNom(),
                "Votre nouveau plan de traitement",
                "Dr. " + cleanDr(rx.getMedecinNom()) + " vient d'émettre votre ordonnance numérique vérifiée.",
                rx.getMedicaments(),
                "Plan complet",
                safe(rx.getPosologie()),
                safe(rx.getDuree()),
                safe(rx.getNotes()),
                safe(rx.getVerificationCode()),
                "Vous recevrez des rappels automatiques aux horaires prévus pour maximiser l'efficacité de votre traitement."
        );
        String summary = "Ordonnance Dr. " + cleanDr(rx.getMedecinNom()) + " · " + safe(rx.getPosologie());
        return dispatchEmailAndRealtime(
                patient,
                "PRESCRIPTION_CREATED",
                subject,
                html,
                summary,
                rx.getId(),
                null,
                null,
                "Nouvelle ordonnance & plan de prise",
                "E-mail de traitement envoyé avec le détail de vos médicaments (" + safe(rx.getPosologie()) + ").",
                "PRESCRIPTION"
        );
    }

    public EmailAlertLog sendMedicationReminderEmail(
            User patient,
            Prescription rx,
            String slotLabel,
            String timeLabel,
            String mealLabel,
            String dedupKey
    ) {
        if (patient == null || rx == null) return null;
        if (dedupKey != null && emailAlertLogRepository.existsByDedupKey(dedupKey)) {
            return null;
        }
        String medsSummary = rx.getMedicaments() != null && !rx.getMedicaments().isEmpty()
                ? String.join(", ", rx.getMedicaments())
                : "Votre traitement prescrit";

        String subject = "Rappel médicament (" + slotLabel + " · " + timeLabel + ") — SmartHealthCare";
        String intro = "Il est l'heure de votre prise du <strong>" + esc(slotLabel) + " (" + esc(timeLabel) + ")</strong>"
                + (mealLabel != null && !mealLabel.isBlank() ? " · " + esc(mealLabel) : "") + ".";

        String html = buildMedicationHtml(
                patient.getNom(),
                "Rappel de prise médicamenteuse",
                intro,
                rx.getMedicaments(),
                slotLabel + " · " + timeLabel,
                safe(rx.getPosologie()),
                safe(rx.getDuree()),
                safe(rx.getNotes()),
                safe(rx.getVerificationCode()),
                "Connectez-vous à votre Pilulier Quotidien dans SmartHealthCare pour valider cette prise en 1 clic."
        );

        String plain = slotLabel + " (" + timeLabel + ") : " + medsSummary;
        return dispatchEmailAndRealtime(
                patient,
                "MEDICATION_REMINDER",
                subject,
                html,
                plain,
                rx.getId(),
                slotLabel,
                dedupKey,
                "Rappel médicament : " + slotLabel + " (" + timeLabel + ")",
                "N'oubliez pas votre prise : " + medsSummary + (mealLabel != null && !mealLabel.isBlank() ? " (" + mealLabel + ")" : "") + ".",
                "RAPPEL_MEDICAMENT"
        );
    }

    public EmailAlertLog sendRenewalEmail(User recipient, String subject, String headline, String bodyText, List<String> meds, String code, String alertType, String notifTitle) {
        if (recipient == null) return null;
        String html = buildMedicationHtml(
                recipient.getNom(),
                headline,
                esc(bodyText),
                meds != null ? meds : List.of(),
                "Renouvellement",
                "",
                "",
                "",
                safe(code),
                "Suivez vos demandes de renouvellement directement dans votre espace SmartHealthCare."
        );
        return dispatchEmailAndRealtime(
                recipient,
                alertType,
                subject,
                html,
                bodyText,
                null,
                null,
                null,
                notifTitle,
                bodyText,
                "PRESCRIPTION"
        );
    }

    public EmailAlertLog sendDoctorDecisionEmail(User doctor, boolean accepted, String reason) {
        if (doctor == null) return null;
        String cleanName = cleanDr(doctor.getNom());
        String subject = accepted
                ? "Compte Médecin Approuvé — Bienvenue sur SmartHealthCare"
                : "Décision d'inscription Médecin — SmartHealthCare";
        String headline = accepted
                ? "Votre compte praticien est activé"
                : "Demande d'inscription non retenue";
        String body = accepted
                ? "Félicitations Dr. " + cleanName + ", votre diplôme et votre dossier professionnel ont été vérifiés et validés par notre administration. Vous pouvez dès à présent accueillir des patients, gérer votre planning et prescrire en ligne."
                : "Bonjour Dr. " + cleanName + ", votre demande d'inscription n'a pas été retenue par l'administration."
                + (reason != null && !reason.isBlank() ? " Motif : " + reason : "");

        String html = buildGenericClinicHtml(doctor.getNom(), headline, esc(body), accepted ? "#0F766E" : "#B91C1C");
        EmailAlertLog log = new EmailAlertLog();
        log.setRecipientUserId(doctor.getId());
        log.setRecipientEmail(doctor.getEmail());
        log.setRecipientNom(doctor.getNom());
        log.setAlertType("DOCTOR_ACCOUNT_DECISION");
        log.setSubject(subject);
        log.setHtmlBody(html);
        log.setPlainSummary(body);
        attemptSmtpDelivery(log);
        return emailAlertLogRepository.save(log);
    }

    private EmailAlertLog dispatchEmailAndRealtime(
            User recipient,
            String alertType,
            String subject,
            String htmlBody,
            String plainSummary,
            String prescriptionId,
            String slot,
            String dedupKey,
            String notifTitle,
            String notifMessage,
            String notifType
    ) {
        EmailAlertLog log = new EmailAlertLog();
        log.setRecipientUserId(recipient.getId());
        log.setRecipientEmail(recipient.getEmail());
        log.setRecipientNom(recipient.getNom());
        log.setAlertType(alertType);
        log.setSubject(subject);
        log.setHtmlBody(htmlBody);
        log.setPlainSummary(plainSummary);
        log.setPrescriptionId(prescriptionId);
        log.setDoseSlot(slot);
        log.setDedupKey(dedupKey);
        attemptSmtpDelivery(log);
        EmailAlertLog saved = emailAlertLogRepository.save(log);

        Notification notif = new Notification();
        notif.setUserId(recipient.getId());
        notif.setTitre(notifTitle);
        notif.setMessage(notifMessage);
        notif.setType(notifType);
        notif.setLu(false);
        notificationRepository.save(notif);

        if (recipient.getId() != null) {
            Map<String, Object> push = new LinkedHashMap<>();
            push.put("event", "MEDICATION_REMINDER");
            push.put("alertType", alertType);
            push.put("titre", notifTitle);
            push.put("message", notifMessage);
            push.put("slot", slot);
            push.put("prescriptionId", prescriptionId);
            push.put("emailId", saved.getId());
            push.put("subject", subject);
            push.put("deliveryStatus", saved.getDeliveryStatus());
            push.put("timestamp", LocalDateTime.now().toString());
            messagingTemplate.convertAndSend("/topic/user." + recipient.getId() + ".inbox", push);
        }

        return saved;
    }

    private void attemptSmtpDelivery(EmailAlertLog log) {
        boolean configured = mailSender != null
                && mailHost != null && !mailHost.isBlank()
                && mailUsername != null && !mailUsername.isBlank()
                && log.getRecipientEmail() != null && !log.getRecipientEmail().isBlank();
        if (!configured) {
            log.setDeliveryStatus("SIMULATED_OUTBOX");
            return;
        }
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setFrom(mailFrom);
            helper.setTo(log.getRecipientEmail());
            helper.setSubject(log.getSubject());
            helper.setText(log.getHtmlBody(), true);
            mailSender.send(message);
            log.setDeliveryStatus("SENT_SMTP");
        } catch (Exception ex) {
            log.setDeliveryStatus("FAILED");
            log.setErrorMessage(ex.getMessage());
        }
    }

    private String buildMedicationHtml(
            String recipientNom,
            String title,
            String introHtml,
            List<String> meds,
            String badgeLabel,
            String posologie,
            String duree,
            String notes,
            String rxCode,
            String footerCallout
    ) {
        StringBuilder medRows = new StringBuilder();
        if (meds != null) {
            for (String m : meds) {
                medRows.append("<div style='padding:10px 14px;margin-bottom:8px;border-radius:10px;background:#F0FDFA;border:1px solid #CCFBF1;color:#0F172A;font-size:14px;font-weight:600;'>")
                        .append(esc(m))
                        .append("</div>");
            }
        }

        String metaHtml = "";
        if (!posologie.isBlank() || !duree.isBlank()) {
            metaHtml = "<table style='width:100%;border-collapse:collapse;margin:14px 0;background:#F8FAFC;border-radius:10px;'>"
                    + "<tr>"
                    + "<td style='padding:10px 14px;font-size:13px;color:#475569;'><strong>Posologie :</strong> " + esc(posologie) + "</td>"
                    + "<td style='padding:10px 14px;font-size:13px;color:#475569;'><strong>Durée :</strong> " + esc(duree) + "</td>"
                    + "</tr></table>";
        }

        String notesHtml = !notes.isBlank()
                ? "<div style='padding:10px 14px;border-left:3px solid #0EA5E9;background:#F0F9FF;color:#0369A1;font-size:13px;margin:12px 0;border-radius:0 8px 8px 0;'>"
                + "<strong>Consignes médicales :</strong> " + esc(notes) + "</div>"
                : "";

        String qrChip = !rxCode.isBlank()
                ? "<span style='display:inline-block;padding:4px 10px;border-radius:999px;background:#EFF6FF;border:1px solid #BFDBFE;color:#1D4ED8;font-size:12px;font-weight:700;'>Code QR : " + esc(rxCode) + "</span>"
                : "";

        return "<!DOCTYPE html><html><body style='margin:0;padding:24px;background:#F1F5F9;font-family:Segoe UI,Roboto,Arial,sans-serif;color:#0F172A;'>"
                + "<div style='max-width:600px;margin:0 auto;background:#FFFFFF;border-radius:18px;overflow:hidden;border:1px solid #E2E8F0;box-shadow:0 12px 30px rgba(15,23,42,0.08);'>"
                + "<div style='background:linear-gradient(135deg,#0F766E,#0EA5E9);padding:24px 28px;color:#FFFFFF;'>"
                + "<div style='font-size:11px;letter-spacing:0.12em;text-transform:uppercase;font-weight:700;opacity:0.9;'>SmartHealthCare · Suivi Thérapeutique</div>"
                + "<h1 style='margin:8px 0 0;font-size:21px;font-weight:800;'>" + esc(title) + "</h1>"
                + "</div>"
                + "<div style='padding:24px 28px;'>"
                + "<div style='display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;'>"
                + "<span style='display:inline-block;padding:5px 12px;border-radius:999px;background:#CCFBF1;color:#0F766E;font-size:12px;font-weight:700;'>" + esc(badgeLabel) + "</span>"
                + qrChip
                + "</div>"
                + "<p style='font-size:15px;line-height:1.6;margin:0 0 12px;'>Bonjour <strong>" + esc(recipientNom) + "</strong>,</p>"
                + "<p style='font-size:14.5px;line-height:1.6;color:#334155;margin:0 0 18px;'>" + introHtml + "</p>"
                + "<div style='font-size:12px;text-transform:uppercase;letter-spacing:0.06em;color:#64748B;font-weight:700;margin-bottom:8px;'>Médicaments concernés</div>"
                + medRows
                + metaHtml
                + notesHtml
                + "<div style='margin-top:18px;padding:14px 16px;border-radius:12px;background:#F8FAFC;border:1px solid #E2E8F0;font-size:13px;color:#475569;'>"
                + esc(footerCallout)
                + "</div>"
                + "</div>"
                + "<div style='padding:14px 28px;background:#F8FAFC;border-top:1px solid #E2E8F0;font-size:11.5px;color:#64748B;text-align:center;'>"
                + "Message automatique confidentiel · Plateforme médicale SmartHealthCare"
                + "</div></div></body></html>";
    }

    private String buildGenericClinicHtml(String recipientNom, String title, String bodyHtml, String accentHex) {
        return "<!DOCTYPE html><html><body style='margin:0;padding:24px;background:#F1F5F9;font-family:Segoe UI,Roboto,Arial,sans-serif;color:#0F172A;'>"
                + "<div style='max-width:580px;margin:0 auto;background:#FFFFFF;border-radius:18px;overflow:hidden;border:1px solid #E2E8F0;'>"
                + "<div style='background:" + accentHex + ";padding:22px 26px;color:#FFFFFF;'>"
                + "<div style='font-size:11px;letter-spacing:0.12em;text-transform:uppercase;font-weight:700;opacity:0.9;'>SmartHealthCare Administration</div>"
                + "<h1 style='margin:6px 0 0;font-size:20px;font-weight:800;'>" + esc(title) + "</h1></div>"
                + "<div style='padding:24px 26px;font-size:14.5px;line-height:1.65;color:#334155;'>"
                + "<p>Bonjour <strong>" + esc(recipientNom) + "</strong>,</p>"
                + "<p>" + bodyHtml + "</p>"
                + "</div>"
                + "<div style='padding:12px 26px;background:#F8FAFC;border-top:1px solid #E2E8F0;font-size:11.5px;color:#64748B;text-align:center;'>"
                + "SmartHealthCare · Gestion des praticiens</div></div></body></html>";
    }

    private String cleanDr(String nom) {
        return nom == null ? "" : nom.replaceFirst("(?i)^Dr\\.\\s*", "").trim();
    }

    private String safe(String v) {
        return v == null ? "" : v;
    }

    private String esc(String v) {
        if (v == null) return "";
        return v.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
    }
}
