# SLG游戏 - 策略战争

基于Cocos Creator 3.8.8开发的策略类游戏

## 游戏模式

| 场景 | 模式 | 平台 |
|------|------|------|
| NewScene.scene | 单机模式 | 全平台 |
| PvPScene.scene | 局域网/WiFi对战 | 全平台 |
| BluetoothScene.scene | 蓝牙对战 | Chrome/Edge/微信小程序 |
| WeChatScene.scene | mDNS配对对战 | 微信小程序 |

---

## 快速开始

### 1. 打开项目
- 启动 Cocos Creator 3.8.8
- 打开项目

### 2. 选择场景并添加脚本

| 场景 | 添加组件 |
|------|----------|
| NewScene.scene | SimpleScene |
| PvPScene.scene | PvPScene |
| BluetoothScene.scene | BluetoothScene |
| WeChatScene.scene | WeChatScene |

### 3. 运行游戏
- 点击 ▶ 播放按钮

---

## 微信小程序 mDNS 对战

### 功能特点
- 使用 mDNS 发现局域网设备
- 无需输入IP地址，自动发现
- 支持微信小程序环境

### 使用步骤

**设备A（主机）**
1. 打开游戏，选择 mDNS 对战
2. 输入玩家名称
3. 点击 **「创建房间」**
4. 等待其他玩家加入

**设备B（客户端）**
1. 打开游戏，选择 mDNS 对战
2. 输入玩家名称
3. 点击 **「搜索房间」**
4. 从列表中选择房间连接

### 微信小程序 API
| API | 功能 |
|-----|------|
| wx.startLocalServiceDiscovery | 开始搜索局域网服务 |
| wx.onLocalServiceFound | 发现服务回调 |
| wx.connectSocket | WebSocket连接 |

---

## 对战方式对比

| 功能 | 局域网 | 蓝牙 | 微信mDNS |
|------|-------|------|----------|
| 需要网络 | ✅ | ❌ | ✅ |
| 设备发现 | 输入IP | 扫描选择 | 自动发现 |
| 连接距离 | 局域网 | ~10米 | 局域网 |
| 平台支持 | 全平台 | Chrome/微信小程序 | 微信小程序 |
| 同步资源 | ✅ | ✅ | ✅ |
| 攻击对手 | ✅ | ✅ | ✅ |

---

## 项目结构

```
assets/scripts/
├── config/
│   └── GameConfig.ts
├── core/
│   ├── EventManager.ts
│   └── TimerManager.ts
├── managers/
│   ├── ResourceManager.ts
│   ├── BuildingManager.ts
│   ├── SoldierManager.ts
│   └── BattleManager.ts
├── models/
│   ├── PlayerModel.ts
│   ├── BuildingModel.ts
│   └── SoldierModel.ts
├── network/
│   ├── NetworkConfig.ts        # 局域网配置
│   ├── NetworkManager.ts       # 局域网管理
│   ├── BattleSyncManager.ts    # 局域网同步
│   ├── BluetoothConfig.ts      # 蓝牙配置
│   ├── BluetoothManager.ts     # 蓝牙管理
│   ├── BluetoothBattleSync.ts  # 蓝牙同步
│   ├── WeChatConfig.ts         # 微信配置
│   ├── WeChatAdapterManager.ts # 微信适配
│   └── WeChatBattleSync.ts     # 微信同步
└── scenes/
    ├── SimpleScene.ts          # 单机
    ├── PvPScene.ts             # 局域网对战
    ├── BluetoothScene.ts       # 蓝牙对战
    └── WeChatScene.ts          # 微信对战
```

---

## 游戏配置

### 建筑系统
| 建筑 | 成本 | 时间 |
|------|------|------|
| 兵营 | 200金币, 50木材, 30石材 | 10秒 |
| 伐木场 | 100金币, 10石材 | 5秒 |
| 采石场 | 100金币, 20木材 | 5秒 |
| 农场 | 150金币, 30木材 | 8秒 |

### 士兵系统
| 士兵 | 成本 | 时间 |
|------|------|------|
| 步兵 | 50金币, 20木材, 10粮食 | 5秒 |
| 弓箭手 | 60金币, 30木材, 10粮食 | 8秒 |
| 骑兵 | 100金币, 50木材, 20粮食 | 12秒 |

---

## 更新日志

### v0.8.0 - 2026-03-25
- 蓝牙对战新增微信小程序支持
- 支持 Web Bluetooth (Chrome/Edge) 和微信蓝牙 API

### v0.7.0 - 2026-03-25
- 新增微信小程序 mDNS 配对支持
- 支持局域网自动设备发现
- 集成微信小程序 WebSocket 通信

### v0.6.0 - 2026-03-25
- 新增蓝牙对战支持

### v0.5.0 - 2026-03-25
- 新增PvP局域网对战模式
