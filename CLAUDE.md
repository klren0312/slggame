# SLG游戏项目 - 开发指南

## 项目概述
这是一个基于Cocos Creator开发的SLG（策略类）游戏，玩家可以建造房屋、生产兵力、攻打敌人。支持单机模式和PvP局域网对战。

## 核心功能
1. **建筑系统**：建造不同类型的房屋（兵营、资源建筑等）
2. **兵种系统**：生产不同类型的士兵
3. **战斗系统**：攻打NPC或玩家
4. **PvP对战**：局域网实时对战
5. **时间系统**：所有操作都有时间延迟（秒级，适合快速测试）

## 技术栈
- 引擎：Cocos Creator 3.8.8
- 语言：TypeScript

## 时间设计（快速模式）
- 建造房屋：5-15秒
- 生产士兵：5-12秒
- 攻打行军：15秒
- 资源产出：每10秒

## 项目结构
```
slggame/
├── assets/
│   ├── scripts/
│   │   ├── config/          # 配置文件
│   │   ├── core/            # 核心框架
│   │   ├── managers/        # 管理器
│   │   ├── models/          # 数据模型
│   │   ├── network/         # 网络对战
│   │   └── scenes/          # 场景脚本
│   └── scenes/              # 场景文件
├── CLAUDE.md
├── README.md
├── package.json
└── tsconfig.json
```

## 场景说明
| 场景 | 脚本 | 用途 |
|------|------|------|
| NewScene.scene | SimpleScene | 单机游戏 |
| PvPScene.scene | PvPScene | 局域网对战 |

## 开发规范
1. 使用TypeScript强类型
2. 类名使用大驼峰命名（如 BuildingManager）
3. 方法名使用小驼峰命名（如 createBuilding）
4. 常量使用全大写加下划线（如 MAX_SOLDIERS）
5. 使用装饰器定义组件

## 网络对战架构
- **NetworkManager**：WebSocket连接管理
- **BattleSyncManager**：游戏状态同步
- 消息类型：资源同步、建筑同步、士兵同步、攻击指令

## 当前开发阶段
参见 README.md 获取最新进度
