import React, { useState, useEffect } from 'react';
import mqtt from 'mqtt';
import './App.css';

function App() {
  const [realtimeData, setRealtimeData] = useState({
    temperature: null,
    humidity: null,
    ldr: null,
    relay: null
  });
  const [statsData, setStatsData] = useState(null);
  const [mqttConnected, setMqttConnected] = useState(false);

  useEffect(() => {
    const client = mqtt.connect('wss://broker.hivemq.com:8884/mqtt');

    client.on('connect', () => {
      console.log('✅ Connected to MQTT broker');
      setMqttConnected(true);

      client.subscribe('/iot/monitoring', (err) => {
        if (!err) {
          console.log('📡 Subscribed to /iot/monitoring');
        } else {
          console.error('Failed to subscribe:', err);
        }
      });
    });

    client.on('message', (topic, message) => {
      try {
        const data = JSON.parse(message.toString());
        console.log('Received MQTT data:', data);

        setRealtimeData({
          temperature: data.temperature,
          humidity: data.humidity,
          ldr: data.ldr,
          relay: data.ldr > 2000 ? 'ON' : 'OFF'
        });
      } catch (error) {
        console.error('Error parsing MQTT message:', error);
      }
    });

    client.on('error', (err) => {
      console.error('MQTT Error:', err);
      setMqttConnected(false);
    });

    return () => {
      client.end();
    };
  }, []);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const response = await fetch('http://localhost:3000/api/sensor-data');
        const data = await response.json();
        setStatsData(data);
      } catch (error) {
        console.error('Error fetching stats:', error);
      }
    };

    fetchStats();
    const interval = setInterval(fetchStats, 10000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-8">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-4xl font-bold text-gray-800 mb-8 text-center">
          IoT Sensor Dashboard
        </h1>

        {/* MQTT Status */}
        <div className="mb-4 flex justify-center">
          <div
            className={`px-4 py-2 rounded-full text-sm font-semibold ${
              mqttConnected
                ? 'bg-green-100 text-green-800'
                : 'bg-red-100 text-red-800'
            }`}
          >
            {mqttConnected ? '🟢 MQTT Connected' : '🔴 MQTT Disconnected'}
          </div>
        </div>

        {/* Realtime Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {/* Temperature */}
          <div className="bg-white rounded-lg shadow-lg p-6 transform hover:scale-105 transition-transform">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-gray-600 font-semibold">Temperature</h3>
              <span className="text-3xl">🌡️</span>
            </div>
            <p className="text-4xl font-bold text-red-500">
              {realtimeData.temperature !== null
                ? `${realtimeData.temperature.toFixed(1)}°C`
                : '--'}
            </p>
          </div>

          {/* Humidity */}
          <div className="bg-white rounded-lg shadow-lg p-6 transform hover:scale-105 transition-transform">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-gray-600 font-semibold">Humidity</h3>
              <span className="text-3xl">💧</span>
            </div>
            <p className="text-4xl font-bold text-blue-500">
              {realtimeData.humidity !== null
                ? `${realtimeData.humidity.toFixed(1)}%`
                : '--'}
            </p>
          </div>

          {/* LDR */}
          <div className="bg-white rounded-lg shadow-lg p-6 transform hover:scale-105 transition-transform">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-gray-600 font-semibold">Light Intensity</h3>
              <span className="text-3xl">☀️</span>
            </div>
            <p className="text-4xl font-bold text-yellow-500">
              {realtimeData.ldr !== null ? realtimeData.ldr : '--'}
            </p>
          </div>

          {/* Relay */}
          <div className="bg-white rounded-lg shadow-lg p-6 transform hover:scale-105 transition-transform">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-gray-600 font-semibold">Relay Status</h3>
              <span className="text-3xl">💡</span>
            </div>
            <p
              className={`text-4xl font-bold ${
                realtimeData.relay === 'ON'
                  ? 'text-green-500'
                  : 'text-gray-400'
              }`}
            >
              {realtimeData.relay || '--'}
            </p>
          </div>
        </div>

        {/* Statistics Section */}
        {statsData && (
          <>
            <div className="bg-white rounded-lg shadow-lg p-6 mb-8">
              <h2 className="text-2xl font-bold text-gray-800 mb-6">
                Statistics
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="border-l-4 border-red-500 pl-4">
                  <p className="text-gray-600 text-sm">Max Temperature</p>
                  <p className="text-3xl font-bold text-red-500">
                    {statsData.suhumax}°C
                  </p>
                </div>
                <div className="border-l-4 border-blue-500 pl-4">
                  <p className="text-gray-600 text-sm">Min Temperature</p>
                  <p className="text-3xl font-bold text-blue-500">
                    {statsData.suhumin}°C
                  </p>
                </div>
                <div className="border-l-4 border-green-500 pl-4">
                  <p className="text-gray-600 text-sm">Avg Temperature</p>
                  <p className="text-3xl font-bold text-green-500">
                    {parseFloat(statsData.suhurata).toFixed(2)}°C
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-lg p-6 mb-8">
              <h2 className="text-2xl font-bold text-gray-800 mb-6">
                Max Temperature & Humidity Records
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">
                        ID
                      </th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">
                        Temperature
                      </th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">
                        Humidity
                      </th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">
                        Brightness
                      </th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-600">
                        Timestamp
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {statsData.nilai_suhu_max_humid_max.map((record, index) => (
                      <tr key={index} className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-sm">{record.idx}</td>
                        <td className="px-4 py-3 text-sm font-semibold text-red-600">
                          {record.suhun}°C
                        </td>
                        <td className="px-4 py-3 text-sm font-semibold text-blue-600">
                          {record.humid}%
                        </td>
                        <td className="px-4 py-3 text-sm">{record.kecerahan}</td>
                        <td className="px-4 py-3 text-sm text-gray-600">
                          {new Date(record.timestamp).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-lg p-6">
              <h2 className="text-2xl font-bold text-gray-800 mb-6">
                Period Records
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {statsData.month_year_max.map((period, index) => (
                  <div
                    key={index}
                    className="border border-gray-200 rounded-lg p-4"
                  >
                    <p className="text-lg font-semibold text-indigo-600">
                      📅 {period.month_year}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default App;
