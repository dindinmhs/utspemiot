#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <DHT.h>

const char* ssid = "Wokwi-GUEST";
const char* password = "";
const char* mqtt_server = "broker.hivemq.com";

#define DHTPIN 15       
#define LDRPIN 34       
#define RELAYPIN 12     
#define DHTTYPE DHT22   

DHT dht(DHTPIN, DHTTYPE);
WiFiClient espClient;
PubSubClient client(espClient);

unsigned long lastMonitoring = 0;
unsigned long lastDatabase = 0;

void setup_wifi() {
  delay(100);
  Serial.print("Connecting to ");
  Serial.println(ssid);

  WiFi.begin(ssid, password);

  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }

  Serial.println("");
  Serial.println("WiFi connected!");
  Serial.print("IP Address: ");
  Serial.println(WiFi.localIP());
}

void reconnect() {
  while (!client.connected()) {
    Serial.print("Attempting MQTT connection...");
    if (client.connect("ESP32Client_Wokwi")) {
      Serial.println("Connected!");
    } else {
      Serial.print("failed, rc=");
      Serial.print(client.state());
      Serial.println(" retrying in 3 seconds...");
      delay(3000);
    }
  }
}

void setup() {
  Serial.begin(115200);
  setup_wifi();

  dht.begin();
  pinMode(RELAYPIN, OUTPUT);
  digitalWrite(RELAYPIN, HIGH); 

  client.setServer(mqtt_server, 1883);
  client.setBufferSize(512);
}

void loop() {
  if (!client.connected()) {
    reconnect();
  }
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
    digitalWrite(RELAYPIN, HIGH); 
  } else {
    digitalWrite(RELAYPIN, LOW); 
  }

  if (now - lastMonitoring > 1000) {
    lastMonitoring = now;

    StaticJsonDocument<200> monitorDoc;
    monitorDoc["temperature"] = t;
    monitorDoc["humidity"] = h;
    monitorDoc["ldr"] = ldrValue;

    char monitorBuffer[200];
    serializeJson(monitorDoc, monitorBuffer);

    if (client.publish("/iot/monitoring", monitorBuffer)) {
      Serial.println("=== MONITORING DATA ===");
      Serial.println(monitorBuffer);
    } else {
      Serial.println("Failed to publish monitoring data!");
    }
  }

  if (now - lastDatabase > 10000) {
    lastDatabase = now;

    StaticJsonDocument<200> dbDoc;
    dbDoc["temperature"] = t;
    dbDoc["humidity"] = h;
    dbDoc["ldr"] = ldrValue;

    char dbBuffer[200];
    serializeJson(dbDoc, dbBuffer);

    if (client.publish("wokwi/esp32/database", dbBuffer)) {
      Serial.println("=== DATABASE DATA (10s) ===");
      Serial.println(dbBuffer);
    } else {
      Serial.println("Failed to publish database data!");
    }
  }

  Serial.print("Temp: ");
  Serial.print(t);
  Serial.print("°C | Humidity: ");
  Serial.print(h);
  Serial.print("% | LDR: ");
  Serial.println(ldrValue);
  Serial.println("-------------------");

  delay(100);
}
