package com.smarthealthcare1.backend.service;

import com.smarthealthcare1.backend.model.Prescription;

import java.text.Normalizer;
import java.time.LocalDate;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public final class MedicationScheduleParser {

    public record SlotDef(String key, String label, String time) {}

    private static final Map<String, SlotDef> SLOT_DEFS = Map.of(
            "MATIN", new SlotDef("MATIN", "Matin", "08:00"),
            "MIDI", new SlotDef("MIDI", "Midi", "12:30"),
            "SOIR", new SlotDef("SOIR", "Soir", "19:30"),
            "NUIT", new SlotDef("NUIT", "Nuit", "22:00")
    );

    private MedicationScheduleParser() {}

    public static List<SlotDef> parseSlots(String posologie) {
        String norm = normalize(posologie);
        List<SlotDef> result = new ArrayList<>();
        if (norm.contains("matin")) result.add(SLOT_DEFS.get("MATIN"));
        if (norm.contains("midi")) result.add(SLOT_DEFS.get("MIDI"));
        if (norm.contains("soir")) result.add(SLOT_DEFS.get("SOIR"));
        if (norm.contains("nuit") || norm.contains("coucher")) result.add(SLOT_DEFS.get("NUIT"));

        if (!result.isEmpty()) return result;

        // Fall back to frequency count ("2x par jour", "3x")
        Matcher m = Pattern.compile("(\\d+)\\s*x").matcher(norm);
        int freq = 1;
        if (m.find()) {
            try {
                freq = Math.max(1, Math.min(4, Integer.parseInt(m.group(1))));
            } catch (NumberFormatException ignored) {}
        }
        return switch (freq) {
            case 2 -> List.of(SLOT_DEFS.get("MATIN"), SLOT_DEFS.get("SOIR"));
            case 3 -> List.of(SLOT_DEFS.get("MATIN"), SLOT_DEFS.get("MIDI"), SLOT_DEFS.get("SOIR"));
            case 4 -> List.of(SLOT_DEFS.get("MATIN"), SLOT_DEFS.get("MIDI"), SLOT_DEFS.get("SOIR"), SLOT_DEFS.get("NUIT"));
            default -> List.of(SLOT_DEFS.get("MATIN"));
        };
    }

    public static String parseMealRelation(String posologie) {
        String norm = normalize(posologie);
        if (norm.contains("avant")) return "Avant les repas";
        if (norm.contains("pendant")) return "Pendant les repas";
        if (norm.contains("apres")) return "Après les repas";
        if (norm.contains("jeun")) return "À jeun";
        return "";
    }

    public static int parseDurationDays(String duree) {
        String norm = normalize(duree);
        if (norm.isBlank()) return 7;
        Matcher m = Pattern.compile("(\\d+)").matcher(norm);
        int num = 7;
        if (m.find()) {
            try {
                num = Math.max(1, Integer.parseInt(m.group(1)));
            } catch (NumberFormatException ignored) {}
        }
        if (norm.contains("mois")) return Math.min(180, num * 30);
        if (norm.contains("semaine")) return Math.min(180, num * 7);
        return Math.min(180, num);
    }

    public static LocalDate parseStartDate(Prescription rx) {
        try {
            if (rx.getDate() != null && !rx.getDate().isBlank()) {
                String d = rx.getDate().length() > 10 ? rx.getDate().substring(0, 10) : rx.getDate();
                return LocalDate.parse(d);
            }
        } catch (Exception ignored) {}
        return LocalDate.now();
    }

    public static boolean coversDate(Prescription rx, LocalDate date) {
        if (rx == null || "draft_suggestion".equalsIgnoreCase(rx.getType())) return false;
        String st = rx.getStatus() != null ? rx.getStatus().toUpperCase() : "ACTIVE";
        if ("REVOKED".equals(st) || "EXPIRED".equals(st)) return false;
        if (rx.getMedicaments() == null || rx.getMedicaments().isEmpty()) return false;

        LocalDate start = parseStartDate(rx);
        int days = parseDurationDays(rx.getDuree());
        LocalDate end = start.plusDays(Math.max(1, days) - 1L);
        return !date.isBefore(start) && !date.isAfter(end);
    }

    private static String normalize(String s) {
        if (s == null) return "";
        String nfd = Normalizer.normalize(s, Normalizer.Form.NFD);
        return nfd.replaceAll("\\p{M}", "").toLowerCase();
    }
}
