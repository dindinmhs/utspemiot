#include <DHT.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <WiFi.h>

const char* ssid = "Pam2";
const char* password = "12345678";
const char* mqtt_server = "broker.hivemq.com";

#define DHTPIN 4
#define LDRPIN 34
#define RELAYPIN 12

#define DHTTYPE DHT11

DHT dht(DHTPIN, DHTTYPE);
WiFiClient espClient;
PubSubClient client(espClient);

unsigned long lastMonitoring = 0;
unsigned long lastDatabase = 0;

void setup_wifi() {
  WiFi.begin(ssid, password);
  Serial.print("Connecting to WiFi");

  unsigned long startAttemptTime = millis();
  const unsigned long wifiTimeout = 15000;

  while (WiFi.status() != WL_CONNECTED && millis() - startAttemptTime < wifiTimeout) {
    Serial.print(".");
    delay(500);
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\nWiFi connected!");
    Serial.print("IP Address: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("\nFailed to connect to WiFi");
  }
}

void reconnect() {
  while (!client.connected()) {
    Serial.print("Attempting MQTT connection...");
    if (client.connect("ESP32_Client")) {
      Serial.println("Connected to MQTT broker");
    } else {
      Serial.print("failed, rc=");
      Serial.print(client.state());
      Serial.println(" retrying in 2 seconds");
      delay(2000);
    }
  }
}

void setup() {
  Serial.begin(115200);
  delay(3000);
  setup_wifi();

  pinMode(RELAYPIN, OUTPUT);
  digitalWrite(RELAYPIN, HIGH);
  
  dht.begin();

  client.setServer(mqtt_server, 1883);
  client.setBufferSize(512);
}

void loop() {
  if (!client.connected()) reconnect();
  client.loop();
  
  unsigned long now = millis();
  
  float h = dht.readHumidity();
  float t = dht.readTemperature();
  int ldrValue = analogRead(LDRPIN);

  if (isnan(h) || isnan(t)) {
    Serial.println(F("Failed to read from DHT sensor!"));
    return;
  }

  if (ldrValue > 2000) {
    digitalWrite(RELAYPIN, LOW);
  } else {
    digitalWrite(RELAYPIN, HIGH);
  }

  if (now - lastMonitoring > 1000) {
    lastMonitoring = now;
    
    StaticJsonDocument<200> monitorDoc;
    monitorDoc["t"] = t;
    monitorDoc["h"] = h;
    monitorDoc["ldr"] = ldrValue;
    
    char monitorBuffer[200];
    serializeJson(monitorDoc, monitorBuffer);
    
    bool success = client.publish("/iot/monitoring", monitorBuffer);
    
    if (success) {
      Serial.println("=== MONITORING DATA ===");
      Serial.println(monitorBuffer);
    } else {
      Serial.println("Failed to publish monitoring data!");
    }
  }

  if (now - lastDatabase > 10000) {
    lastDatabase = now;
    
    StaticJsonDocument<200> dbDoc;
    dbDoc["t"] = t;
    dbDoc["h"] = h;
    dbDoc["ldr"] = ldrValue;
    
    char dbBuffer[200];
    serializeJson(dbDoc, dbBuffer);
    
    bool success = client.publish("/iot/database", dbBuffer);
    
    if (success) {
      Serial.println("=== DATABASE DATA (10s) ===");
      Serial.println(dbBuffer);
    } else {
      Serial.println("Failed to publish database data!");
    }
  }

  Serial.print(F("Temp: "));
  Serial.print(t);
  Serial.print(F("°C | Humidity: "));
  Serial.print(h);
  Serial.print(F("% | LDR: "));
  Serial.println(ldrValue);
  Serial.println("-------------------");
  
  delay(100);
}