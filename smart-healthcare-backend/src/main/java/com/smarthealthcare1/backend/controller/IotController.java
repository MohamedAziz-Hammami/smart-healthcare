package com.smarthealthcare1.backend.controller;

import com.smarthealthcare1.backend.model.DossierMedical;
import com.smarthealthcare1.backend.repository.DossierMedicalRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@RestController
@RequestMapping("/api/iot")
@CrossOrigin(originPatterns = "*")
public class IotController {

    private static final long HEARTBEAT_TIMEOUT_MS = 18_000L;

    private static class DeviceSession {
        String deviceId = "ESP32-MED-01";
        String firmware = "v2.4-MedicalKit";
        String ipAddress = "192.168.1.45";
        int rssi = -54;
        int batteryPercent = 88;
        long lastSeenEpochMs = 0L;
        boolean simulatedConnected = false;

        int heartRateBpm = 74;
        int pulseSensorBpm = 74;
        double spo2Percent = 98.2;
        double temperatureC = 36.7;
        double ecgAmplitudeMv = 1.05;
        String ecgRhythm = "Rythme sinusal régulier";
    }

    private final Map<String, DeviceSession> devices = new ConcurrentHashMap<>();

    @Autowired
    private DossierMedicalRepository dossierMedicalRepository;

    public IotController() {
        devices.put("ESP32-MED-01", new DeviceSession());
    }

    /**
     * Endpoint appelé directement par le microcontrôleur ESP32 (Wi-Fi HTTP POST)
     * avec les valeurs lues par MAX30102, AD8232, MAX30205, Pulse Sensor & Batterie 4S.
     */
    @PostMapping("/telemetry")
    public ResponseEntity<Map<String, Object>> ingestTelemetry(@RequestBody Map<String, Object> payload) {
        String deviceId = str(payload.get("deviceId"), "ESP32-MED-01");
        DeviceSession ds = devices.computeIfAbsent(deviceId, k -> {
            DeviceSession n = new DeviceSession();
            n.deviceId = k;
            return n;
        });
        ds.lastSeenEpochMs = System.currentTimeMillis();
        ds.simulatedConnected = false;

        if (payload.get("bpm") != null) ds.heartRateBpm = toInt(payload.get("bpm"), ds.heartRateBpm);
        if (payload.get("pulseBpm") != null) ds.pulseSensorBpm = toInt(payload.get("pulseBpm"), ds.heartRateBpm);
        else ds.pulseSensorBpm = ds.heartRateBpm;
        if (payload.get("spo2") != null) ds.spo2Percent = toDouble(payload.get("spo2"), ds.spo2Percent);
        if (payload.get("temperature") != null) ds.temperatureC = toDouble(payload.get("temperature"), ds.temperatureC);
        if (payload.get("ecgMv") != null) ds.ecgAmplitudeMv = toDouble(payload.get("ecgMv"), ds.ecgAmplitudeMv);
        if (payload.get("ecgRhythm") != null) ds.ecgRhythm = String.valueOf(payload.get("ecgRhythm"));
        if (payload.get("batteryPercent") != null) ds.batteryPercent = toInt(payload.get("batteryPercent"), ds.batteryPercent);
        if (payload.get("rssi") != null) ds.rssi = toInt(payload.get("rssi"), ds.rssi);
        if (payload.get("ipAddress") != null) ds.ipAddress = String.valueOf(payload.get("ipAddress"));

        return ResponseEntity.ok(toDeviceMap(ds));
    }

    @PostMapping("/heartbeat")
    public ResponseEntity<Map<String, Object>> heartbeat(@RequestBody(required = false) Map<String, Object> payload) {
        String deviceId = payload != null ? str(payload.get("deviceId"), "ESP32-MED-01") : "ESP32-MED-01";
        DeviceSession ds = devices.computeIfAbsent(deviceId, k -> {
            DeviceSession n = new DeviceSession();
            n.deviceId = k;
            return n;
        });
        ds.lastSeenEpochMs = System.currentTimeMillis();
        if (payload != null && payload.get("batteryPercent") != null) {
            ds.batteryPercent = toInt(payload.get("batteryPercent"), ds.batteryPercent);
        }
        return ResponseEntity.ok(toDeviceMap(ds));
    }

    @GetMapping("/status")
    public ResponseEntity<Map<String, Object>> getDeviceStatus(@RequestParam(defaultValue = "ESP32-MED-01") String deviceId) {
        DeviceSession ds = devices.computeIfAbsent(deviceId, k -> {
            DeviceSession n = new DeviceSession();
            n.deviceId = k;
            return n;
        });
        return ResponseEntity.ok(toDeviceMap(ds));
    }

    @PostMapping("/devices/{deviceId}/simulation")
    public ResponseEntity<Map<String, Object>> setSimulationMode(
            @PathVariable String deviceId,
            @RequestBody Map<String, Object> body
    ) {
        DeviceSession ds = devices.computeIfAbsent(deviceId, k -> {
            DeviceSession n = new DeviceSession();
            n.deviceId = k;
            return n;
        });
        boolean enable = Boolean.TRUE.equals(body.get("connected"))
                || "true".equalsIgnoreCase(String.valueOf(body.get("connected")));
        ds.simulatedConnected = enable;
        if (!enable) {
            ds.lastSeenEpochMs = 0L;
        }
        return ResponseEntity.ok(toDeviceMap(ds));
    }

    @PostMapping("/save-to-dossier/{patientId}")
    public ResponseEntity<?> saveToDossier(
            @PathVariable String patientId,
            @RequestBody Map<String, Object> body
    ) {
        if (patientId == null || patientId.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Patient requis."));
        }

        String patientNom = str(body.get("patientNom"), "Patient");
        DossierMedical dossier = dossierMedicalRepository.findByPatientId(patientId).orElseGet(() -> {
            DossierMedical d = new DossierMedical();
            d.setPatientId(patientId);
            d.setPatientNom(patientNom);
            d.setDateCreation(LocalDate.now().toString());
            return d;
        });

        if (dossier.getMesuresIoT() == null) {
            dossier.setMesuresIoT(new ArrayList<>());
        }

        DossierMedical.VitalMeasurement vm = new DossierMedical.VitalMeasurement();
        vm.setId(UUID.randomUUID().toString());
        vm.setRecordedAt(LocalDateTime.now().toString());
        vm.setMedecinId(str(body.get("medecinId"), ""));
        vm.setMedecinNom(str(body.get("medecinNom"), "Médecin"));
        vm.setRdvId(str(body.get("rdvId"), ""));
        vm.setDeviceId(str(body.get("deviceId"), "ESP32-MED-01"));

        if (body.get("heartRateBpm") != null) vm.setHeartRateBpm(toInt(body.get("heartRateBpm"), 0));
        if (body.get("spo2Percent") != null) vm.setSpo2Percent(toDouble(body.get("spo2Percent"), 0));
        if (body.get("temperatureC") != null) vm.setTemperatureC(toDouble(body.get("temperatureC"), 0));
        if (body.get("ecgRhythm") != null) vm.setEcgRhythm(String.valueOf(body.get("ecgRhythm")));
        if (body.get("batteryPercent") != null) vm.setBatteryPercent(toInt(body.get("batteryPercent"), 88));
        vm.setAlertLevel(str(body.get("alertLevel"), "NORMAL"));
        vm.setNotesCliniques(str(body.get("notesCliniques"), ""));

        // Prepend newest measurement first
        dossier.getMesuresIoT().add(0, vm);
        if (dossier.getMesuresIoT().size() > 25) {
            dossier.setMesuresIoT(new ArrayList<>(dossier.getMesuresIoT().subList(0, 25)));
        }

        boolean syncSummary = body.get("appendToAutresInfos") == null || Boolean.TRUE.equals(body.get("appendToAutresInfos"));
        if (syncSummary) {
            List<String> parts = new ArrayList<>();
            if (vm.getHeartRateBpm() != null && vm.getHeartRateBpm() > 0) parts.add("FC: " + vm.getHeartRateBpm() + " bpm");
            if (vm.getSpo2Percent() != null && vm.getSpo2Percent() > 0) parts.add("SpO2: " + String.format(Locale.US, "%.1f", vm.getSpo2Percent()) + "%");
            if (vm.getTemperatureC() != null && vm.getTemperatureC() > 0) parts.add("Temp: " + String.format(Locale.US, "%.1f", vm.getTemperatureC()) + "°C");
            if (vm.getEcgRhythm() != null && !vm.getEcgRhythm().isBlank()) parts.add("ECG: " + vm.getEcgRhythm());
            if (!parts.isEmpty()) {
                String line = "[ESP32 " + LocalDate.now() + "] " + String.join(" · ", parts)
                        + (vm.getNotesCliniques() != null && !vm.getNotesCliniques().isBlank() ? " — " + vm.getNotesCliniques() : "");
                String prev = dossier.getAutresInformations() != null ? dossier.getAutresInformations().trim() : "";
                dossier.setAutresInformations(prev.isEmpty() ? line : line + "\n" + prev);
            }
        }

        dossier.setLastUpdatedById(vm.getMedecinId());
        dossier.setLastUpdatedByNom(vm.getMedecinNom());
        dossier.setDateMiseAJour(LocalDate.now().toString());

        DossierMedical saved = dossierMedicalRepository.save(dossier);
        return ResponseEntity.ok(saved);
    }

    private Map<String, Object> toDeviceMap(DeviceSession ds) {
        long now = System.currentTimeMillis();
        boolean hwLive = ds.lastSeenEpochMs > 0 && (now - ds.lastSeenEpochMs) <= HEARTBEAT_TIMEOUT_MS;
        boolean connected = hwLive || ds.simulatedConnected;

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("deviceId", ds.deviceId);
        m.put("connected", connected);
        m.put("mode", hwLive ? "HARDWARE_WIFI" : (ds.simulatedConnected ? "BANC_ESSAI" : "OFFLINE"));
        m.put("firmware", ds.firmware);
        m.put("ipAddress", ds.ipAddress);
        m.put("rssi", ds.rssi);
        m.put("batteryPercent", ds.batteryPercent);
        m.put("lastSeenIso", ds.lastSeenEpochMs > 0 ? Instant.ofEpochMilli(ds.lastSeenEpochMs).toString() : null);
        m.put("sensors", Map.of(
                "heartRateBpm", ds.heartRateBpm,
                "pulseSensorBpm", ds.pulseSensorBpm,
                "spo2Percent", ds.spo2Percent,
                "temperatureC", ds.temperatureC,
                "ecgAmplitudeMv", ds.ecgAmplitudeMv,
                "ecgRhythm", ds.ecgRhythm
        ));
        return m;
    }

    private static String str(Object o, String def) {
        if (o == null) return def;
        String s = String.valueOf(o).trim();
        return s.isEmpty() ? def : s;
    }

    private static int toInt(Object o, int def) {
        try {
            return (int) Math.round(Double.parseDouble(String.valueOf(o)));
        } catch (Exception e) {
            return def;
        }
    }

    private static double toDouble(Object o, double def) {
        try {
            return Double.parseDouble(String.valueOf(o));
        } catch (Exception e) {
            return def;
        }
    }
}
