// src/adapters/weather.js — 天气 adapter
// mock 模式返回模拟天气数据，qweather 模式对接和风天气 API

const MOCK_CONDITIONS = ['晴', '多云', '阴', '小雨', '大雨', '雷阵雨', '雪', '雾'];

// 和风天气城市 LocationID 映射（常用城市）
const CITY_IDS = {
  '杭州': '101210101',
  '北京': '101010100',
  '上海': '101020100',
  '深圳': '101280601',
  '广州': '101280101',
  '南京': '101190101',
  '成都': '101270101',
  '武汉': '101200101',
};

/**
 * 获取当前天气
 * @param {string} [city] - 城市名，默认从 .env 读取 WEATHER_CITY
 * @returns {Promise<{city, temp, feelsLike, condition, humidity, windDir, windScale, description}>}
 */
export async function current(city) {
  const mode = process.env.WEATHER_API || 'mock';
  const targetCity = city || process.env.WEATHER_CITY || '杭州';
  if (mode === 'qweather') return qweatherCurrent(targetCity);
  return mockWeather(targetCity);
}

// ══════════════════════════════════════
//  和风天气实现
// ══════════════════════════════════════

async function qweatherCurrent(city) {
  const apiKey = process.env.QWEATHER_KEY;
  if (!apiKey) {
    console.warn('[weather:qweather] QWEATHER_KEY not set, falling back to mock');
    return mockWeather(city);
  }

  // 解析 location：优先用 LocationID，否则直接传城市名（GeoAPI 不支持，需要 ID）
  const locationId = CITY_IDS[city] || process.env.WEATHER_LOCATION_ID || CITY_IDS['杭州'];

  const host = process.env.QWEATHER_HOST || 'devapi.qweather.com';
  const url = `https://${host}/v7/weather/now?location=${locationId}&key=${apiKey}`;

  try {
    const res = await fetch(url, {
      headers: { 'Accept-Encoding': 'gzip' },
    });

    if (!res.ok) {
      throw new Error(`QWeather API HTTP ${res.status}`);
    }

    const data = await res.json();

    if (data.code !== '200') {
      throw new Error(`QWeather API code ${data.code}`);
    }

    const now = data.now;
    return {
      city,
      temp: parseInt(now.temp, 10),
      feelsLike: parseInt(now.feelsLike, 10),
      condition: now.text,
      humidity: parseInt(now.humidity, 10),
      windDir: now.windDir,
      windScale: now.windScale,
      description: `${city}当前${now.text}，气温${now.temp}°C（体感${now.feelsLike}°C），${now.windDir}${now.windScale}级，湿度${now.humidity}%`,
    };
  } catch (err) {
    console.error('[weather:qweather] failed:', err.message);
    // 降级到 mock
    return mockWeather(city);
  }
}

// ══════════════════════════════════════
//  Mock 实现
// ══════════════════════════════════════

function mockWeather(city) {
  const hour = new Date().getHours();
  // 根据时间段模拟合理温度
  let temp;
  if (hour >= 6 && hour < 12) temp = 18 + Math.floor(Math.random() * 5);
  else if (hour >= 12 && hour < 18) temp = 24 + Math.floor(Math.random() * 6);
  else if (hour >= 18 && hour < 22) temp = 19 + Math.floor(Math.random() * 4);
  else temp = 12 + Math.floor(Math.random() * 5);

  const condition = MOCK_CONDITIONS[Math.floor(Math.random() * MOCK_CONDITIONS.length)];
  const humidity = 40 + Math.floor(Math.random() * 40);

  return {
    city,
    temp,
    feelsLike: temp + Math.floor(Math.random() * 3) - 1,
    condition,
    humidity,
    windDir: '东南风',
    windScale: '2',
    description: `${city}当前${condition}，气温${temp}°C，湿度${humidity}%`,
  };
}
