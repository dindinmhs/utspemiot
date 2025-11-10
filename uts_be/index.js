const express = require('express');
const mqtt = require('mqtt');
const mysql = require('mysql2/promise');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const dbConfig = {
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'iot_sensor'
};

const mqttClient = mqtt.connect('mqtt://broker.hivemq.com:1883');

mqttClient.on('connect', () => {
  console.log('Connected to MQTT Broker');
  
  mqttClient.subscribe('wokwi/esp32/database', (err) => {
    if (err) {
      console.error('Failed to subscribe to database topic:', err);
    } else {
      console.log('Subscribed to wokwi/esp32/database');
    }
  });
});

mqttClient.on('message', async (topic, message) => {
  try {
    const data = JSON.parse(message.toString());
    
    if (topic === 'wokwi/esp32/database') {
      const connection = await mysql.createConnection(dbConfig);
      
      const query = `
        INSERT INTO data_sensor (suhu, humidity, lux, timestamp) 
        VALUES (?, ?, ?, NOW())
      `;
      
      await connection.execute(query, [
        data.temperature,
        data.humidity,
        data.ldr
      ]);
      
      await connection.end();
      console.log('Data saved to database:', data);
    }
  } catch (error) {
    console.error('Error processing MQTT message:', error);
  }
});

app.get('/api/sensor-data', async (req, res) => {
  try {
    const connection = await mysql.createConnection(dbConfig);
    
    const [statsRows] = await connection.execute(`
      SELECT 
        MAX(suhu) as suhumax,
        MIN(suhu) as suhumin,
        AVG(suhu) as suhurata
      FROM data_sensor
    `);
    
    const [dataRows] = await connection.execute(`
      SELECT 
        id as idx,
        suhu as suhun,
        humidity as humid,
        lux as kecerahan,
        timestamp
      FROM data_sensor
      WHERE suhu = (SELECT MAX(suhu) FROM data_sensor) 
         OR humidity = (SELECT MAX(humidity) FROM data_sensor)
      LIMIT 2
    `);
    
    const [monthRows] = await connection.execute(`
      SELECT DISTINCT
        DATE_FORMAT(timestamp, '%c-%Y') as month_year
      FROM data_sensor
      WHERE suhu = (SELECT MAX(suhu) FROM data_sensor) 
         OR humidity = (SELECT MAX(humidity) FROM data_sensor)
      LIMIT 2
    `);
    
    await connection.end();
    
    res.json({
      suhumax: statsRows[0].suhumax,
      suhumin: statsRows[0].suhumin,
      suhurata: statsRows[0].suhurata,
      nilai_suhu_max_humid_max: dataRows,
      month_year_max: monthRows
    });
  } catch (error) {
    console.error('Database error:', error);
    res.status(500).json({
      success: false,
      message: 'Database error',
      error: error.message
    });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});