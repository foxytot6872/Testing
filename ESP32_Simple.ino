/*
 * Simple ESP32 Sensor Data Sender
 * Sends temperature and humidity data to Firebase
 * 
 * Hardware:
 * - ESP32 Development Board
 * - DHT22 Temperature & Humidity Sensor (GPIO 4)
 * 
 * Required Libraries:
 * - Firebase library by Rupak
 * - DHT sensor library
 * - WiFi library (built-in)
 * - ArduinoJson library
 */

#include <WiFi.h>
#include <Firebase.h>
#include <DHT.h>
#include <ArduinoJson.h>

// WiFi Configuration
const char* ssid = "YOUR_WIFI_SSID";
const char* password = "YOUR_WIFI_PASSWORD";

// Firebase Configuration
const char* FIREBASE_HOST = "testing-151e6-default-rtdb.asia-southeast1.firebasedatabase.app";
const char* FIREBASE_AUTH = "";  // Leave empty for public access

// Zone Configuration - Change this for different ESP32 boards
const char* ZONE_ID = "zone1";  // Change to "zone2" for the second ESP32

// Sensor Configuration
#define DHT_PIN 4
#define DHT_TYPE DHT22

// Sensor objects
DHT dht(DHT_PIN, DHT_TYPE);

// Timing variables
unsigned long lastSensorRead = 0;
unsigned long lastFirebaseUpdate = 0;
const unsigned long SENSOR_READ_INTERVAL = 5000;    // Read sensors every 5 seconds
const unsigned long FIREBASE_UPDATE_INTERVAL = 30000; // Update Firebase every 30 seconds

// Sensor data variables
float temperature = 0.0;
float humidity = 0.0;

void setup() {
  Serial.begin(115200);
  Serial.println("ESP32 Simple Sensor Data Sender");
  Serial.println("=================================");
  
  // Initialize DHT sensor
  dht.begin();
  
  // Connect to WiFi
  connectToWiFi();
  
  // Initialize Firebase
  Firebase.begin(FIREBASE_HOST, FIREBASE_AUTH);
  
  Serial.println("Setup complete. Starting sensor readings...");
}

void loop() {
  // Check WiFi connection
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("WiFi disconnected. Reconnecting...");
    connectToWiFi();
    return;
  }
  
  // Read sensors at regular intervals
  if (millis() - lastSensorRead >= SENSOR_READ_INTERVAL) {
    readSensors();
    lastSensorRead = millis();
  }
  
  // Update Firebase at regular intervals
  if (millis() - lastFirebaseUpdate >= FIREBASE_UPDATE_INTERVAL) {
    updateFirebase();
    lastFirebaseUpdate = millis();
  }
  
  delay(100);
}

void connectToWiFi() {
  Serial.print("Connecting to WiFi: ");
  Serial.println(ssid);
  
  WiFi.begin(ssid, password);
  
  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 20) {
    delay(500);
    Serial.print(".");
    attempts++;
  }
  
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println();
    Serial.println("WiFi connected successfully!");
    Serial.print("IP address: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println();
    Serial.println("Failed to connect to WiFi. Please check credentials.");
    delay(10000);
  }
}


void readSensors() {
  // Read DHT22 sensor
  float temp = dht.readTemperature();
  float hum = dht.readHumidity();
  
  // Check if readings are valid
  if (!isnan(temp) && !isnan(hum)) {
    temperature = temp;
    humidity = hum;
    Serial.print("Temperature: ");
    Serial.print(temperature);
    Serial.print("°C, Humidity: ");
    Serial.print(humidity);
    Serial.println("%");
  } else {
    Serial.println("Failed to read DHT sensor!");
  }
  
}

void updateFirebase() {
  if (temperature == 0.0 && humidity == 0.0) {
    Serial.println("No valid sensor data to send.");
    return;
  }
  
  // Create JSON object for the data
  StaticJsonDocument<200> json;
  json["temperature"] = temperature;
  json["humidity"] = humidity;
  json["timestamp"] = getCurrentTimestamp();
  
  // Construct the database path
  String path = "/zones/" + String(ZONE_ID);
  
  Serial.print("Updating Firebase: ");
  Serial.println(path);
  
  // Send data to Firebase
  if (Firebase.setJSON(path, json)) {
    Serial.println("Data sent successfully to Firebase!");
    Serial.print("Temperature: ");
    Serial.print(temperature);
    Serial.print("°C, Humidity: ");
    Serial.print(humidity);
    Serial.println("%");
  } else {
    Serial.println("Failed to send data to Firebase:");
    Serial.println(Firebase.error());
  }
}

String getCurrentTimestamp() {
  // Get current time
  unsigned long currentTime = millis();
  unsigned long seconds = currentTime / 1000;
  unsigned long minutes = seconds / 60;
  unsigned long hours = minutes / 60;
  
  // Format as ISO 8601 timestamp
  String timestamp = "2025-01-07T";
  timestamp += String((hours % 24), DEC);
  timestamp += ":";
  timestamp += String((minutes % 60), DEC);
  timestamp += ":";
  timestamp += String((seconds % 60), DEC);
  timestamp += "Z";
  
  return timestamp;
}
