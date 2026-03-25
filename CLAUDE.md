# SLG游戏项目 - 开发指南

## 项目概述
这是一个基于Cocos Creator开发的SLG（策略类）游戏，玩家可以建造房屋、生产兵力、攻打敌人。

## 核心功能
1. **建筑系统**：建造不同类型的房屋（兵营、资源建筑等）
2. **兵种系统**：生产不同类型的士兵
3. **战斗系统**：攻打NPC或玩家
4. **时间系统**：所有操作都有时间延迟（秒级，适合快速测试）

## 技术栈
- 引擎：Cocos Creator 3.8.x
- 语言：TypeScript
- 构建工具：Cocos Creator内置

## 时间设计（快速模式）
- 建造房屋：5-15秒
- 生产士兵：3-10秒
- 攻打行军：10-30秒
- 资源产出：每5秒

## 项目结构
```
slggame/
├── assets/
│   ├── scripts/           # TypeScript脚本
│   │   ├── core/          # 核心框架
│   │   │   ├── EventManager.ts
│   │   │   └── TimerManager.ts
│   │   ├── models/        # 数据模型
│   │   │   ├── BuildingModel.ts
│   │   │   ├── SoldierModel.ts
│   │   │   └── PlayerModel.ts
│   │   ├── managers/      # 管理器
│   │   │   ├── BuildingManager.ts
│   │   │   ├── SoldierManager.ts
│   │   │   └── ResourceManager.ts
│   │   ├── scenes/        # 场景脚本
│   │   │   ├── MainScene.ts
│   │   │   └── BattleScene.ts
│   │   ├── ui/            # UI组件
│   │   │   ├── BuildingItem.ts
│   │   │   └── ProgressBar.ts
│   │   └── config/        # 配置文件
│   │       └── GameConfig.ts
│   ├── scenes/            # 场景文件
│   ├── prefabs/           # 预制体
│   ├── resources/         # 动态资源
│   ├── textures/          # 图片资源
│   └── audio/             # 音效资源
├── settings/              # 编辑器设置
├── package.json
├── README.md
└── CLAUDE.md
```

## 开发规范
1. 使用TypeScript强类型
2. 类名使用大驼峰命名（如 BuildingManager）
3. 方法名使用小驼峰命名（如 createBuilding）
4. 常量使用全大写加下划线（如 MAX_SOLDIERS）
5. 使用装饰器定义组件

## 架构设计
- **MVC模式**：Model数据模型、View视图组件、Controller管理器
- **事件驱动**：使用EventManager进行模块间通信
- **配置分离**：所有数值配置在GameConfig.ts

## 初始数值
```typescript
// 玩家初始资源
金币: 1000
木材: 500
石材: 300
人口上限: 10

// 建筑配置
兵营: 成本200金币, 建造时间10秒
伐木场: 成本100金币, 建造时间5秒
采石场: 成本100金币, 建造时间5秒
农场: 成本150金币, 建造时间8秒

// 兵种配置
步兵: 成本50金币+20木材, 训练时间5秒
弓箭手: 成本60金币+30木材, 训练时间8秒
骑兵: 成本100金币+50木材+20石材, 训练时间12秒
```

## 开发流程
1. 在Cocos Creator中创建项目
2. 编写核心管理器脚本
3. 创建UI界面
4. 实现游戏逻辑
5. 添加音效和动画

## 当前开发阶段
参见 README.md 获取最新进度
