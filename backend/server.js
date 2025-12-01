const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3001; // 后端运行端口

// 跨域配置（允许前端访问）
app.use(cors());
// 解析JSON请求
app.use(bodyParser.json());

// 数据存储文件路径（用JSON文件存数据，新手易理解）
const DATA_FILE = path.join(__dirname, 'venue-data.json');

// 初始化基础数据（首次运行自动创建）
const initData = () => {
  if (!fs.existsSync(DATA_FILE)) {
    const initialData = {
      facilities: [
        { type: 'badminton', count: 6, name: '羽毛球场' },
        { type: 'volleyball', count: 6, name: '排球场' },
        { type: 'tableTennis', count: 20, name: '乒乓球场' },
        { type: 'basketball', count: 6, name: '篮球场' },
        { type: 'football', count: 1, name: '足球场' }
      ],
      timeSlots: [
        { id: 't1', name: '8:00~10:00' },
        { id: 't2', name: '10:00~12:00' },
        { id: 't3', name: '14:00~16:00' },
        { id: 't4', name: '16:00~18:00' },
        { id: 't5', name: '19:30~21:30' }
      ],
      reservations: [] // 所有预约记录存在这里
    };
    fs.writeFileSync(DATA_FILE, JSON.stringify(initialData, null, 2));
    console.log('初始化数据完成，创建 venue-data.json 文件');
  }
};

// 读取本地JSON数据
const readData = () => JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
// 保存数据到JSON文件
const saveData = (data) => fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));

// 初始化数据
initData();

// ========== 接口定义（前端会调用这些接口） ==========
// 1. 获取所有场地类型
app.get('/api/facilities', (req, res) => {
  const data = readData();
  res.json(data.facilities);
});

// 2. 获取所有时间段
app.get('/api/time-slots', (req, res) => {
  const data = readData();
  res.json(data.timeSlots);
});

// 3. 获取可预约日期（未来7天）
app.get('/api/available-dates', (req, res) => {
  const dates = [];
  const today = new Date();
  for (let i = 1; i <= 7; i++) {
    const date = new Date();
    date.setDate(today.getDate() + i);
    dates.push(date.toISOString().split('T')[0]);
  }
  res.json(dates);
});

// 4. 获取指定日期/类型/时间段的已预约场地号
app.get('/api/reserved-numbers', (req, res) => {
  const { date, type, timeSlotId } = req.query;
  const data = readData();
  const reservedNumbers = data.reservations
    .filter(r => r.type === type && r.date === date && r.timeSlotId === timeSlotId)
    .map(r => r.facilityNumber);
  res.json(reservedNumbers);
});

// 5. 提交预约
app.post('/api/reserve', (req, res) => {
  const { name, phone, type, date, timeSlotId, facilityNumber } = req.body;
  const data = readData();

  // 校验必填项
  if (!name || !phone || !type || !date || !timeSlotId || !facilityNumber) {
    return res.json({ error: '请填写完整预约信息！' });
  }

  // 校验手机号格式
  if (!/^1[3-9]\d{9}$/.test(phone)) {
    return res.json({ error: '手机号格式错误！' });
  }

  // 检查该场地是否已被预约
  const isReserved = data.reservations.some(r =>
    r.type === type && r.date === date && r.timeSlotId === timeSlotId && r.facilityNumber === facilityNumber
  );
  if (isReserved) {
    return res.json({ error: '该场地已被预约，请换一个！' });
  }

  // 创建新预约记录
  const timeSlot = data.timeSlots.find(s => s.id === timeSlotId);
  const newReservation = {
    id: Date.now().toString(), // 用时间戳做唯一ID
    name,
    phone,
    type,
    date,
    timeSlotId,
    timeSlotName: timeSlot ? timeSlot.name : '',
    facilityNumber: parseInt(facilityNumber),
    createdAt: new Date().toLocaleString()
  };

  // 保存到JSON文件
  data.reservations.push(newReservation);
  saveData(data);

  res.json({ success: true, reservation: newReservation });
});

// 6. 根据手机号查询预约记录
app.get('/api/reservations', (req, res) => {
  const { phone } = req.query;
  if (!phone) return res.json({ error: '请输入手机号！' });

  const data = readData();
  const userReservations = data.reservations.filter(r => r.phone === phone);
  res.json(userReservations);
});

// 7. 取消预约
app.delete('/api/reservations/:id', (req, res) => {
  const { id } = req.params;
  const { phone } = req.query;

  if (!id || !phone) return res.json({ error: '参数不完整！' });

  const data = readData();
  const index = data.reservations.findIndex(r => r.id === id && r.phone === phone);
  if (index === -1) return res.json({ error: '预约记录不存在！' });

  // 删除该预约
  data.reservations.splice(index, 1);
  saveData(data);

  res.json({ success: true });
});

// 8. 管理员获取所有预约（用于后台）
app.get('/api/admin/reservations', (req, res) => {
  const data = readData();
  res.json(data.reservations);
});

// 9. 管理员删除预约
app.delete('/api/admin/reservations/:id', (req, res) => {
  const { id } = req.params;
  const data = readData();
  const index = data.reservations.findIndex(r => r.id === id);
  if (index === -1) return res.json({ error: '预约记录不存在！' });

  data.reservations.splice(index, 1);
  saveData(data);
  res.json({ success: true });
});

// 启动后端服务
app.listen(PORT, () => {
  console.log(`✅ 后端服务已启动，地址：http://localhost:${PORT}`);
  console.log(`📌 接口示例：http://localhost:${PORT}/api/facilities`);
});